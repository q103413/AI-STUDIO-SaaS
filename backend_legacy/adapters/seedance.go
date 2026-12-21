package adapters

import (
	"context"
	"fmt"
	"os"

	"aistudio/backend/models"
)

// SeedanceAdapter 视频生成适配器（占位实现，可灵/Seedance 等异步视频模型）
type SeedanceAdapter struct {
	apiKey string
}

func NewSeedanceAdapter() *SeedanceAdapter {
	return &SeedanceAdapter{apiKey: os.Getenv("SEEDANCE_API_KEY")}
}

func (a *SeedanceAdapter) Provider() string { return "seedance" }

func (a *SeedanceAdapter) Capabilities() models.Capabilities {
	return models.Capabilities{
		Params: []models.ParamSpec{
			{Key: "duration", Label: "时长(秒)", Type: "int", Default: 5, Min: f64(3), Max: f64(10), Step: f64(1)},
			{Key: "resolution", Label: "分辨率", Type: "enum", Default: "720p",
				Enum: []string{"720p", "1080p"}},
			{Key: "aspect_ratio", Label: "画幅", Type: "enum", Default: "16:9",
				Enum: []string{"16:9", "9:16", "1:1"}},
		},
		SupportsRefImages: true,
		MaxRefImages:      1,
		SupportsCancel:    true,
		Async:             true,
	}
}

func (a *SeedanceAdapter) Submit(ctx context.Context, req *SubmitRequest) (*SubmitResponse, error) {
	return nil, fmt.Errorf("Seedance adapter 未接入真实密钥，请配置 SEEDANCE_API_KEY 后实现 Submit 调用")
}

func (a *SeedanceAdapter) Poll(ctx context.Context, providerRequestID string) (*GenResult, error) {
	return nil, fmt.Errorf("Seedance 轮询未实现")
}

func (a *SeedanceAdapter) Cancel(ctx context.Context, providerRequestID string) (bool, error) {
	return false, nil
}
