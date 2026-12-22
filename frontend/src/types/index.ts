export type TaskType = 'image' | 'video' | 'doc'
export type JobStatus = 'queued' | 'running' | 'canceling' | 'canceled' | 'succeeded' | 'failed' | 'blocked'

export interface ParamOption {
  label: string
  value: string | number | boolean
}

export interface ParamSpec {
  key: string
  label: string
  type: 'select' | 'number' | 'slider' | 'switch' | 'text'
  default?: string | number | boolean
  options?: ParamOption[]
  min?: number
  max?: number
  step?: number
  hint?: string
}

export interface Capabilities {
  modes: string[]
  max_ref_images: number
  params: ParamSpec[]
  supports: Record<string, boolean>
}

export interface AIModel {
  id: string
  provider: string
  upstream_model: string
  task_type: TaskType
  display_name: string
  description: string
  capabilities: Capabilities
  cost_per_unit: number
  currency: string
  enabled: boolean
  sort_order: number
  provider_ready: boolean
  /** 一次生成要扣的积分（后端按模型单价换算，零价模型给演示价） */
  points_cost: number
}

export interface Job {
  id: string
  project_id: string
  parent_job_id?: string
  model_id: string
  model_name?: string
  provider: string
  task_type: TaskType
  provider_request_id?: string
  status: JobStatus
  prompt: string
  negative_prompt?: string
  params_json: string
  ref_images: string[]
  result_url?: string
  result_urls: string[]
  thumb_url?: string
  error_msg?: string
  progress: number
  cost_actual: number
  created_at: string
  started_at?: string
  finished_at?: string
}

export interface Asset {
  id: string
  project_id?: string
  job_id?: string
  asset_type: string
  tag: string
  url: string
  thumb_url?: string
  created_at: string
}

export interface Project {
  id: string
  user_id: string
  title: string
  agent_state_json: string
  created_at: string
  updated_at: string
}

export interface ProviderStatus {
  provider: string
  ready: boolean
  detail: string
}

export interface Health {
  status: string
  time: string
  uptime_sec: number
  mysql?: { ok: boolean; error?: string }
  redis?: { ok: boolean; error?: string; queue_depth?: number }
  ffmpeg?: { ok: boolean; version?: string; error?: string }
  providers?: ProviderStatus[]
}

export interface Shot {
  index: number
  title: string
  prompt: string
  duration: number
  model_id: string
  ratio: string
}

export interface Plan {
  task_type: TaskType
  model_id: string
  model_name: string
  reason: string
  shots: Shot[]
}

export interface SubmitJobPayload {
  project_id?: string
  parent_job_id?: string
  model_id: string
  mode?: string
  prompt: string
  negative_prompt?: string
  style?: string
  ratio?: string
  params?: Record<string, unknown>
  ref_images?: string[]
}

export interface User {
  id: string
  username: string
  email: string
  nickname: string
  role: string
  points: number
  status: number
  created_at: string
  last_login_at?: string
}

export type PointLogKind = 'signup_bonus' | 'recharge' | 'consume' | 'refund' | 'adjust'

export interface PointLog {
  id: string
  user_id: string
  delta: number
  balance_after: number
  kind: PointLogKind
  reason: string
  job_id?: string
  created_at: string
}

export interface PointPackage {
  id: string
  name: string
  points: number
  price: number
  tag: string
  desc: string
}

export interface SubmitJobResult {
  job: Job
  model: AIModel
  match_reason: string
  provider_ready: boolean
  points_cost: number
  balance: number
}

/** 后端 402 积分不足时抛出的错误标记 */
export const CODE_INSUFFICIENT_POINTS = 'insufficient_points'

/* ==================== 管理后台 ==================== */

export interface AdminUserRow extends User {
  project_count: number
  job_count: number
  spent_points: number
  recharged_points: number
}

export interface AdminPointLog extends PointLog {
  username: string
  nickname: string
}

export interface ModelUsage {
  model_id: string
  model_name: string
  count: number
}

export interface DailyCount {
  date: string
  jobs: number
  consumed: number
}

export interface AdminOverview {
  users_total: number
  users_active: number
  users_disabled: number
  users_new_today: number
  admins: number
  projects_total: number
  jobs_total: number
  jobs_today: number
  jobs_running: number
  jobs_succeeded: number
  jobs_failed: number
  points_balance: number
  points_consumed: number
  points_refunded: number
  points_recharged: number
  points_consumed_today: number
  top_models: ModelUsage[]
  daily: DailyCount[]
  recent_users: AdminUserRow[]
}

export interface AppSettings {
  site_name: string
  announcement: string
  signup_bonus_points: number
  token_ttl_hours: number
  register_enabled: boolean
  packages: PointPackage[]
}

export interface AdminEnv {
  app_port: number
  public_base: string
  storage_dir: string
  mock_enabled: boolean
  go_env: string
  auth_secret: string
  provider_status: ProviderStatus[]
}

/** 公开站点配置：登录页与工作台公告使用 */
export interface PublicSettings {
  site_name: string
  announcement: string
  register_enabled: boolean
  signup_bonus_points: number
}

export interface AdminUserDetail {
  user: AdminUserRow
  jobs: Job[]
  logs: AdminPointLog[]
  projects: Project[]
}

export interface AdminUserPage {
  total: number
  page: number
  size: number
  users: AdminUserRow[]
}

export interface AdminLogPage {
  total: number
  page: number
  size: number
  logs: AdminPointLog[]
}

export interface ApiErrorPayload {
  error?: string
  code?: string
  balance?: number
  cost?: number
}

/** 大图灯箱里的单条媒体 */
export interface LightboxItem {
  id: string
  url: string
  type: 'image' | 'video'
  title?: string
  prompt?: string
  poster?: string
}

