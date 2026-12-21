package models

import "time"

// 任务状态机：合法状态枚举，严禁发明新状态字符串。
const (
	StatusQueued    = "queued"
	StatusRunning   = "running"
	StatusCanceling = "canceling"
	StatusCanceled  = "canceled"
	StatusSucceeded = "succeeded"
	StatusFailed    = "failed"
	StatusBlocked   = "blocked"
)

var TerminalStatuses = []string{StatusCanceled, StatusSucceeded, StatusFailed, StatusBlocked}

func IsTerminal(s string) bool {
	for _, t := range TerminalStatuses {
		if t == s {
			return true
		}
	}
	return false
}

type Model struct {
	ID               string  `json:"id"`
	Provider         string  `json:"provider"`
	UpstreamModel    string  `json:"upstream_model"`
	TaskType         string  `json:"task_type"`
	DisplayName      string  `json:"display_name"`
	Description      string  `json:"description"`
	CapabilitiesJSON string  `json:"capabilities_json"`
	CostPerUnit      float64 `json:"cost_per_unit"`
	Currency         string  `json:"currency"`
	Enabled          bool    `json:"enabled"`
	SortOrder        int     `json:"sort_order"`
}

type Project struct {
	ID             string     `json:"id"`
	UserID         string     `json:"user_id"`
	Title          string     `json:"title"`
	AgentStateJSON string     `json:"agent_state_json"`
	CreatedAt      time.Time  `json:"created_at"`
	UpdatedAt      time.Time  `json:"updated_at"`
}

type Job struct {
	ID                string     `json:"id"`
	ProjectID         string     `json:"project_id"`
	ParentJobID       string     `json:"parent_job_id,omitempty"`
	ModelID           string     `json:"model_id"`
	ModelName         string     `json:"model_name,omitempty"`
	Provider          string     `json:"provider"`
	TaskType          string     `json:"task_type"`
	ProviderRequestID string     `json:"provider_request_id,omitempty"`
	Status            string     `json:"status"`
	Prompt            string     `json:"prompt"`
	NegativePrompt    string     `json:"negative_prompt,omitempty"`
	ParamsJSON        string     `json:"params_json"`
	RefImages         []string   `json:"ref_images"`
	ResultURL         string     `json:"result_url,omitempty"`
	ResultURLs        []string   `json:"result_urls"`
	ThumbURL          string     `json:"thumb_url,omitempty"`
	ErrorMsg          string     `json:"error_msg,omitempty"`
	Progress          int        `json:"progress"`
	CostActual        float64    `json:"cost_actual"`
	CreatedAt         time.Time  `json:"created_at"`
	StartedAt         *time.Time `json:"started_at,omitempty"`
	FinishedAt        *time.Time `json:"finished_at,omitempty"`
}

type Asset struct {
	ID        string    `json:"id"`
	ProjectID string    `json:"project_id,omitempty"`
	JobID     string    `json:"job_id,omitempty"`
	AssetType string    `json:"asset_type"`
	Tag       string    `json:"tag"`
	URL       string    `json:"url"`
	ThumbURL  string    `json:"thumb_url,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}
