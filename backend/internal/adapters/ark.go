package adapters

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"

	"aistudio/backend/internal/config"
	"aistudio/backend/internal/media"
	"aistudio/backend/internal/models"
)

// ArkAdapter 对接火山方舟：Seedream 出图（同步）、Seedance 出视频（异步任务）。
type ArkAdapter struct {
	cfg *config.Config
	m   *media.Media
}

func NewArkAdapter(cfg *config.Config, m *media.Media) *ArkAdapter {
	return &ArkAdapter{cfg: cfg, m: m}
}

func (a *ArkAdapter) Name() string { return "ark" }

type arkTaskResp struct {
	ID     string `json:"id"`
	Status string `json:"status"`
	Error  *struct {
		Code    string `json:"code"`
		Message string `json:"message"`
	} `json:"error"`
	Content struct {
		VideoURL string `json:"video_url"`
	} `json:"content"`
}

func (a *ArkAdapter) Submit(ctx context.Context, req SubmitRequest) (*Result, error) {
	if a.cfg.ArkAPIKey == "" {
		return &Result{Status: UpFailed, ErrorMsg: "未配置 ARK_API_KEY，请在 .env 中填写火山方舟 API Key 后重启后端"}, nil
	}
	if req.TaskType == "image" {
		return a.submitImage(ctx, req)
	}
	return a.submitVideo(ctx, req)
}

func (a *ArkAdapter) submitImage(ctx context.Context, req SubmitRequest) (*Result, error) {
	model := req.Model.UpstreamModel
	if model == "" {
		model = "doubao-seedream-4-0-250828"
	}
	payload := map[string]any{
		"model":           model,
		"prompt":          req.Prompt,
		"response_format": "url",
		"size":            pStr(req.Params, "size", "2K"),
	}
	if len(req.RefImages) > 0 {
		payload["image"] = req.RefImages[0]
	}
	var resp struct {
		Data []struct {
			URL string `json:"url"`
		} `json:"data"`
	}
	if err := doJSON(ctx, http.MethodPost, a.cfg.ArkBaseURL+"/images/generations",
		authBearer(a.cfg.ArkAPIKey), payload, &resp); err != nil {
		return nil, err
	}
	var urls []string
	for _, d := range resp.Data {
		if d.URL == "" {
			continue
		}
		_, u, err := a.m.SaveRemote(ctx, d.URL, "out", "")
		if err != nil {
			return nil, fmt.Errorf("转存 Seedream 产物失败: %w", err)
		}
		urls = append(urls, u)
	}
	if len(urls) == 0 {
		return &Result{Status: UpFailed, ErrorMsg: "Seedream 未返回图像"}, nil
	}
	return &Result{Status: UpSucceeded, Progress: 100, ResultURLs: urls, ProviderRequestID: "ark-sync"}, nil
}

func (a *ArkAdapter) submitVideo(ctx context.Context, req SubmitRequest) (*Result, error) {
	model := req.Model.UpstreamModel
	if model == "" {
		model = "doubao-seedance-1-0-pro-250528"
	}
	content := []map[string]any{{"type": "text", "text": req.Prompt}}
	if len(req.RefImages) > 0 {
		for i, ref := range req.RefImages {
			role := "reference_image"
			if i == 0 {
				role = "first_frame"
			}
			content = append(content, map[string]any{
				"type": "image_url", "image_url": map[string]string{"url": ref}, "role": role,
			})
		}
	}
	payload := map[string]any{
		"model":     model,
		"content":   content,
		"ratio":     pStr(req.Params, "ratio", "16:9"),
		"duration":  pInt(req.Params, "duration", 5),
		"watermark": pBool(req.Params, "watermark", false),
	}
	var resp arkTaskResp
	if err := doJSON(ctx, http.MethodPost, a.cfg.ArkBaseURL+"/contents/generations/tasks",
		authBearer(a.cfg.ArkAPIKey), payload, &resp); err != nil {
		return nil, err
	}
	if resp.ID == "" {
		return &Result{Status: UpFailed, ErrorMsg: "方舟未返回任务 ID"}, nil
	}
	return &Result{Status: UpRunning, Progress: 8, ProviderRequestID: resp.ID}, nil
}

func (a *ArkAdapter) Poll(ctx context.Context, job *models.Job, req SubmitRequest) (*Result, error) {
	if job.TaskType == "image" {
		return &Result{Status: UpSucceeded, Progress: 100, ResultURLs: job.ResultURLs}, nil
	}
	var resp arkTaskResp
	url := fmt.Sprintf("%s/contents/generations/tasks/%s", a.cfg.ArkBaseURL, job.ProviderRequestID)
	if err := doJSON(ctx, http.MethodGet, url, authBearer(a.cfg.ArkAPIKey), nil, &resp); err != nil {
		return nil, err
	}
	switch resp.Status {
	case "queued":
		return &Result{Status: UpRunning, Progress: 15, ProviderRequestID: job.ProviderRequestID}, nil
	case "running":
		return &Result{Status: UpRunning, Progress: 55, ProviderRequestID: job.ProviderRequestID}, nil
	case "succeeded":
		if resp.Content.VideoURL == "" {
			return &Result{Status: UpFailed, ErrorMsg: "方舟返回成功但没有 video_url"}, nil
		}
		abs, u, err := a.m.SaveRemote(ctx, resp.Content.VideoURL, "out", ".mp4")
		if err != nil {
			return nil, err
		}
		thumb, _ := a.m.VideoThumb(ctx, abs)
		return &Result{Status: UpSucceeded, Progress: 100, ResultURLs: []string{u}, ThumbURL: thumb}, nil
	case "failed":
		msg := "上游任务失败"
		if resp.Error != nil {
			msg = resp.Error.Code + ": " + resp.Error.Message
		}
		return &Result{Status: UpFailed, ErrorMsg: msg}, nil
	default:
		return &Result{Status: UpRunning, Progress: 40, ProviderRequestID: job.ProviderRequestID}, nil
	}
}

func (a *ArkAdapter) Cancel(ctx context.Context, job *models.Job) (bool, error) {
	// 方舟暂未开放任务取消，尽力而为返回 false。
	return false, nil
}

// ---- 供 openai.go 使用的本地文件小工具（避免额外引入工具包） ----

func filepathSeparator() string { return string(os.PathSeparator) }

func joinPath(elem ...string) string { return filepath.Join(elem...) }

func osReadFile(path string) ([]byte, string, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, "", err
	}
	return data, filepath.Ext(path), nil
}

func jsonUnmarshal(raw []byte, out any) error { return json.Unmarshal(raw, out) }
