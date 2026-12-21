package adapters

import (
	"context"
	"fmt"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"strconv"

	"aistudio/backend/internal/config"
	"aistudio/backend/internal/media"
	"aistudio/backend/internal/models"

	"github.com/google/uuid"
)

// ComfyAdapter 对接本地 ComfyUI（自建 / 开源模型路线），走 /prompt + /history 轮询。
type ComfyAdapter struct {
	cfg *config.Config
	m   *media.Media
}

func NewComfyAdapter(cfg *config.Config, m *media.Media) *ComfyAdapter {
	return &ComfyAdapter{cfg: cfg, m: m}
}

func (a *ComfyAdapter) Name() string { return "comfyui" }

func (a *ComfyAdapter) graph(req SubmitRequest) map[string]any {
	ckpt := pStr(req.Params, "ckpt", "v1-5-pruned-emaonly.safetensors")
	steps := pInt(req.Params, "steps", 28)
	cfgScale := pFloat(req.Params, "cfg_scale", 7)
	sampler := pStr(req.Params, "sampler", "euler")
	w, h := parseRatio(pStr(req.Params, "ratio", "1:1"), pInt(req.Params, "long_edge", 1024))
	seed := pInt(req.Params, "seed", 0)
	if seed == 0 {
		seed = int(uuid.New().ID() % 1_000_000_000)
	}

	return map[string]any{
		"3": map[string]any{
			"class_type": "KSampler",
			"inputs": map[string]any{
				"seed": seed, "steps": steps, "cfg": cfgScale, "sampler_name": sampler,
				"scheduler": "normal", "denoise": 1, "model": []any{"4", 0},
				"positive": []any{"6", 0}, "negative": []any{"7", 0}, "latent_image": []any{"5", 0},
			},
		},
		"4": map[string]any{"class_type": "CheckpointLoaderSimple",
			"inputs": map[string]any{"ckpt_name": ckpt}},
		"5": map[string]any{"class_type": "EmptyLatentImage",
			"inputs": map[string]any{"width": w, "height": h, "batch_size": 1}},
		"6": map[string]any{"class_type": "CLIPTextEncode",
			"inputs": map[string]any{"text": req.Prompt, "clip": []any{"4", 1}}},
		"7": map[string]any{"class_type": "CLIPTextEncode",
			"inputs": map[string]any{"text": req.NegativePrompt, "clip": []any{"4", 1}}},
		"8": map[string]any{"class_type": "VAEDecode",
			"inputs": map[string]any{"samples": []any{"3", 0}, "vae": []any{"4", 2}}},
		"9": map[string]any{"class_type": "SaveImage",
			"inputs": map[string]any{"filename_prefix": "ai_studio", "images": []any{"8", 0}}},
	}
}

func (a *ComfyAdapter) Submit(ctx context.Context, req SubmitRequest) (*Result, error) {
	if req.TaskType == "video" {
		return &Result{Status: UpFailed, ErrorMsg: "ComfyUI 适配器当前内置的是文生图工作流，视频请切换 Seedance / 可灵"}, nil
	}
	payload := map[string]any{"prompt": a.graph(req), "client_id": uuid.NewString()}
	var resp struct {
		PromptID string `json:"prompt_id"`
		Error    any    `json:"error"`
	}
	if err := doJSON(ctx, http.MethodPost, a.cfg.ComfyBaseURL+"/prompt", nil, payload, &resp); err != nil {
		return &Result{Status: UpRunning, ErrorMsg: "", ProviderRequestID: ""}, nil
	}
	if resp.PromptID == "" {
		return &Result{Status: UpFailed, ErrorMsg: fmt.Sprintf("ComfyUI 未返回 prompt_id: %v", resp.Error)}, nil
	}
	return &Result{Status: UpRunning, Progress: 10, ProviderRequestID: resp.PromptID}, nil
}

func (a *ComfyAdapter) Poll(ctx context.Context, job *models.Job, req SubmitRequest) (*Result, error) {
	var history map[string]struct {
		Outputs map[string]struct {
			Images []struct {
				Filename  string `json:"filename"`
				Subfolder string `json:"subfolder"`
				Type      string `json:"type"`
			} `json:"images"`
		} `json:"outputs"`
		Status struct {
			Completed bool `json:"completed"`
		} `json:"status"`
	}
	if err := doJSON(ctx, http.MethodGet,
		fmt.Sprintf("%s/history/%s", a.cfg.ComfyBaseURL, job.ProviderRequestID), nil, nil, &history); err != nil {
		return nil, err
	}
	entry, ok := history[job.ProviderRequestID]
	if !ok {
		return &Result{Status: UpRunning, Progress: 45}, nil
	}
	var urls []string
	for _, node := range entry.Outputs {
		for _, img := range node.Images {
			q := url.Values{}
			q.Set("filename", img.Filename)
			q.Set("subfolder", img.Subfolder)
			q.Set("type", img.Type)
			v := fmt.Sprintf("%s/view?%s", a.cfg.ComfyBaseURL, q.Encode())
			_, u, err := a.m.SaveRemote(ctx, v, "out", filepath.Ext(img.Filename))
			if err != nil {
				continue
			}
			urls = append(urls, u)
		}
	}
	if len(urls) == 0 {
		return &Result{Status: UpRunning, Progress: 80}, nil
	}
	return &Result{Status: UpSucceeded, Progress: 100, ResultURLs: urls}, nil
}

func (a *ComfyAdapter) Cancel(ctx context.Context, job *models.Job) (bool, error) {
	// ComfyUI 支持 POST /interrupt 中断当前执行，尽力调用。
	err := doJSON(ctx, http.MethodPost, a.cfg.ComfyBaseURL+"/interrupt", nil, map[string]any{}, nil)
	if err != nil {
		return false, nil
	}
	return true, nil
}

var _ = os.Remove
var _ = strconv.Itoa
