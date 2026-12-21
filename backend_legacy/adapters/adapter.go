package adapters

import (
	"context"
	"aistudio/backend/models"
)

// GenResult 适配器返回的统一结果
type GenResult struct {
	ProviderRequestID string // 上游任务 ID
	Status            models.JobStatus
	ResultURL         string
	ThumbURL          string
	ErrorMsg          string
	// 是否被上游安全审核拦截
	Blocked bool
}

// MediaProviderAdapter 统一模型适配器接口
// 所有图片/视频厂商（FLUX、OpenAI Image、SD/ComfyUI、可灵、Seedance 等）
// 必须实现本接口，业务层与 Agent 层不得直接调用第三方 SDK。
type MediaProviderAdapter interface {
	// Provider 厂商标识
	Provider() string

	// Capabilities 返回该模型的能力描述，供前端动态渲染表单
	Capabilities() models.Capabilities

	// Submit 提交生成请求：做参数白名单校验（剥离未知字段），返回上游 provider_request_id
	Submit(ctx context.Context, req *SubmitRequest) (*SubmitResponse, error)

	// Poll 查询异步任务状态
	Poll(ctx context.Context, providerRequestID string) (*GenResult, error)

	// Cancel 尽力取消；不支持硬取消的上游返回 false
	Cancel(ctx context.Context, providerRequestID string) (bool, error)
}

// SubmitRequest 适配器统一的提交入参（已由上层翻译）
type SubmitRequest struct {
	Prompt    string
	Params    map[string]any
	RefImages []string // 统一 ref_images 数组，由各 Adapter 内部翻译
}

// SubmitResponse 提交返回
type SubmitResponse struct {
	ProviderRequestID string
	// 同步返回结果时直接带出
	ResultURL string
	Async     bool
}

// Registry 适配器注册表
type Registry struct {
	adapters map[string]MediaProviderAdapter
}

func NewRegistry() *Registry {
	return &Registry{adapters: make(map[string]MediaProviderAdapter)}
}

func (r *Registry) Register(a MediaProviderAdapter) {
	r.adapters[a.Provider()] = a
}

func (r *Registry) Get(provider string) (MediaProviderAdapter, bool) {
	a, ok := r.adapters[provider]
	return a, ok
}

func (r *Registry) All() []MediaProviderAdapter {
	out := make([]MediaProviderAdapter, 0, len(r.adapters))
	for _, a := range r.adapters {
		out = append(out, a)
	}
	return out
}
