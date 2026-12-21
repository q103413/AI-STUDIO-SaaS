package models

// JobStatus 任务状态枚举 —— 严禁自行发明新状态字符串
type JobStatus string

const (
	StatusQueued    JobStatus = "queued"
	StatusRunning   JobStatus = "running"
	StatusCanceling JobStatus = "canceling"
	StatusCanceled  JobStatus = "canceled"
	StatusSucceeded JobStatus = "succeeded"
	StatusFailed    JobStatus = "failed"
	StatusBlocked   JobStatus = "blocked"
)

// IsTerminal 判断是否为终态
func (s JobStatus) IsTerminal() bool {
	switch s {
	case StatusCanceled, StatusSucceeded, StatusFailed, StatusBlocked:
		return true
	default:
		return false
	}
}

// CanTransitionTo 校验状态流转是否合法
func (s JobStatus) CanTransitionTo(next JobStatus) bool {
	switch s {
	case StatusQueued:
		return next == StatusRunning || next == StatusCanceled
	case StatusRunning:
		return next == StatusCanceling || next == StatusCanceled ||
			next == StatusSucceeded || next == StatusFailed || next == StatusBlocked
	case StatusCanceling:
		return next == StatusCanceled || next == StatusFailed
	default:
		// 终态不可逆
		return false
	}
}

// TaskType 任务类型
type TaskType string

const (
	TaskImage TaskType = "image"
	TaskVideo TaskType = "video"
)

// AIModel 模型注册表
type AIModel struct {
	ID              uint   `gorm:"primaryKey" json:"id"`
	Provider        string `gorm:"size:64;index" json:"provider"`
	TaskType        string `gorm:"size:16;index" json:"task_type"`
	DisplayName     string `gorm:"size:128" json:"display_name"`
	CapabilitiesJSON string `gorm:"type:text" json:"capabilities_json"`
	CostPerUnit     float64 `json:"cost_per_unit"`
	Enabled         bool   `gorm:"default:true" json:"enabled"`
	SortOrder       int    `gorm:"default:0" json:"sort_order"`
}

// AIProject 工作空间/项目
type AIProject struct {
	ID             uint   `gorm:"primaryKey" json:"id"`
	UserID         string `gorm:"size:64;index" json:"user_id"`
	Title          string `gorm:"size:255" json:"title"`
	AgentStateJSON string `gorm:"type:text" json:"agent_state_json"`
	CreatedAt      int64  `json:"created_at"`
}

// AIJob 生成任务表
type AIJob struct {
	ID                   uint      `gorm:"primaryKey" json:"id"`
	ProjectID            uint      `gorm:"index" json:"project_id"`
	ParentJobID          *uint     `gorm:"index" json:"parent_job_id"`
	ModelID              uint      `gorm:"index" json:"model_id"`
	ProviderRequestID    string    `gorm:"size:128;index" json:"provider_request_id"`
	Status               JobStatus `gorm:"size:16;index" json:"status"`
	Prompt               string    `gorm:"type:text" json:"prompt"`
	ParamsJSON           string    `gorm:"type:text" json:"params_json"`
	ResultURL            string    `gorm:"size:1024" json:"result_url"`
	ThumbURL             string    `gorm:"size:1024" json:"thumb_url"`
	ErrorMsg             string    `gorm:"type:text" json:"error_msg"`
	CostActual           float64   `json:"cost_actual"`
	CancelRequestedAt    int64     `json:"cancel_requested_at"`
	UpstreamCancelStatus string    `gorm:"size:32" json:"upstream_cancel_status"`
	CreatedAt            int64     `json:"created_at"`
	FinishedAt           int64     `json:"finished_at"`
	// Version 用于乐观锁，防晚到回调覆盖终态
	Version int `gorm:"default:0" json:"-"`
}

// AIAsset 资产库表
type AIAsset struct {
	ID        uint   `gorm:"primaryKey" json:"id"`
	ProjectID uint   `gorm:"index" json:"project_id"`
	JobID     *uint  `gorm:"index" json:"job_id"`
	AssetType string `gorm:"size:32" json:"asset_type"` // character/scene/style/reference/result
	Tag       string `gorm:"size:128" json:"tag"`
	URL       string `gorm:"size:1024" json:"url"`
	CreatedAt int64  `json:"created_at"`
}
