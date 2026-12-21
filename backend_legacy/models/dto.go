package models

// DTO 层：前端与后端交互的数据结构

// Capabilities 模型能力描述，前端据此动态渲染参数表单
type Capabilities struct {
	// 支持的参数列表，每个参数描述类型、范围、默认值、是否必填
	Params []ParamSpec `json:"params"`
	// 支持的图片/视频规格
	SupportedSizes     []string `json:"supported_sizes,omitempty"`
	SupportedDurations []int    `json:"supported_durations,omitempty"`
	// 是否支持参考图（多图编辑/img2img）
	SupportsRefImages bool `json:"supports_ref_images"`
	// 参考图数量限制
	MaxRefImages int `json:"max_ref_images,omitempty"`
	// 是否支持取消
	SupportsCancel bool `json:"supports_cancel"`
	// 同步/异步
	Async bool `json:"async"`
}

// ParamSpec 单个参数的规格描述
type ParamSpec struct {
	Key         string      `json:"key"`                   // 参数名，如 width/height/steps/seed
	Label       string      `json:"label"`                 // 显示名
	Type        string      `json:"type"`                  // string/int/float/bool/enum
	Default     interface{} `json:"default,omitempty"`     // 默认值
	Min         *float64    `json:"min,omitempty"`         // 数值最小值
	Max         *float64    `json:"max,omitempty"`         // 数值最大值
	Step        *float64    `json:"step,omitempty"`        // 数值步进
	Enum        []string    `json:"enum,omitempty"`        // 枚举可选值
	Required    bool        `json:"required"`              // 是否必填
	Description string      `json:"description,omitempty"` // 说明
}

// SubmitJobRequest 创建任务请求
type SubmitJobRequest struct {
	ProjectID uint           `json:"project_id" binding:"required"`
	ModelID   uint           `json:"model_id" binding:"required"`
	Prompt    string         `json:"prompt" binding:"required"`
	Params    map[string]any `json:"params,omitempty"`
	RefImages []string       `json:"ref_images,omitempty"` // 统一传 URL / asset_id
}

// JobResponse 任务响应（不含内部字段）
type JobResponse struct {
	ID                uint      `json:"id"`
	ProjectID         uint      `json:"project_id"`
	ModelID           uint      `json:"model_id"`
	Status            JobStatus `json:"status"`
	Prompt            string    `json:"prompt"`
	Params            any       `json:"params"`
	ResultURL         string    `json:"result_url"`
	ThumbURL          string    `json:"thumb_url"`
	ErrorMsg          string    `json:"error_msg"`
	CostActual        float64   `json:"cost_actual"`
	CancelRequestedAt int64     `json:"cancel_requested_at"`
	CreatedAt         int64     `json:"created_at"`
	FinishedAt        int64     `json:"finished_at"`
}
