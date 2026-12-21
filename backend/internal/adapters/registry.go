package adapters

import (
	"aistudio/backend/internal/config"
	"aistudio/backend/internal/media"
	"aistudio/backend/internal/models"
)

// Registry 汇总所有可用适配器，并提供「连通性/密钥是否就绪」的诊断信息。
type Registry struct {
	cfg      *config.Config
	media    *media.Media
	adapters map[string]Adapter
}

type ProviderStatus struct {
	Provider string `json:"provider"`
	Ready    bool   `json:"ready"`
	Detail   string `json:"detail"`
}

func NewRegistry(cfg *config.Config, m *media.Media) *Registry {
	r := &Registry{cfg: cfg, media: m, adapters: map[string]Adapter{}}
	r.adapters["mock"] = NewMockAdapter(m)
	r.adapters["openai"] = NewOpenAIAdapter(cfg, m)
	r.adapters["ark"] = NewArkAdapter(cfg, m)
	r.adapters["kling"] = NewKlingAdapter(cfg, m)
	r.adapters["comfyui"] = NewComfyAdapter(cfg, m)
	r.adapters["llm"] = NewLLMAdapter(cfg, m)
	return r
}

func (r *Registry) Get(provider string) (Adapter, bool) {
	a, ok := r.adapters[provider]
	return a, ok
}

func (r *Registry) Status() []ProviderStatus {
	out := []ProviderStatus{
		{Provider: "mock", Ready: r.cfg.MockEnabled, Detail: "本地模拟出图/出片，无需任何 Key"},
	}
	openaiReady := r.cfg.OpenAIAPIKey != ""
	out = append(out, ProviderStatus{Provider: "openai", Ready: openaiReady,
		Detail: boolDetail(openaiReady, "OPENAI_API_KEY 已配置", "未配置 OPENAI_API_KEY（可填任意兼容网关）")})
	arkReady := r.cfg.ArkAPIKey != ""
	out = append(out, ProviderStatus{Provider: "ark", Ready: arkReady,
		Detail: boolDetail(arkReady, "ARK_API_KEY 已配置（Seedance / Seedream）", "未配置 ARK_API_KEY")})
	klingReady := r.cfg.KlingAK != "" && r.cfg.KlingSK != ""
	out = append(out, ProviderStatus{Provider: "kling", Ready: klingReady,
		Detail: boolDetail(klingReady, "可灵 AK/SK 已配置", "未配置 KLING_ACCESS_KEY / KLING_SECRET_KEY")})
	out = append(out, ProviderStatus{Provider: "comfyui", Ready: true,
		Detail: "本地 ComfyUI 地址：" + r.cfg.ComfyBaseURL + "（需自行启动）"})
	llmReady := r.cfg.LLMAPIKey != ""
	out = append(out, ProviderStatus{Provider: "llm", Ready: llmReady,
		Detail: boolDetail(llmReady, "LLM_API_KEY 已配置（文档 / 文案生成）", "未配置 LLM_API_KEY（文档会回落到本地模拟）")})
	return out
}

func (r *Registry) Ready(provider string) bool {
	for _, s := range r.Status() {
		if s.Provider == provider {
			return s.Ready
		}
	}
	return false
}

func boolDetail(ok bool, yes, no string) string {
	if ok {
		return yes
	}
	return no
}

var _ = models.StatusQueued
