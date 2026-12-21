package models

import "time"

// User 是工作台的账号主体，所有项目 / 任务 / 资产按 UserID 隔离。
type User struct {
	ID          string     `json:"id"`
	Username    string     `json:"username"`
	Email       string     `json:"email"`
	Nickname    string     `json:"nickname"`
	Role        string     `json:"role"`
	Points      int64      `json:"points"`
	Status      int        `json:"status"` // 1 正常 / 0 停用
	CreatedAt   time.Time  `json:"created_at"`
	LastLoginAt *time.Time `json:"last_login_at,omitempty"`
}

// PointLog 是积分流水：充值 / 注册赠送 / 生成扣费 / 失败退还。
type PointLog struct {
	ID        string    `json:"id"`
	UserID    string    `json:"user_id"`
	Delta     int64     `json:"delta"`
	Balance   int64     `json:"balance_after"`
	Kind      string    `json:"kind"`
	Reason    string    `json:"reason"`
	JobID     string    `json:"job_id,omitempty"`
	CreatedAt time.Time `json:"created_at"`
}

const (
	PointsKindSignup   = "signup_bonus"
	PointsKindRecharge = "recharge"
	PointsKindConsume  = "consume"
	PointsKindRefund   = "refund"
	PointsKindAdjust   = "adjust" // 后台手动调整
)

// PointPackage 是充值套餐，后台可改。
type PointPackage struct {
	ID     string  `json:"id"`
	Name   string  `json:"name"`
	Points int64   `json:"points"`
	Price  float64 `json:"price"`
	Tag    string  `json:"tag"`
	Desc   string  `json:"desc"`
}

// Settings 是后台可改的运行时配置，未配置时回落到 .env / 代码默认值。
type Settings struct {
	SiteName        string         `json:"site_name"`
	Announcement    string         `json:"announcement"`
	SignupBonus     int64          `json:"signup_bonus_points"`
	TokenTTLHours   int            `json:"token_ttl_hours"`
	RegisterEnabled bool           `json:"register_enabled"`
	Packages        []PointPackage `json:"packages"`
}

// AdminUserRow 是后台用户列表的一行（含聚合统计）。
type AdminUserRow struct {
	User
	ProjectCount    int64 `json:"project_count"`
	JobCount        int64 `json:"job_count"`
	SpentPoints     int64 `json:"spent_points"`
	RechargedPoints int64 `json:"recharged_points"`
}

// AdminPointLog 是后台全局流水的一行（带用户名）。
type AdminPointLog struct {
	PointLog
	Username string `json:"username"`
	Nickname string `json:"nickname"`
}

// ModelUsage 用于概览的模型用量排行。
type ModelUsage struct {
	ModelID   string `json:"model_id"`
	ModelName string `json:"model_name"`
	Count     int64  `json:"count"`
}

// DailyCount 是近 7 天的按天统计。
type DailyCount struct {
	Date     string `json:"date"`
	Jobs     int64  `json:"jobs"`
	Consumed int64  `json:"consumed"`
}

// AdminOverview 是后台概览页的数据。
type AdminOverview struct {
	UsersTotal        int64          `json:"users_total"`
	UsersActive       int64          `json:"users_active"`
	UsersDisabled     int64          `json:"users_disabled"`
	UsersNewToday     int64          `json:"users_new_today"`
	Admins            int64          `json:"admins"`
	ProjectsTotal     int64          `json:"projects_total"`
	JobsTotal         int64          `json:"jobs_total"`
	JobsToday         int64          `json:"jobs_today"`
	JobsRunning       int64          `json:"jobs_running"`
	JobsSucceeded     int64          `json:"jobs_succeeded"`
	JobsFailed        int64          `json:"jobs_failed"`
	PointsBalance     int64          `json:"points_balance"`
	PointsConsumed    int64          `json:"points_consumed"`
	PointsRefunded    int64          `json:"points_refunded"`
	PointsRecharged   int64          `json:"points_recharged"`
	PointsConsumed24h int64          `json:"points_consumed_today"`
	TopModels         []ModelUsage   `json:"top_models"`
	Daily             []DailyCount   `json:"daily"`
	RecentUsers       []AdminUserRow `json:"recent_users"`
}
