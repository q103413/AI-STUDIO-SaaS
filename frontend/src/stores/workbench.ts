import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import { api } from '@/api'
import type { AIModel, Asset, Health, Job, Project, SubmitJobPayload, TaskType } from '@/types'
import { applyJobEvent, ensureAsset } from '@/stores/sse'
import { useAuthStore } from '@/stores/auth'
import { SCENARIOS } from '@/data/scenarios'

export const PROVIDER_LABEL: Record<string, string> = {
  ark: '火山方舟',
  openai: 'OpenAI 兼容',
  kling: '可灵',
  comfyui: 'ComfyUI',
  llm: '文档 LLM',
  mock: '本地模拟',
}

export interface AppliedPreset {
  title: string
  kind: TaskType
  prompt: string
  ratio?: string
  style?: string
  params?: Record<string, unknown>
  modelIds?: string[]
}

export const STATUS_META: Record<string, { label: string; tone: string; dot: string }> = {
  queued: { label: '排队中', tone: 'text-muted', dot: 'bg-faint' },
  running: { label: '生成中', tone: 'text-aqua', dot: 'bg-aqua' },
  canceling: { label: '取消中', tone: 'text-warn', dot: 'bg-warn' },
  canceled: { label: '已取消', tone: 'text-faint', dot: 'bg-faint' },
  succeeded: { label: '已完成', tone: 'text-ok', dot: 'bg-ok' },
  failed: { label: '失败', tone: 'text-bad', dot: 'bg-bad' },
  blocked: { label: '审核拦截', tone: 'text-warn', dot: 'bg-warn' },
}

export const useWorkbenchStore = defineStore('workbench', () => {
  const models = ref<AIModel[]>([])
  const projects = ref<Project[]>([])
  const currentProjectId = ref('')
  const jobs = ref<Job[]>([])
  const assets = ref<Asset[]>([])
  const health = ref<Health | null>(null)

  const mode = ref<'free' | 'agent'>('free')
  const selectedModelId = ref('')
  const taskFilter = ref<'all' | TaskType>('all')
  const loading = reactive({ models: false, jobs: false, assets: false, health: false })

  /** 当前场景（首页大图 / 工作台大图与场景库共用，保证两边同步） */
  const activeSceneId = ref(SCENARIOS[0].id)
  /** 首页跳转工作台的意图：进入工作台 bootstrap 完成后执行一次 */
  const pendingEntry = ref<{
    mode?: 'free' | 'agent'
    sceneId?: string
    taskFilter?: 'all' | TaskType
    /** 进入后自动套用该场景的第一个模板 */
    applyTemplate?: boolean
    /** 进入后套用指定示例库条目（精确到某条模板） */
    exampleId?: string
    prompt?: string
    rework?: AppliedPreset
    referenceFile?: File
    exactModelId?: string
  } | null>(null)

  function setScene(id: string) {
    if (SCENARIOS.some((s) => s.id === id)) activeSceneId.value = id
  }

  // 场景模板套用：preset 变化时 +1，Workbench 据此把内容灌进输入区
  const preset = ref<AppliedPreset | null>(null)
  const presetSeq = ref(0)

  function applyPreset(p: AppliedPreset) {
    preset.value = p
    presetSeq.value += 1
    mode.value = 'free'
    // 选模型：模板推荐里优先挑「已就绪」的，失败再退到同类型已就绪模型
    const pool = models.value.filter((m) => m.task_type === p.kind)
    const recommended = (p.modelIds ?? [])
      .map((id) => models.value.find((m) => m.id === id))
      .filter((m): m is (typeof models.value)[number] => !!m && m.task_type === p.kind)
    const chosen =
      recommended.find((m) => m.provider_ready) ??
      pool.find((m) => m.provider_ready) ??
      recommended[0] ??
      pool[0]
    if (chosen) selectedModelId.value = chosen.id
  }

  const selectedModel = computed(() => models.value.find((m) => m.id === selectedModelId.value) ?? null)
  const currentProject = computed(() => projects.value.find((p) => p.id === currentProjectId.value) ?? null)

  const groupedModels = computed(() => {
    const groups = new Map<string, AIModel[]>()
    for (const m of models.value) {
      const list = groups.get(m.provider) ?? []
      list.push(m)
      groups.set(m.provider, list)
    }
    return Array.from(groups.entries()).map(([provider, list]) => ({
      provider,
      label: PROVIDER_LABEL[provider] ?? provider,
      models: list,
    }))
  })

  const filteredJobs = computed(() =>
    taskFilter.value === 'all' ? jobs.value : jobs.value.filter((j) => j.task_type === taskFilter.value),
  )

  const counts = computed(() => {
    const c = { running: 0, queued: 0, succeeded: 0, failed: 0, blocked: 0, canceled: 0 }
    for (const j of jobs.value) {
      if (j.status in c) c[j.status as keyof typeof c] += 1
    }
    return c
  })

  const providerStatus = computed(() => health.value?.providers ?? [])

  function applySSE(event: string, payload: unknown) {
    if (event === 'job.created' || event === 'job.updated') {
      jobs.value = applyJobEvent(jobs.value, payload as Job)
    }
    if (event === 'asset.created') {
      assets.value = ensureAsset(assets.value, payload as Asset)
    }
    // 失败 / 取消退还积分：实时同步顶栏余额，不用重进页面
    if (event === 'points.updated') {
      const p = payload as { balance?: number }
      if (typeof p?.balance === 'number') useAuthStore().setBalance(p.balance)
    }
  }

  /** 切换账号 / 退出登录时清空上一个用户的数据，避免串号显示 */
  function reset() {
    models.value = []
    projects.value = []
    currentProjectId.value = ''
    jobs.value = []
    assets.value = []
    selectedModelId.value = ''
    preset.value = null
    presetSeq.value = 0
    mode.value = 'free'
    taskFilter.value = 'all'
    activeSceneId.value = SCENARIOS[0].id
  }

  async function loadModels() {
    loading.models = true
    try {
      models.value = await api.models()
      if (!selectedModelId.value || !models.value.some((m) => m.id === selectedModelId.value)) {
        // 优先默认选中「本地模拟 / 已就绪」的图像模型，避免首屏就落在一个没配 Key 的模型上
        const ready = models.value.filter((m) => m.provider_ready)
        const first =
          models.value.find((m) => m.provider === 'mock' && m.task_type === 'image') ??
          ready.find((m) => m.task_type === 'image') ??
          ready[0] ??
          models.value.find((m) => m.task_type === 'image') ??
          models.value[0]
        if (first) selectedModelId.value = first.id
      }
    } finally {
      loading.models = false
    }
  }

  async function loadHealth() {
    loading.health = true
    try {
      health.value = await api.health()
    } catch {
      health.value = null
    } finally {
      loading.health = false
    }
  }

  async function loadProjects() {
    projects.value = await api.projects()
    if (!currentProjectId.value && projects.value.length) {
      currentProjectId.value = projects.value[0].id
    }
  }

  async function ensureProject(title = '新建创作') {
    if (currentProjectId.value) return currentProjectId.value
    const p = await api.createProject(title)
    projects.value = [p, ...projects.value]
    currentProjectId.value = p.id
    return p.id
  }

  async function createProject(title: string) {
    const p = await api.createProject(title)
    projects.value = [p, ...projects.value]
    currentProjectId.value = p.id
    jobs.value = []
    assets.value = []
    await Promise.all([loadJobs(), loadAssets()])
    return p
  }

  function switchProject(id: string) {
    currentProjectId.value = id
    return Promise.all([loadJobs(), loadAssets()])
  }

  async function loadJobs() {
    loading.jobs = true
    try {
      jobs.value = await api.jobs({ project_id: currentProjectId.value || undefined, limit: 60 })
    } finally {
      loading.jobs = false
    }
  }

  async function loadAssets() {
    loading.assets = true
    try {
      assets.value = await api.assets({ project_id: currentProjectId.value || undefined })
    } finally {
      loading.assets = false
    }
  }

  async function bootstrap() {
    await Promise.all([loadHealth(), loadModels(), loadProjects()])
    await ensureProject('第一段创作')
    await Promise.all([loadJobs(), loadAssets()])
  }

  async function submit(payload: SubmitJobPayload) {
    const projectId = payload.project_id || (await ensureProject())
    const res = await api.submitJob({ ...payload, project_id: projectId })
    if(useAuthStore().visiting && currentProjectId.value===projectId)await loadAssets()
    if(currentProjectId.value===projectId)jobs.value = applyJobEvent(jobs.value, res.job)
    // 提交成功即已预扣积分，直接用后端返回的余额刷新顶栏
    if (typeof res.balance === 'number') useAuthStore().setBalance(res.balance)
    return res
  }

  async function cancel(id: string) {
    const res = await api.cancelJob(id)
    const job = jobs.value.find((j) => j.id === id)
    if (job && res.status) job.status = res.status as Job['status']
    return res
  }

  async function retry(id: string) {
    const job = await api.retryJob(id)
    if(useAuthStore().visiting)await loadAssets()
    jobs.value = applyJobEvent(jobs.value, job)
    return job
  }

  async function upload(file: File, tag = 'ref') {
    const asset = await api.uploadAsset(file, { project_id: currentProjectId.value || undefined, tag })
    assets.value = ensureAsset(assets.value, asset)
    return asset
  }

  async function removeAsset(id: string) {
    await api.deleteAsset(id)
    assets.value = assets.value.filter((a) => a.id !== id)
  }

  return {
    models, projects, currentProjectId, currentProject, jobs, assets, health,
    mode, selectedModelId, selectedModel, taskFilter, loading, groupedModels, filteredJobs, counts,
    activeSceneId, setScene, pendingEntry,
    preset, presetSeq, applyPreset, reset,
    providerStatus, applySSE, loadModels, loadHealth, loadProjects, ensureProject, createProject,
    switchProject, loadJobs, loadAssets, bootstrap, submit, cancel, retry, upload, removeAsset,
  }
})
