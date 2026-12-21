// 前端类型定义，与后端 DTO 对齐

export type JobStatus =
  | 'queued'
  | 'running'
  | 'canceling'
  | 'canceled'
  | 'succeeded'
  | 'failed'
  | 'blocked'

export interface ParamSpec {
  key: string
  label: string
  type: 'string' | 'int' | 'float' | 'bool' | 'enum'
  default?: any
  min?: number
  max?: number
  step?: number
  enum?: string[]
  required?: boolean
  description?: string
}

export interface Capabilities {
  params: ParamSpec[]
  supported_sizes?: string[]
  supported_durations?: number[]
  supports_ref_images: boolean
  max_ref_images?: number
  supports_cancel: boolean
  async: boolean
}

export interface AIModel {
  id: number
  provider: string
  task_type: 'image' | 'video'
  display_name: string
  capabilities_json: string
  cost_per_unit: number
  enabled: boolean
  sort_order: number
  capabilities?: Capabilities
}

export interface AIProject {
  id: number
  user_id: string
  title: string
  agent_state_json: string
  created_at: number
}

export interface AIJob {
  id: number
  project_id: number
  parent_job_id?: number
  model_id: number
  provider_request_id: string
  status: JobStatus
  prompt: string
  params_json: string
  result_url: string
  thumb_url: string
  error_msg: string
  cost_actual: number
  cancel_requested_at: number
  created_at: number
  finished_at: number
}

export interface AIAsset {
  id: number
  project_id: number
  job_id?: number
  asset_type: string
  tag: string
  url: string
  created_at: number
}

export interface SSEEvent {
  type: string
  data: any
}
