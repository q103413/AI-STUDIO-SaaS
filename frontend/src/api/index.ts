import {visiting,visitor,visitorModels} from './experience'
import type {
  AdminEnv,
  AdminLogPage,
  AdminOverview,
  AdminUserDetail,
  AdminUserPage,
  AIModel,
  ApiErrorPayload,
  AppSettings,
  Asset,
  Health,
  Job,
  Plan,
  PointLog,
  PointPackage,
  Project,
  PublicSettings,
  SubmitJobPayload,
  SubmitJobResult,
  User,
} from '@/types'
import { CODE_INSUFFICIENT_POINTS } from '@/types'

const JSON_HEADERS = { 'Content-Type': 'application/json' }
const TOKEN_KEY = 'aistudio.token'

export function getToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) ?? ''
  } catch {
    return ''
  }
}

export function setToken(token: string) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* 隐私模式下 localStorage 可能不可用 */
  }
}

/** 业务错误：保留 code / balance / cost，供 UI 判断「积分不足」等场景 */
export class ApiError extends Error {
  status: number
  code?: string
  balance?: number
  cost?: number

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.error || `请求失败 (${status})`)
    this.status = status
    this.code = payload.code
    this.balance = payload.balance
    this.cost = payload.cost
  }

  get isInsufficientPoints() {
    return this.status === 402 && this.code === CODE_INSUFFICIENT_POINTS
  }

  get isUnauthorized() {
    return this.status === 401
  }
}

let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  if(visiting.value&&!['/api/health','/api/settings/public','/api/models','/api/providers'].includes(path.split('?')[0])) throw new Error('体验空间不访问账号数据，请登录后操作')
  const token = visiting.value?'':getToken()
  const res = await fetch(path, {
    ...init,
    headers: {
      ...(init.body ? JSON_HEADERS : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  })
  if (!res.ok) {
    let payload: ApiErrorPayload = {}
    try {
      payload = (await res.json()) as ApiErrorPayload
    } catch {
      /* 忽略非 JSON 错误体 */
    }
    if (res.status === 401 && token) onUnauthorized?.()
    throw new ApiError(res.status, payload)
  }
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export const api = {
  health: () => request<Health>('/api/health'),

  /* ---------- 账号 ---------- */
  register: (payload: { username: string; password: string; nickname?: string; email?: string }) =>
    request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { username: string; password: string }) =>
    request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  publicSettings: () => request<PublicSettings>('/api/settings/public'),

  me: () => request<{ user: User }>('/api/auth/me').then((r) => r.user),

  logout: () => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  /* ---------- 积分 ---------- */
  pointsSummary: () => request<{ balance: number; user: User }>('/api/points/summary'),

  pointLogs: () => request<{ logs: PointLog[] }>('/api/points/logs').then((r) => r.logs),

  pointPackages: () => request<{ packages: PointPackage[] }>('/api/points/packages').then((r) => r.packages),

  recharge: (packageId: string) =>
    request<{ ok: boolean; balance: number; added: number; package: PointPackage }>('/api/points/recharge', {
      method: 'POST',
      body: JSON.stringify({ package_id: packageId }),
    }),

  /* ---------- 模型 ---------- */
  models: (taskType?: string) =>
    request<{ models: AIModel[] }>(`/api/models${taskType ? `?task_type=${taskType}` : ''}`).then((r) => visiting.value?visitorModels(r.models):r.models),

  providers: () => request<{ providers: Health['providers'] }>('/api/providers').then((r) => r.providers ?? []),

  projects: () => visiting.value?Promise.resolve(visitor.projects()):request<{ projects: Project[] }>('/api/projects').then((r) => r.projects),

  createProject: (title: string) => visiting.value?Promise.resolve(visitor.project(title)):
    request<Project>('/api/projects', { method: 'POST', body: JSON.stringify({ title }) }),

  patchProject: (id: string, payload: { title?: string; agent_state?: unknown }) => visiting.value?Promise.resolve(visitor.patch(id,payload)):
    request<Project>(`/api/projects/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  jobs: (params: { project_id?: string; task_type?: string; limit?: number } = {}) => {
    const q = new URLSearchParams()
    if (params.project_id) q.set('project_id', params.project_id)
    if (params.task_type) q.set('task_type', params.task_type)
    q.set('limit', String(params.limit ?? 60))
    if(visiting.value)return Promise.resolve(visitor.jobs(params.project_id).filter(j=>!params.task_type||j.task_type===params.task_type).slice(0,params.limit??60))
    return request<{ jobs: Job[] }>(`/api/jobs?${q.toString()}`).then((r) => r.jobs)
  },

  submitJob: (payload: SubmitJobPayload) => visiting.value?visitor.render(payload):
    request<SubmitJobResult>('/api/jobs', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  cancelJob: (id: string) =>
    request<{ ok: boolean; status: string; message: string }>(`/api/jobs/${id}/cancel`, { method: 'POST' }),

  retryJob: (id: string) => visiting.value?visitor.retry(id): request<Job>(`/api/jobs/${id}/retry`, { method: 'POST' }),

  assets: (params: { project_id?: string; tag?: string } = {}) => {
    const q = new URLSearchParams()
    if (params.project_id) q.set('project_id', params.project_id)
    if (params.tag) q.set('tag', params.tag)
    if(visiting.value)return Promise.resolve(visitor.assets(params.project_id,params.tag))
    return request<{ assets: Asset[] }>(`/api/assets?${q.toString()}`).then((r) => r.assets)
  },

  uploadAsset: (file: File, opts: { project_id?: string; tag?: string } = {}) => {
    if(visiting.value)return Promise.resolve(visitor.upload(file,opts.project_id,opts.tag))
    const form = new FormData()
    form.append('file', file)
    if (opts.project_id) form.append('project_id', opts.project_id)
    form.append('tag', opts.tag ?? 'ref')
    return request<Asset>('/api/assets', { method: 'POST', body: form })
  },

  deleteAsset: (id: string) => visiting.value?Promise.resolve(visitor.remove(id)): request<{ ok: boolean }>(`/api/assets/${id}`, { method: 'DELETE' }),

  plan: (payload: {
    brief: string
    task_type: string
    style?: string
    ratio?: string
    model_id?: string
    shot_count?: number
    project_id?: string
  }) => visiting.value?Promise.resolve(visitor.plan(payload)):request<Plan>('/api/agent/plan', { method: 'POST', body: JSON.stringify(payload) }),

  /* ---------- 管理后台 ---------- */
  adminOverview: () => request<AdminOverview>('/api/admin/overview'),

  adminUsers: (params: { q?: string; status?: string; role?: string; page?: number; size?: number } = {}) => {
    const q = new URLSearchParams()
    if (params.q) q.set('q', params.q)
    if (params.status) q.set('status', params.status)
    if (params.role) q.set('role', params.role)
    q.set('page', String(params.page ?? 1))
    q.set('size', String(params.size ?? 12))
    return request<AdminUserPage>(`/api/admin/users?${q.toString()}`)
  },

  adminUser: (id: string) => request<AdminUserDetail>(`/api/admin/users/${id}`),

  adminPatchUser: (
    id: string,
    payload: { nickname?: string; email?: string; role?: string; status?: number },
  ) =>
    request<{ ok: boolean; user: User }>(`/api/admin/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminAdjustPoints: (id: string, payload: { delta: number; reason: string }) =>
    request<{ ok: boolean; balance: number; delta: number }>(`/api/admin/users/${id}/points`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminResetPassword: (id: string, password: string) =>
    request<{ ok: boolean }>(`/api/admin/users/${id}/password`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  adminDeleteUser: (id: string) => request<{ ok: boolean }>(`/api/admin/users/${id}`, { method: 'DELETE' }),

  adminLogs: (params: { kind?: string; q?: string; page?: number; size?: number } = {}) => {
    const q = new URLSearchParams()
    if (params.kind) q.set('kind', params.kind)
    if (params.q) q.set('q', params.q)
    q.set('page', String(params.page ?? 1))
    q.set('size', String(params.size ?? 20))
    return request<AdminLogPage>(`/api/admin/logs?${q.toString()}`)
  },

  adminModels: () => request<{ models: AIModel[] }>('/api/admin/models').then((r) => r.models),

  adminPatchModel: (
    id: string,
    payload: {
      enabled?: boolean
      display_name?: string
      description?: string
      cost_per_unit?: number
      sort_order?: number
    },
  ) =>
    request<{ ok: boolean; model: AIModel }>(`/api/admin/models/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminSettings: () => request<{ settings: AppSettings; env: AdminEnv }>('/api/admin/settings'),

  adminSaveSettings: (payload: AppSettings) =>
    request<{ ok: boolean; settings: AppSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
}
