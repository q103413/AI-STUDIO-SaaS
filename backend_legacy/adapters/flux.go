package adapters

import (
	"context"
	"fmt"
	"os"

	"aistudio/backend/models"
)

// FluxAdapter FLUX 图像生成适配器（占位实现，接入时替换为真实调用）
type FluxAdapter struct {
	apiKey string
}

func NewFluxAdapter() *FluxAdapter {
	return &FluxAdapter{apiKey: os.Getenv("FLUX_API_KEY")}
}

func (a *FluxAdapter) Provider() string { return "flux" }

func (a *FluxAdapter) Capabilities() models.Capabilities {
	return models.Capabilities{
		Params: []models.ParamSpec{
			{Key: "width", Label: "宽度", Type: "int", Default: 1024, Min: f64(256), Max: f64(2048), Step: f64(64)},
			{Key: "height", Label: "高度", Type: "int", Default: 1024, Min: f64(256), Max: f64(2048), Step: f64(64)},
			{Key: "steps", Label: "步数", Type: "int", Default: 28, Min: f64(1), Max: f64(50), Step: f64(1)},
			{Key: "guidance", Label: "引导强度", Type: "float", Default: 3.5, Min: f64(1), Max: f64(10), Step: f64(0.1)},
			{Key: "seed", Label: "随机种子", Type: "int", Default: 0},
		},
		SupportsRefImages: true,
		MaxRefImages:      4,
		SupportsCancel:    true,
		Async:             true,
	}
}

func (a *FluxAdapter) Submit(ctx context.Context, req *SubmitRequest) (*SubmitResponse, error) {
	return nil, fmt.Errorf("Flux adapter 未接入真实密钥，请配置 FLUX_API_KEY 后实现 Submit 调用")
}

func (a *FluxAdapter) Poll(ctx context.Context, providerRequestID string) (*GenResult, error) {
	return nil, fmt.Errorf("Flux 轮询未实现")
}

func (a *FluxAdapter) Cancel(ctx context.Context, providerRequestID string) (bool, error) {
	return false, nil
}
