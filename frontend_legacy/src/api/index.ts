import type { AIModel, AIProject, AIJob, AIAsset } from '@/types'

const BASE = '/api'

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(body.error || `请求失败: ${res.status}`)
  }
  return res.json()
}

export const api = {
  listModels: () => request<AIModel[]>('/models'),
  listProjects: () => request<AIProject[]>('/projects'),
  createProject: (title: string) =>
    request<AIProject>('/projects', { method: 'POST', body: JSON.stringify({ title }) }),

  listJobs: (projectId?: number) =>
    request<AIJob[]>(`/jobs${projectId ? `?project_id=${projectId}` : ''}`),
  getJob: (id: number) => request<AIJob>(`/jobs/${id}`),
  submitJob: (payload: {
    project_id: number
    model_id: number
    prompt: string
    params?: Record<string, any>
    ref_images?: string[]
  }) => request<AIJob>('/jobs', { method: 'POST', body: JSON.stringify(payload) }),
  cancelJob: (id: number) => request<AIJob>(`/jobs/${id}/cancel`, { method: 'POST' }),
  retryJob: (id: number) => request<AIJob>(`/jobs/${id}/retry`, { method: 'POST' }),

  createAsset: (payload: {
    project_id: number
    asset_type: string
    tag?: string
    url: string
  }) => request<AIAsset>('/assets', { method: 'POST', body: JSON.stringify(payload) }),
  listAssets: (projectId?: number) =>
    request<AIAsset[]>(`/assets${projectId ? `?project_id=${projectId}` : ''}`),
}
