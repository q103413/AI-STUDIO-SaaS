package adapters

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"net/http"
	"time"

	"aistudio/backend/internal/config"
	"aistudio/backend/internal/media"
	"aistudio/backend/internal/models"
)

// KlingAdapter 对接可灵（快手）开放平台，鉴权为 AK/SK 签发的 HS256 JWT。
type KlingAdapter struct {
	cfg *config.Config
	m   *media.Media
}

func NewKlingAdapter(cfg *config.Config, m *media.Media) *KlingAdapter {
	return &KlingAdapter{cfg: cfg, m: m}
}

func (a *KlingAdapter) Name() string { return "kling" }

type klingResp struct {
	Code    int    `json:"code"`
	Message string `json:"message"`
	Data    struct {
		TaskID     string `json:"task_id"`
		TaskStatus string `json:"task_status"`
		TaskResult struct {
			Images []struct {
				URL string `json:"url"`
			} `json:"images"`
			Videos []struct {
				URL string `json:"url"`
			} `json:"videos"`
		} `json:"task_result"`
	} `json:"data"`
}

func (a *KlingAdapter) token() (string, error) {
	enc := base64.RawURLEncoding.EncodeToString
	h, _ := json.Marshal(map[string]string{"alg": "HS256", "typ": "JWT"})
	now := time.Now().Unix()
	p, _ := json.Marshal(map[string]any{"iss": a.cfg.KlingAK, "exp": now + 1800, "nbf": now - 5})
	signing := enc(h) + "." + enc(p)
	mac := hmac.New(sha256.New, []byte(a.cfg.KlingSK))
	mac.Write([]byte(signing))
	return signing + "." + enc(mac.Sum(nil)), nil
}

func (a *KlingAdapter) Submit(ctx context.Context, req SubmitRequest) (*Result, error) {
	if a.cfg.KlingAK == "" || a.cfg.KlingSK == "" {
		return &Result{Status: UpFailed, ErrorMsg: "未配置 KLING_ACCESS_KEY / KLING_SECRET_KEY"}, nil
	}
	tk, err := a.token()
	if err != nil {
		return nil, err
	}
	headers := map[string]string{"Authorization": "Bearer " + tk}

	var path string
	payload := map[string]any{
		"model_name":      req.Model.UpstreamModel,
		"prompt":          req.Prompt,
		"negative_prompt": req.NegativePrompt,
	}
	if payload["model_name"] == "" {
		if req.TaskType == "video" {
			payload["model_name"] = "kling-v2-master"
		} else {
			payload["model_name"] = "kling-v2"
		}
	}

	if req.TaskType == "video" {
		payload["cfg_scale"] = pFloat(req.Params, "cfg_scale", 0.5)
		payload["mode"] = pStr(req.Params, "mode", "std")
		payload["duration"] = fmt.Sprintf("%d", pInt(req.Params, "duration", 5))
		payload["aspect_ratio"] = pStr(req.Params, "ratio", "16:9")
		if len(req.RefImages) > 0 {
			payload["image"] = req.RefImages[0]
			path = "/v1/videos/image2video"
		} else {
			path = "/v1/videos/text2video"
		}
	} else {
		payload["n"] = pInt(req.Params, "n", 1)
		payload["aspect_ratio"] = pStr(req.Params, "ratio", "1:1")
		if len(req.RefImages) > 0 {
			payload["image"] = req.RefImages[0]
			payload["image_fidelity"] = pFloat(req.Params, "image_fidelity", 0.5)
		}
		path = "/v1/images/generations"
	}

	var resp klingResp
	if err := doJSON(ctx, http.MethodPost, a.cfg.KlingBaseURL+path, headers, payload, &resp); err != nil {
		return nil, err
	}
	if resp.Code != 0 {
		return &Result{Status: UpFailed, ErrorMsg: fmt.Sprintf("可灵返回 code=%d: %s", resp.Code, resp.Message)}, nil
	}
	return &Result{Status: UpRunning, Progress: 8, ProviderRequestID: resp.Data.TaskID}, nil
}

func (a *KlingAdapter) Poll(ctx context.Context, job *models.Job, req SubmitRequest) (*Result, error) {
	tk, err := a.token()
	if err != nil {
		return nil, err
	}
	headers := map[string]string{"Authorization": "Bearer " + tk}

	path := fmt.Sprintf("/v1/videos/text2video/%s", job.ProviderRequestID)
	if job.TaskType == "image" {
		path = fmt.Sprintf("/v1/images/generations/%s", job.ProviderRequestID)
	} else if len(job.RefImages) > 0 {
		path = fmt.Sprintf("/v1/videos/image2video/%s", job.ProviderRequestID)
	}

	var resp klingResp
	if err := doJSON(ctx, http.MethodGet, a.cfg.KlingBaseURL+path, headers, nil, &resp); err != nil {
		return nil, err
	}
	if resp.Code != 0 {
		return &Result{Status: UpFailed, ErrorMsg: fmt.Sprintf("可灵返回 code=%d: %s", resp.Code, resp.Message)}, nil
	}
	switch resp.Data.TaskStatus {
	case "submitted":
		return &Result{Status: UpRunning, Progress: 15}, nil
	case "processing":
		return &Result{Status: UpRunning, Progress: 60}, nil
	case "succeed":
		var urls []string
		thumb := ""
		for _, img := range resp.Data.TaskResult.Images {
			if _, u, err := a.m.SaveRemote(ctx, img.URL, "out", ".png"); err == nil {
				urls = append(urls, u)
			}
		}
		for _, v := range resp.Data.TaskResult.Videos {
			abs, u, err := a.m.SaveRemote(ctx, v.URL, "out", ".mp4")
			if err != nil {
				continue
			}
			urls = append(urls, u)
			if thumb == "" {
				thumb, _ = a.m.VideoThumb(ctx, abs)
			}
		}
		if len(urls) == 0 {
			return &Result{Status: UpFailed, ErrorMsg: "可灵任务成功但没有返回产物 URL"}, nil
		}
		return &Result{Status: UpSucceeded, Progress: 100, ResultURLs: urls, ThumbURL: thumb}, nil
	case "failed":
		return &Result{Status: UpFailed, ErrorMsg: "可灵任务失败：" + resp.Message}, nil
	default:
		return &Result{Status: UpRunning, Progress: 40}, nil
	}
}

func (a *KlingAdapter) Cancel(ctx context.Context, job *models.Job) (bool, error) {
	return false, nil
}
