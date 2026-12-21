import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { api } from '@/api'
import type { AIModel, AIProject, AIJob, AIAsset, SSEEvent, JobStatus } from '@/types'

export const useWorkbenchStore = defineStore('workbench', () => {
  // 模型列表
  const models = ref<AIModel[]>([])
  // 当前选中的模型
  const selectedModelId = ref<number | null>(null)
  // 项目列表与当前项目
  const projects = ref<AIProject[]>([])
  const currentProjectId = ref<number | null>(null)
  // 任务列表
  const jobs = ref<AIJob[]>([])
  // 资产
  const assets = ref<AIAsset[]>([])
  // 模式：free / storyboard
  const mode = ref<'free' | 'storyboard'>('free')

  const selectedModel = computed(() =>
    models.value.find((m) => m.id === selectedModelId.value) ?? null,
  )

  async function loadModels() {
    models.value = await api.listModels()
    if (!selectedModelId.value && models.value.length) {
      selectedModelId.value = models.value[0].id
    }
  }

  async function loadProjects() {
    projects.value = await api.listProjects()
    if (!currentProjectId.value && projects.value.length) {
      currentProjectId.value = projects.value[0].id
    }
  }

  async function createProject(title: string) {
    const p = await api.createProject(title)
    projects.value.unshift(p)
    currentProjectId.value = p.id
    return p
  }

  async function loadJobs() {
    jobs.value = await api.listJobs(currentProjectId.value ?? undefined)
  }

  async function loadAssets() {
    assets.value = await api.listAssets(currentProjectId.value ?? undefined)
  }

  // 通过 SSE 事件局部更新任务，避免全量轮询
  function applySSE(e: SSEEvent) {
    if (e.type === 'job_created') {
      jobs.value.unshift(e.data as AIJob)
    } else if (e.type === 'job_update') {
      const d = e.data as { job_id: number; status: JobStatus; error_msg?: string; result_url?: string }
      const job = jobs.value.find((j) => j.id === d.job_id)
      if (job) {
        job.status = d.status
        if (d.error_msg !== undefined) job.error_msg = d.error_msg
        if (d.result_url !== undefined) job.result_url = d.result_url
      } else {
        // 本地未知的任务，拉一次列表
        loadJobs()
      }
    }
  }

  return {
    models,
    selectedModelId,
    selectedModel,
    projects,
    currentProjectId,
    jobs,
    assets,
    mode,
    loadModels,
    loadProjects,
    createProject,
    loadJobs,
    loadAssets,
    applySSE,
  }
})
