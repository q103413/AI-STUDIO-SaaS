package adapters

import (
	"bytes"
	"context"
	"encoding/base64"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"strconv"
	"strings"

	"aistudio/backend/internal/config"
	"aistudio/backend/internal/media"
	"aistudio/backend/internal/models"
)

// OpenAIAdapter 兼容 OpenAI Images 协议（gpt-image-1 / DALL·E 3 以及各类中转网关）。
// 说明：同步接口内部也在 Worker 中执行，前端不感知同步/异步差异。
type OpenAIAdapter struct {
	cfg *config.Config
	m   *media.Media
}

func NewOpenAIAdapter(cfg *config.Config, m *media.Media) *OpenAIAdapter {
	return &OpenAIAdapter{cfg: cfg, m: m}
}

func (a *OpenAIAdapter) Name() string { return "openai" }

type openAIImageResp struct {
	Data []struct {
		URL     string `json:"url"`
		B64JSON string `json:"b64_json"`
	} `json:"data"`
	Error *struct {
		Message string `json:"message"`
		Type    string `json:"type"`
		Code    any    `json:"code"`
	} `json:"error"`
}

func (a *OpenAIAdapter) Submit(ctx context.Context, req SubmitRequest) (*Result, error) {
	if a.cfg.OpenAIAPIKey == "" {
		return &Result{Status: UpFailed, ErrorMsg: "未配置 OPENAI_API_KEY，请在项目根 .env 中填写后重启后端"}, nil
	}
	if req.TaskType == "video" {
		return &Result{Status: UpFailed, ErrorMsg: "OpenAI 适配器仅支持图像，请切换到视频模型（Seedance / 可灵）"}, nil
	}
	model := req.Model.UpstreamModel
	if model == "" {
		model = "gpt-image-1"
	}
	size := pStr(req.Params, "size", "1024x1024")
	n := pInt(req.Params, "n", 1)
	prompt := req.Prompt
	if req.NegativePrompt != "" {
		prompt = fmt.Sprintf("%s\n【需要避免】%s", prompt, req.NegativePrompt)
	}

	var urls []string
	if len(req.RefImages) > 0 {
		res, err := a.edit(ctx, model, prompt, size, n, req.RefImages)
		if err != nil {
			return nil, err
		}
		urls = res
	} else {
		payload := map[string]any{"model": model, "prompt": prompt, "n": n, "size": size}
		var resp openAIImageResp
		if err := doJSON(ctx, http.MethodPost, a.cfg.OpenAIBaseURL+"/images/generations",
			authBearer(a.cfg.OpenAIAPIKey), payload, &resp); err != nil {
			return nil, err
		}
		if resp.Error != nil {
			return &Result{Status: UpBlocked, ErrorMsg: "上游拒绝：" + resp.Error.Message}, nil
		}
		out, err := a.persist(ctx, resp)
		if err != nil {
			return nil, err
		}
		urls = out
	}
	return &Result{Status: UpSucceeded, Progress: 100, ResultURLs: urls, ProviderRequestID: "openai-sync"}, nil
}

func (a *OpenAIAdapter) edit(ctx context.Context, model, prompt, size string, n int, refs []string) ([]string, error) {
	var buf bytes.Buffer
	w := multipart.NewWriter(&buf)
	_ = w.WriteField("model", model)
	_ = w.WriteField("prompt", prompt)
	_ = w.WriteField("size", size)
	_ = w.WriteField("n", strconv.Itoa(n))
	field := "image[]"
	if len(refs) == 1 {
		field = "image"
	}
	for i, ref := range refs {
		data, ext, err := a.fetchRef(ctx, ref)
		if err != nil {
			return nil, fmt.Errorf("读取参考图 %d 失败: %w", i+1, err)
		}
		part, err := w.CreateFormFile(field, fmt.Sprintf("ref-%d%s", i+1, ext))
		if err != nil {
			return nil, err
		}
		if _, err := part.Write(data); err != nil {
			return nil, err
		}
	}
	_ = w.Close()

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, a.cfg.OpenAIBaseURL+"/images/edits", &buf)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", w.FormDataContentType())
	req.Header.Set("Authorization", "Bearer "+a.cfg.OpenAIAPIKey)
	resp, err := httpClient.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	if resp.StatusCode >= 300 {
		return nil, fmt.Errorf("images/edits 返回 %d: %s", resp.StatusCode, truncate(string(raw), 600))
	}
	var parsed openAIImageResp
	if err := jsonUnmarshal(raw, &parsed); err != nil {
		return nil, err
	}
	if parsed.Error != nil {
		return nil, fmt.Errorf("上游拒绝：%s", parsed.Error.Message)
	}
	return a.persist(ctx, parsed)
}

func (a *OpenAIAdapter) persist(ctx context.Context, resp openAIImageResp) ([]string, error) {
	var urls []string
	for i, d := range resp.Data {
		if d.B64JSON != "" {
			raw, err := base64.StdEncoding.DecodeString(d.B64JSON)
			if err != nil {
				return nil, err
			}
			_, u, err := a.m.SaveData("out", raw, ".png")
			if err != nil {
				return nil, err
			}
			urls = append(urls, u)
			continue
		}
		if d.URL != "" {
			if strings.HasPrefix(d.URL, "data:") {
				idx := strings.Index(d.URL, ",")
				raw, err := base64.StdEncoding.DecodeString(d.URL[idx+1:])
				if err != nil {
					return nil, err
				}
				_, u, err := a.m.SaveData("out", raw, ".png")
				if err != nil {
					return nil, err
				}
				urls = append(urls, u)
				continue
			}
			_, u, err := a.m.SaveRemote(ctx, d.URL, "out", "")
			if err != nil {
				return nil, fmt.Errorf("转存第 %d 张失败: %w", i+1, err)
			}
			urls = append(urls, u)
		}
	}
	if len(urls) == 0 {
		return nil, fmt.Errorf("上游未返回任何图像")
	}
	return urls, nil
}

func (a *OpenAIAdapter) fetchRef(ctx context.Context, ref string) ([]byte, string, error) {
	if strings.HasPrefix(ref, "/media/") || strings.HasPrefix(ref, a.cfg.PublicBase) {
		rel := strings.TrimPrefix(strings.TrimPrefix(ref, a.cfg.PublicBase), "/media/")
		rel = strings.ReplaceAll(rel, "/", string(filepathSeparator()))
		return osReadFile(joinPath(a.m.Dir, rel))
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, ref, nil)
	if err != nil {
		return nil, "", err
	}
	resp, err := httpClient.Do(req)
	if err != nil {
		return nil, "", err
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		return nil, "", fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	data, err := io.ReadAll(resp.Body)
	ext := extFromContentType(resp.Header.Get("Content-Type"))
	return data, ext, err
}

func (a *OpenAIAdapter) Poll(ctx context.Context, job *models.Job, req SubmitRequest) (*Result, error) {
	// OpenAI 为同步接口，结果在 Submit 阶段就已经落库。
	return &Result{Status: UpSucceeded, Progress: 100, ResultURLs: job.ResultURLs}, nil
}

func (a *OpenAIAdapter) Cancel(ctx context.Context, job *models.Job) (bool, error) {
	return false, nil // 同步接口无法硬取消
}
