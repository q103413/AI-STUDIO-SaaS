package adapters

import (
	"context"
	"encoding/json"
	"fmt"
	"os"

	"aistudio/backend/models"
)

// OpenAIAdapter OpenAI 图像生成适配器（同步 HTTP API，但在 Worker 内异步执行）
type OpenAIAdapter struct {
	apiKey string
	base   string
}

func NewOpenAIAdapter() *OpenAIAdapter {
	return &OpenAIAdapter{
		apiKey: os.Getenv("OPENAI_API_KEY"),
		base:   getEnv("OPENAI_BASE_URL", "https://api.openai.com/v1"),
	}
}

func (a *OpenAIAdapter) Provider() string { return "openai" }

func (a *OpenAIAdapter) Capabilities() models.Capabilities {
	return models.Capabilities{
		Params: []models.ParamSpec{
			{Key: "size", Label: "尺寸", Type: "enum", Default: "1024x1024",
				Enum: []string{"1024x1024", "1536x1024", "1024x1536", "1792x1024", "1024x1792"}},
			{Key: "quality", Label: "质量", Type: "enum", Default: "standard",
				Enum: []string{"standard", "hd"}},
			{Key: "n", Label: "数量", Type: "int", Default: 1, Min: f64(1), Max: f64(4), Step: f64(1)},
		},
		SupportsRefImages: false,
		SupportsCancel:    false,
		Async:             false,
	}
}

func (a *OpenAIAdapter) Submit(ctx context.Context, req *SubmitRequest) (*SubmitResponse, error) {
	// 参数白名单：剥离未知字段
	body := map[string]any{
		"model":  "dall-e-3",
		"prompt": req.Prompt,
		"n":      1,
		"size":   "1024x1024",
	}
	if v, ok := req.Params["size"]; ok {
		body["size"] = v
	}
	if v, ok := req.Params["quality"]; ok {
		body["quality"] = v
	}

	// TODO: 实际 HTTP 调用。这里返回占位，接入时替换为真实请求。
	_ = json.Marshal(body)
	return &SubmitResponse{
		ProviderRequestID: fmt.Sprintf("openai-%d", 0),
		Async:             false,
	}, fmt.Errorf("OpenAI adapter 未接入真实密钥，请配置 OPENAI_API_KEY 后实现 Submit 调用")
}

func (a *OpenAIAdapter) Poll(ctx context.Context, providerRequestID string) (*GenResult, error) {
	return nil, fmt.Errorf("OpenAI 为同步模型，无需轮询")
}

func (a *OpenAIAdapter) Cancel(ctx context.Context, providerRequestID string) (bool, error) {
	return false, nil
}

func getEnv(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func f64(v float64) *float64 { return &v }
