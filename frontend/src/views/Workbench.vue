<script setup lang="ts">
import {visiting} from '@/api/experience'
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  ArrowUpDown,
  ChevronUp,
  FileText,
  History,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  Maximize2,
  Megaphone,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Sparkles,
  Star,
  Video as VideoIcon,
  Wand2,
  X,
  Zap,
} from 'lucide-vue-next'
import TopBar from '@/components/TopBar.vue'
import ModelPicker from '@/components/ModelPicker.vue'
import DynamicParamForm from '@/components/DynamicParamForm.vue'
import PromptComposer from '@/components/PromptComposer.vue'
import ExampleLibrary from '@/components/ExampleLibrary.vue'
import CommandPalette from '@/components/CommandPalette.vue'
import Lightbox from '@/components/Lightbox.vue'
import JobCard from '@/components/JobCard.vue'
import AssetPanel from '@/components/AssetPanel.vue'
import StoryboardPanel from '@/components/StoryboardPanel.vue'

import { STATUS_META, useWorkbenchStore } from '@/stores/workbench'
import { useSseStore } from '@/stores/sse'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useMeStore } from '@/stores/me'
import { ApiError } from '@/api'
import { EXAMPLES, SCENARIOS, type ExampleItem, type Scenario, type ScenarioTemplate } from '@/data/scenarios'
import type { Asset, Job, LightboxItem, Shot, TaskType } from '@/types'

const store = useWorkbenchStore()
const sse = useSseStore()
const ui = useUiStore()
const auth = useAuthStore()
const me = useMeStore()

const params = reactive<Record<string, unknown>>({})
const refImages = ref<string[]>([])
const submitting = ref(false)
const composer = ref<InstanceType<typeof PromptComposer> | null>(null)
// 窄屏（<md / <xl）用抽屉替代常驻侧栏，避免左右栏被整体隐藏后无法操作
const drawer = ref<'left' | 'right' | null>(null)
/** 桌面端侧栏折叠（仅桌面端生效；窄屏走 drawer 抽屉） */
const leftCollapsed = ref(false)
const rightCollapsed = ref(false)
/** 全屏模式 */
const fullscreen = ref(false)
/** 生成历史抽屉 */
const historyOpen = ref(false)
const announceOpen = ref(true)


const suggestions = computed(() => {
  const type=store.taskFilter==='all'?store.selectedModel?.task_type:store.taskFilter
  const options=EXAMPLES.filter(e=>e.kind===type)
  return [...options.filter(e=>e.scenarioId===store.activeSceneId),...options.filter(e=>e.scenarioId!==store.activeSceneId)].slice(0,6)
})
/** 示例库（标签筛选 + 图片网格） */
const libraryOpen = ref(false)
const libraryScene = ref('')

/** 打开示例库；sceneId 为空串表示「看全部示例」 */
function openLibrary(sceneId = '') {
  libraryScene.value = sceneId
  libraryOpen.value = true
}

function onLibraryApply(item: ExampleItem) {
  const s = SCENARIOS.find((x) => x.id === item.scenarioId)
  if (!s) return
  libraryOpen.value = false
  void onApplyScenario({ scenario: s, template: item.template, kind: item.kind })
}

function toggleDrawer(which: 'left' | 'right') {
  drawer.value = drawer.value === which ? null : which
}

function toggleLeft() {
  leftCollapsed.value = !leftCollapsed.value
}

function toggleRight() {
  rightCollapsed.value = !rightCollapsed.value
}

function toggleFullscreen() {
  if (document.fullscreenElement) {
    void document.exitFullscreen()
  } else {
    void document.documentElement.requestFullscreen().catch(() => ui.info('无法进入全屏', '浏览器可能限制了全屏请求'))
  }
}

function onFullscreenChange() {
  fullscreen.value = !!document.fullscreenElement
}

function toggleHistory() {
  historyOpen.value = !historyOpen.value
}

function openHistoryItem(job: Job) {
  historyOpen.value = false
  if (job.status === 'succeeded' && job.result_url && job.task_type !== 'doc') {
    onJobPreview(job)
  } else if (job.status === 'succeeded' && job.task_type === 'doc') {
    ui.info('文档已生成', `${job.model_name ?? job.model_id} · 可在画布卡片中打开`)
  } else {
    ui.info('任务状态', `${STATUS_META[job.status]?.label ?? job.status} · ${job.model_name ?? job.model_id}`)
  }
}

const model = computed(() => store.selectedModel)

// 模型切换 → 参数重置为该模型 capabilities 默认值
watch(
  () => store.selectedModelId,
  () => {
    Object.keys(params).forEach((k) => delete params[k])
    const caps = model.value?.capabilities
    caps?.params?.forEach((p) => {
      if (p.default !== undefined) params[p.key] = p.default
    })
    if (model.value && model.value.capabilities.max_ref_images < refImages.value.length) {
      refImages.value = refImages.value.slice(0, model.value.capabilities.max_ref_images)
    }
  },
  { immediate: true },
)

// 项目切换 → 重建 SSE 通道，只订阅当前项目事件
watch(
  () => store.currentProjectId,
  () => sse.connect(() => store.currentProjectId, (evt, payload) => store.applySSE(evt, payload)),
)

onMounted(async () => {
  // 换账号后 store 里可能还留着上一个人的项目与任务，先清空再拉数据
  store.reset()
  me.load()
  try {
    await store.bootstrap()
    sse.connect(() => store.currentProjectId, (evt, payload) => store.applySSE(evt, payload))
    // 消费首页跳转意图：进入工作台后切到目标模式 / 场景 / 过滤器
    const pe = store.pendingEntry
    if (pe) {
      if (pe.mode) store.mode = pe.mode
      if (pe.sceneId) store.setScene(pe.sceneId)
      if (pe.taskFilter) store.taskFilter = pe.taskFilter
      if (pe.applyTemplate && pe.sceneId) {
        const s = SCENARIOS.find((x) => x.id === pe.sceneId)
        const t = s?.templates[0]
        if (s && t) await onApplyScenario({ scenario: s, template: t, kind: t.kind ?? s.kind })
      }
      if (pe.exampleId) {
        const ex = EXAMPLES.find((x) => x.id === pe.exampleId)
        const s = ex ? SCENARIOS.find((x) => x.id === ex.scenarioId) : undefined
        if (ex && s) await onApplyScenario({ scenario: s, template: { ...ex.template, prompt: pe.prompt ?? ex.template.prompt }, kind: ex.kind })
      }
      if(pe.rework){
        store.applyPreset(pe.rework)
        if (pe.exactModelId) {
          const match = store.models.find(m => m.id === pe.exactModelId && m.task_type === pe.rework?.kind)
          if (match) store.selectedModelId = match.id
          else ui.info('模型已变更，请重新确认所选模型')
        }
        await nextTick()
        composer.value?.setPrompt(pe.rework.prompt)
        composer.value?.setStyle(pe.rework.style||'')
        Object.assign(params,pe.rework.params||{})
        if (pe.referenceFile && (model.value?.capabilities.max_ref_images ?? 0)>0) {
          await onUpload([pe.referenceFile])
        }
      }
      store.pendingEntry = null
    }
  } catch (e) {
    ui.err('初始化失败', (e as Error).message)
  }
})

onBeforeUnmount(() => sse.close())

async function onSubmit(payload: { prompt: string; negative: string; style: string }) {
  if (!model.value) return
  submitting.value = true
  try {
    const res = await store.submit({
      model_id: model.value.id,
      prompt: payload.prompt,
      negative_prompt: payload.negative,
      style: payload.style,
      params: { ...params },
      ref_images: refImages.value,
      ratio: params.ratio ? String(params.ratio) : undefined,
    })
    store.taskFilter='all'
    jobQuery.value=''
    favOnly.value=false
    me.recordGeneration()
    if(auth.visiting){
      ui.ok('已完成本机演示','刷新页面前请下载需要保留的作品')
      await nextTick()
      canvasEl.value?.scrollTo({top:0})
      canvasEl.value?.scrollIntoView({block:'nearest',behavior:'smooth'})
    }else ui.ok('任务已提交', `${res.model.display_name} · 扣除 ${res.points_cost} 积分，余额 ${res.balance}`)
    if (!res.provider_ready) ui.info('该模型 Key 未配置', '可在项目根目录 .env 中填写后重启后端')
    composer.value?.clear()
    refImages.value = []
  } catch (e) {
    if (e instanceof ApiError && e.isInsufficientPoints) {
      ui.err('积分不足', `本次需要 ${e.cost ?? 0} 积分，当前余额 ${e.balance ?? 0}，请先充值`)
      ui.openPoints()
    } else {
      ui.err('提交失败', (e as Error).message)
    }
  } finally {
    submitting.value = false
  }
}

async function onGenerateShots(shots: Shot[]) {
  if (!shots.length) return
  submitting.value = true
  try {
    for (const shot of shots) {
      await store.submit({
        model_id: shot.model_id,
        prompt: shot.prompt,
        params: { ...params, ratio: shot.ratio },
        ref_images: refImages.value,
        ratio: shot.ratio,
      })
      me.recordGeneration()
    }
    ui.ok('分镜任务已全部提交', `共 ${shots.length} 个镜头`)
  } catch (e) {
    ui.err('分镜提交失败', (e as Error).message)
  } finally {
    submitting.value = false
  }
}

async function onUpload(files: File[]) {
  for (const f of files) {
    try {
      const asset = await store.upload(f, 'ref')
      const max = model.value?.capabilities.max_ref_images ?? 0
      if (refImages.value.length < Math.max(max, 1)) refImages.value.push(asset.url)
      ui.ok('素材已上传', f.name)
    } catch (e) {
      ui.err('上传失败', (e as Error).message)
    }
  }
}

async function onCancel(id: string) {
  try {
    const res = await store.cancel(id)
    ui.info('已请求取消', res.message)
  } catch (e) {
    ui.err('取消失败', (e as Error).message)
  }
}

async function onRetry(id: string) {
  try {
    await store.retry(id)
    ui.ok('已重新提交', '会创建全新的任务 ID，并再次扣除积分')
  } catch (e) {
    if (e instanceof ApiError && e.isInsufficientPoints) {
      ui.err('积分不足', `重试需要 ${e.cost ?? 0} 积分，当前余额 ${e.balance ?? 0}`)
      ui.openPoints()
    } else {
      ui.err('重试失败', (e as Error).message)
    }
  }
}

function onUseRef(url: string) {
  const max = model.value?.capabilities.max_ref_images ?? 0
  if (!max) {ui.info('当前模型不支持参考图，请先切换到支持图片输入的模型');return}
  if (refImages.value.length >= max) {
    ui.info('参考图已满', `当前模型最多 ${max} 张`)
    return
  }
  if (!refImages.value.includes(url)) {
    refImages.value.push(url)
    ui.ok('已加入参考图')
  }
}

async function onDeleteAsset(id: string) {
  try {
    await store.removeAsset(id)
    ui.ok('素材已删除')
  } catch (e) {
    ui.err('删除失败', (e as Error).message)
  }
}

const filters: { key: 'all' | 'image' | 'video' | 'doc'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'image', label: '图像' },
  { key: 'video', label: '视频' },
  { key: 'doc', label: '文档' },
]

/* ---------- 画布：关键词搜索 / 排序 / 滚动 ---------- */
const FAV_JOBS_KEY = ((visiting.value?'guest-':'')+'ai-studio-fav-jobs')

function loadFavJobs(): Set<string> {
  try {
    const raw = localStorage.getItem(FAV_JOBS_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

const favJobs = ref<Set<string>>(loadFavJobs())
const favOnly = ref(false)

function toggleFav(id: string) {
  const next = new Set(favJobs.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  favJobs.value = next
  try {
    localStorage.setItem(FAV_JOBS_KEY, JSON.stringify([...next]))
  } catch {
    /* ignore */
  }
  ui.info(next.has(id) ? '已收藏' : '已取消收藏')
}

const jobQuery = ref('')
const sortAsc = ref(false)
const showTop = ref(false)
const canvasEl = ref<HTMLElement | null>(null)

const visibleJobs = computed(() => {
  const kw = jobQuery.value.trim().toLowerCase()
  let list = store.filteredJobs
  if (kw) {
    list = list.filter((j) =>
      `${j.prompt} ${j.model_name ?? ''} ${j.model_id} ${j.status} ${j.task_type}`.toLowerCase().includes(kw),
    )
  }
  if (favOnly.value) list = list.filter((j) => favJobs.value.has(j.id))
  return [...list].sort((a, b) => {
    const ta = new Date(a.created_at).getTime()
    const tb = new Date(b.created_at).getTime()
    return sortAsc.value ? ta - tb : tb - ta
  })
})

const historyJobs = computed(() =>
  [...store.jobs].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
)

function formatTime(iso: string) {
  const d = new Date(iso)
  const diff = Date.now() - d.getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`
  return d.toLocaleDateString('zh-CN')
}

function onCanvasScroll(e: Event) {
  showTop.value = (e.target as HTMLElement).scrollTop > 320
}

function scrollCanvasTop() {
  canvasEl.value?.scrollTo({ top: 0, behavior: 'smooth' })
}

/* ---------- 任务状态变化 → 实时提醒（不用盯着画布） ---------- */
const prevStatus = new Map<string, string>()

function shortText(s: string | undefined, max = 44) {
  const t = (s ?? '').replace(/\s+/g, ' ').trim()
  return t.length > max ? `${t.slice(0, max)}…` : t
}

watch(
  () => store.jobs.map((j) => `${j.id}:${j.status}`).join('|'),
  () => {
    for (const j of store.jobs) {
      const prev = prevStatus.get(j.id)
      if (prev && prev !== j.status) {
        const wasActive = prev === 'queued' || prev === 'running' || prev === 'canceling'
        if (wasActive && j.status === 'succeeded') {
          const label = j.task_type === 'doc' ? '文档已生成' : j.task_type === 'video' ? '视频已生成' : '图片已生成'
          ui.ok(label, `${j.model_name ?? j.model_id} · ${shortText(j.prompt)}`)
        } else if (wasActive && j.status === 'failed') {
          ui.err('生成失败', shortText(j.error_msg || j.prompt, 70))
        } else if (prev === 'canceling' && j.status === 'canceled') {
          ui.info('已取消生成', shortText(j.prompt))
        }
      }
    }
    prevStatus.clear()
    for (const j of store.jobs) prevStatus.set(j.id, j.status)
  },
)

/* ---------- 大图灯箱：任务结果 / 资产库共用 ---------- */
const lightboxOpen = ref(false)
const lightboxIndex = ref(0)
const lightboxItems = ref<LightboxItem[]>([])

function mediaTypeOf(url: string): 'image' | 'video' {
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url) ? 'video' : 'image'
}

function onJobPreview(job: Job) {
  const items: LightboxItem[] = store.jobs
    .filter((j) => j.status === 'succeeded' && j.result_url && j.task_type !== 'doc')
    .map((j) => ({
      id: j.id,
      url: j.result_url as string,
      type: j.task_type === 'video' ? ('video' as const) : ('image' as const),
      title: `${j.model_name ?? j.model_id} · ${j.task_type === 'video' ? '视频' : '图像'}`,
      prompt: j.prompt,
      poster: j.thumb_url,
    }))
  const idx = items.findIndex((x) => x.id === job.id)
  if (idx < 0) return
  lightboxItems.value = items
  lightboxIndex.value = idx
  lightboxOpen.value = true
}

function onAssetPreview(asset: Asset) {
  const items: LightboxItem[] = store.assets
    .filter((a) => !(a.asset_type === 'doc' || /\.(md|txt|docx?)$/i.test(a.url)))
    .map((a) => ({
      id: a.id,
      url: a.url,
      type: a.asset_type === 'video' ? ('video' as const) : mediaTypeOf(a.url),
      title: a.tag === 'ref' ? '参考素材' : '生成结果',
      poster: a.thumb_url,
    }))
  const idx = items.findIndex((x) => x.id === asset.id)
  if (idx < 0) return
  lightboxItems.value = items
  lightboxIndex.value = idx
  lightboxOpen.value = true
}

/* ---------- 命令面板（Ctrl+K） ---------- */
function onSelectScene(id: string) {
  store.setScene(id)
  me.recordScene(id)
}

function onPaletteScene(id: string) {
  onSelectScene(id)
  const s = SCENARIOS.find((x) => x.id === id)
  if (s) ui.info(`已切到「${s.name}」场景`, s.tagline)
}

function onPaletteModel(id: string) {
  const m = store.models.find((x) => x.id === id)
  if (!m) return
  store.selectedModelId = id
  ui.ok(
    `已切换模型：${m.display_name}`,
    m.provider_ready ? `每次 ${m.points_cost} 积分` : '该厂商 Key 未配置，提交会失败；可先选本地模拟引擎',
  )
}

function onPaletteRandom() {
  const e = EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)]
  const s = SCENARIOS.find((x) => x.id === e.scenarioId)
  if (!s) return
  me.recordInspire()
  void onApplyScenario({ scenario: s, template: e.template, kind: e.kind })
}

async function refreshAll() {
  try {
    await Promise.all([
      store.loadHealth(),
      store.loadModels(),
      store.loadJobs(),
      store.loadAssets(),
      auth.refreshUser(),
    ])
    ui.ok('已同步最新状态')
  } catch (e) {
    ui.err('同步失败', (e as Error).message)
  }
}

async function newProject() {
  const title = window.prompt('新项目名称', `创作 ${store.projects.length + 1}`)
  if (!title) return
  try {
    await store.createProject(title)
    ui.ok('已创建项目', title)
  } catch (e) {
    ui.err('创建失败', (e as Error).message)
  }
}

/* ---------- 全局快捷键 ---------- */
function isTypingTarget(el: EventTarget | null) {
  const t = el as HTMLElement | null
  if (!t || !t.tagName) return false
  return t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable
}

function onGlobalKey(e: KeyboardEvent) {
  if(document.querySelector('dialog[open]'))return
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    ui.togglePalette()
    return
  }
  if (
    e.key === '/' &&
    !isTypingTarget(e.target) &&
    !lightboxOpen.value &&
    !libraryOpen.value &&
    !ui.paletteOpen
  ) {
    e.preventDefault()
    composer.value?.focus()
  }
}

onMounted(() => {
  window.addEventListener('keydown', onGlobalKey)
  document.addEventListener('fullscreenchange', onFullscreenChange)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGlobalKey)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
})

/* ---------- 场景模板套用 ---------- */
async function onApplyScenario(p: { scenario: Scenario; template: ScenarioTemplate; kind: TaskType }) {
  if(store.taskFilter!=='all') store.taskFilter=p.kind
  store.setScene(p.scenario.id)
  me.recordScene(p.scenario.id)
  store.applyPreset({
    title: `${p.scenario.name} · ${p.template.title}`,
    kind: p.kind,
    prompt: p.template.prompt,
    ratio: p.template.ratio,
    style: p.template.style,
    params: p.template.params,
    modelIds: p.template.modelIds ?? p.scenario.models,
  })
  // 等模型切换触发的参数重置跑完，再覆盖模板参数
  await nextTick()
  const preset = store.preset
  if (!preset) return
  composer.value?.setPrompt(preset.prompt)
  composer.value?.setStyle(preset.style ?? '')
  if (preset.ratio) params.ratio = preset.ratio
  if (preset.params) Object.assign(params, preset.params)
  refImages.value = []
  ui.ok('模板已套用', preset.title)
}


function onHeroOpenTemplates(id: string) {
  store.setScene(id)
  openLibrary(id)
}
</script>

<template>
  <div class="h-[100dvh] w-screen flex flex-col overflow-hidden bg-ink-950 aurora">
    <TopBar />

    <div class="flex-1 min-h-0 flex relative">
      <!-- 窄屏遮罩 -->
      <div
        v-if="drawer"
        class="xl:hidden absolute inset-0 z-30 bg-black/60 backdrop-blur-sm"
        @click="drawer = null"
      />

      <!-- 左栏 -->
      <aside
        class="flex-col border-r border-line/80 bg-ink-900/95 backdrop-blur-xl shrink-0
          w-[318px] max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:w-[86%] max-md:shadow-2xl"
        :class="drawer === 'left' ? 'drawer-open' : leftCollapsed ? 'hidden' : 'hidden md:flex'"
      >
        <div class="md:hidden flex items-center justify-between px-3 h-10 border-b border-line/70 shrink-0">
          <span class="section-title">模型与参数</span>
          <button class="btn-icon" @click="drawer = null"><X class="w-4 h-4" /></button>
        </div>
        <div class="p-3 border-b border-line/70 flex items-center gap-2">
          <div class="flex-1 flex rounded-xl bg-ink-850 p-1 border border-line/70">
            <button
              class="flex-1 h-8 rounded-lg text-[12px] transition-all flex items-center justify-center gap-1.5"
              :class="store.mode === 'free' ? 'bg-brand/20 text-brand-soft shadow-[0_0_0_1px_rgba(124,92,255,.3)]' : 'text-muted hover:text-txt'"
              @click="store.mode = 'free'"
            >
              <Wand2 class="w-3.5 h-3.5" />自由创作
            </button>
            <button
              class="flex-1 h-8 rounded-lg text-[12px] transition-all flex items-center justify-center gap-1.5"
              :class="store.mode === 'agent' ? 'bg-aqua/15 text-aqua shadow-[0_0_0_1px_rgba(34,211,238,.3)]' : 'text-muted hover:text-txt'"
              @click="store.mode = 'agent'"
            >
              <Layers class="w-3.5 h-3.5" />Agent 分镜
            </button>
          </div>
          <button class="hidden md:grid btn-icon w-8 h-8 shrink-0" title="收起模型面板" @click="toggleLeft">
            <PanelLeftClose class="w-4 h-4" />
          </button>
        </div>

        <div class="p-3 border-b border-line/70">
          <ModelPicker />
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto p-3">
          <DynamicParamForm :model="model" :model-value="params" @update:model-value="Object.assign(params, $event)" />
        </div>

        <div class="p-3 border-t border-line/70">
          <div
            v-if="model && !model.provider_ready"
            class="rounded-xl border border-warn/30 bg-warn/10 px-2.5 py-2 text-[11px] text-warn leading-relaxed"
          >
            该模型暂未接入，请切换至本地模拟模型体验生成。
          </div>
          <div v-else class="flex items-center gap-1.5 text-[11px] text-faint">
            <Zap class="w-3 h-3 text-ok" />
            {{ model?.provider === 'mock' ? '演示引擎' : '适配器已就绪' }}
          </div>
        </div>
      </aside>

      <!-- 中栏 -->
      <main class="studio-center flex-1 min-w-0 flex flex-col relative">
        <!-- 站点公告（后台「系统配置」里填写） -->
        <div
          v-if="ui.announcement && announceOpen"
          class="mx-3 mt-3 shrink-0 flex items-start gap-2 rounded-xl border border-aqua/25 bg-aqua/10 px-3 py-2 shine overflow-hidden"
        >
          <Megaphone class="w-3.5 h-3.5 mt-0.5 shrink-0 text-aqua" />
          <p class="text-[11.5px] text-muted leading-relaxed min-w-0">{{ ui.announcement }}</p>
          <button class="ml-auto btn-icon w-6 h-6 shrink-0" title="关闭公告" @click="announceOpen = false">
            <X class="w-3 h-3" />
          </button>
        </div>

        <div class="flex gap-2 px-3 pt-2 xl:hidden text-xs">
          <button class="md:hidden btn-ghost h-8 text-xs" @click="toggleDrawer('left')"><Wand2 :size="14"/>{{model?.display_name || '选择模型'}}</button>
          <button class="ml-auto btn-ghost h-8 text-xs" @click="toggleDrawer('right')"><ImageIcon :size="14"/>素材库</button>
        </div>
        <div v-if="store.mode==='free'" class="scene-strip">
          <button class="all-scenes" @click="openLibrary('')"><LayoutGrid :size="17"/>模板库</button>
          <button v-for="scene in SCENARIOS" :key="scene.id" :aria-pressed="store.activeSceneId===scene.id" @click="onHeroOpenTemplates(scene.id)">
            <img :src="'/heroes/'+scene.id+'.jpg'" alt=""><span>{{scene.name}}</span>
          </button>
        </div>
        <div v-if="auth.visiting && store.mode==='free'" class="text-xs px-4 pb-2 text-brand-soft">{{ model?.task_type==='image'?'图像体验 · 上传参考图或按关键词匹配示例底图，按比例裁切。':model?.task_type==='video'?'动效体验 · 文字决定粒子配色，在浏览器中逐帧生成无声动画。':'写作体验 · 将主题分段整理为 Markdown 提纲。' }} 仅本次浏览有效。</div>
        <PromptComposer
          v-if="store.mode === 'free'"
          ref="composer"
          :model="model"
          :params="params"
          :ref-images="refImages"
          :submitting="submitting"
          @submit="onSubmit"
          @update:ref-images="refImages = $event"
          @update:param="(k, v) => (params[k] = v)"
          @upload="onUpload"
        />
        <StoryboardPanel
          v-else
          :model="model"
          :project-id="store.currentProjectId"
          @generate="onGenerateShots"
        />

        <!-- 画布工具条 -->
        <div class="result-tools flex shrink-0 overflow-x-auto whitespace-nowrap items-center gap-2 px-3 h-12 border-b border-line/60 bg-ink-900/30">
          <div class="flex items-center gap-1">
            <button
              v-for="f in filters"
              :key="f.key"
              class="px-2.5 h-6 rounded-md text-[11px] transition-colors flex items-center gap-1"
              :class="store.taskFilter === f.key ? 'bg-ink-700 text-txt' : 'text-faint hover:text-muted'"
              @click="store.taskFilter = f.key"
            >
              <component
                :is="f.key === 'video' ? VideoIcon : f.key === 'image' ? ImageIcon : f.key === 'doc' ? FileText : Sparkles"
                class="w-3 h-3"
              />
              {{ f.label }}
            </button>
          </div>

          <div class="ml-auto flex items-center gap-1.5 text-[11px] text-faint">
            <label
              class="hidden sm:flex items-center gap-1.5 h-7 px-2 rounded-lg border border-line/80 bg-ink-850/70 w-[172px] focus-within:border-brand/50 transition-colors"
            >
              <Search class="w-3.5 h-3.5 text-faint shrink-0" />
              <input
                v-model="jobQuery"
                placeholder="搜提示词 / 模型"
                class="w-full bg-transparent outline-none text-[11.5px] text-txt placeholder:text-faint"
              />
              <button v-if="jobQuery" class="text-faint hover:text-txt" title="清空" @click="jobQuery = ''">
                <X class="w-3 h-3" />
              </button>
            </label>
            <button
              class="h-7 px-2 rounded-lg border border-line/80 bg-ink-850/70 hover:border-line2 hover:text-txt flex items-center gap-1 transition-colors"
              :title="sortAsc ? '当前：最早优先，点击切到最新' : '当前：最新优先，点击切到最早'"
              @click="sortAsc = !sortAsc"
            >
              <ArrowUpDown class="w-3 h-3" />{{ sortAsc ? '最早' : '最新' }}
            </button>
            <button
              class="h-7 px-2 rounded-lg border bg-ink-850/70 flex items-center gap-1 transition-colors"
              :class="
                favOnly
                  ? 'border-warn/60 text-warn'
                  : 'border-line/80 text-muted hover:border-line2 hover:text-txt'
              "
              :title="favOnly ? '只看收藏，点击查看全部' : '只看收藏的作品'"
              @click="favOnly = !favOnly"
            >
              <Star class="w-3 h-3" :class="favOnly ? 'fill-warn' : ''" />收藏
              <span v-if="favJobs.size" class="text-[10px] tabular-nums">{{ favJobs.size }}</span>
            </button>
            <button
              v-if="leftCollapsed"
              class="hidden md:flex h-7 px-2 rounded-lg border border-line bg-ink-800/70 text-muted hover:text-txt items-center gap-1 transition-colors"
              title="展开模型面板"
              @click="toggleLeft"
            >
              <PanelLeftOpen class="w-3 h-3" />模型
            </button>
            <button
              v-if="rightCollapsed"
              class="hidden xl:flex h-7 px-2 rounded-lg border border-line bg-ink-800/70 text-muted hover:text-txt items-center gap-1 transition-colors"
              title="展开资产面板"
              @click="toggleRight"
            >
              <PanelRightOpen class="w-3 h-3" />资产
            </button>
            <button
              class="h-7 px-2 rounded-lg border bg-ink-800/70 text-muted hover:text-aqua hover:border-aqua/40 flex items-center gap-1 transition-colors"
              :class="historyOpen ? 'border-aqua/60 text-aqua' : 'border-line'"
              title="生成历史"
              @click="toggleHistory"
            >
              <History class="w-3 h-3" />历史
            </button>
            <button
              class="h-7 px-2 rounded-lg border border-line bg-ink-800/70 text-muted hover:text-txt flex items-center gap-1 transition-colors"
              :title="fullscreen ? '退出全屏' : '全屏模式'"
              @click="toggleFullscreen"
            >
              <component :is="fullscreen ? Minimize2 : Maximize2" class="w-3 h-3" />
            </button>
            <button
              class="md:hidden h-7 px-2 rounded-lg border border-line bg-ink-800/70 text-muted flex items-center gap-1"
              @click="toggleDrawer('left')"
            >
              <Wand2 class="w-3 h-3" />模型
            </button>
            <button
              class="xl:hidden h-7 px-2 rounded-lg border border-line bg-ink-800/70 text-muted flex items-center gap-1"
              @click="toggleDrawer('right')"
            >
              <ImageIcon class="w-3 h-3" />资产
            </button>
            <span v-if="store.counts.running" class="flex items-center gap-1 text-aqua">
              <Loader2 class="w-3 h-3 animate-spin" />{{ store.counts.running }} 生成中
            </span>
            <span v-if="store.counts.queued" class="text-muted">{{ store.counts.queued }} 排队</span>
            <span class="text-faint tabular-nums">
              共 {{ visibleJobs.length }} 条<template v-if="jobQuery"> / {{ store.filteredJobs.length }}</template>
            </span>
          </div>
        </div>

        <!-- 任务画布 -->
        <div ref="canvasEl" class="flex-1 min-h-0 overflow-y-auto px-4 py-4" @scroll.passive="onCanvasScroll">
          <div v-if="store.loading.jobs && !store.jobs.length" class="columns-1 lg:columns-2 2xl:columns-3 gap-4">
            <div v-for="i in 6" :key="i" class="mb-4 rounded-2xl h-64 skeleton" />
          </div>

          <div v-else-if="visibleJobs.length" class="columns-1 lg:columns-2 2xl:columns-3 gap-4">
            <div v-for="job in visibleJobs" :key="job.id" class="mb-4 break-inside-avoid">
              <JobCard
                :job="job"
                :fav="favJobs.has(job.id)"
                @cancel="onCancel"
                @retry="onRetry"
                @use-ref="onUseRef"
                @preview="onJobPreview"
                @toggle-fav="toggleFav"
              />
            </div>
          </div>

          <div
            v-else-if="jobQuery && store.jobs.length"
            class="h-full min-h-[280px] flex flex-col items-center justify-center gap-2.5 text-center"
          >
            <div class="w-12 h-12 rounded-2xl bg-ink-800 border border-line grid place-items-center">
              <Search class="w-5 h-5 text-faint" />
            </div>
            <p class="text-[13px] text-muted">没有匹配「{{ jobQuery }}」的任务</p>
            <button class="btn-ghost h-7 px-3 text-[11.5px]" @click="jobQuery = ''">清空搜索</button>
          </div>


          <section v-else class="suggestions">
            <div class="flex items-center justify-between mb-4">
              <h2 class="font-semibold">从一个模板开始</h2>
              <button class="text-xs text-brand-soft" @click="openLibrary('')">浏览全部 {{EXAMPLES.length}} 个模板 →</button>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <button v-for="item in suggestions" :key="item.id" @click="onLibraryApply(item)">
                <img :src="item.thumb || '/heroes/'+item.scenarioId+'.jpg'" alt="">
                <span>{{item.template.title}}</span>
              </button>
            </div>
          </section>
        </div>

        <!-- 回到顶部 -->
        <button
          v-if="showTop"
          class="absolute right-5 bottom-5 z-20 w-9 h-9 rounded-full border border-line2 bg-ink-800 text-muted hover:text-txt hover:border-brand/60 shadow-lift grid place-items-center animate-pop"
          title="回到顶部"
          @click="scrollCanvasTop"
        >
          <ChevronUp class="w-4 h-4" />
        </button>
      </main>

      <!-- 右栏 -->
      <aside
        class="flex-col border-l border-line/80 bg-ink-900/95 backdrop-blur-xl shrink-0
          w-[292px] max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:z-40 max-xl:w-[86%] max-xl:shadow-2xl"
        :class="drawer === 'right' ? 'drawer-open' : rightCollapsed ? 'hidden' : 'hidden xl:flex'"
      >
        <div class="xl:hidden flex items-center justify-between px-3 h-10 border-b border-line/70 shrink-0">
          <span class="section-title">项目素材 · {{store.assets.length}}</span>
          <button class="btn-icon" @click="drawer = null"><X class="w-4 h-4" /></button>
        </div>
        <div class="hidden xl:flex items-center justify-between px-3 h-10 border-b border-line/70 shrink-0">
          <span class="section-title">项目素材 · {{store.assets.length}}</span>
          <button class="btn-icon" title="收起资产面板" @click="toggleRight">
            <PanelRightClose class="w-4 h-4" />
          </button>
        </div>
        <AssetPanel
          :assets="store.assets"
          :loading="store.loading.assets"
          @upload="onUpload"
          @delete="onDeleteAsset"
          @use-ref="onUseRef"
          @preview="onAssetPreview"
        />
      </aside>
    </div>

    <!-- 示例库：标签筛选 + 预览图网格 -->
    <ExampleLibrary
      v-if="store.mode === 'free'"
      v-model:open="libraryOpen"
      :scene="libraryScene"
      @apply="onLibraryApply"
    />

    <!-- 命令面板：Ctrl + K -->
    <CommandPalette
      @scene="onPaletteScene"
      @model="onPaletteModel"
      @library="openLibrary"
      @random="onPaletteRandom"
      @focus-prompt="composer?.focus()"
      @refresh="refreshAll"
      @new-project="newProject"
    />

    <!-- 大图灯箱 -->
    <Lightbox
      v-model:open="lightboxOpen"
      v-model:index="lightboxIndex"
      :items="lightboxItems"
      @use-ref="onUseRef"
    />

    <!-- 生成历史抽屉 -->
    <Teleport to="body">
      <div v-if="historyOpen" class="fixed inset-0 z-[90]">
        <div class="absolute inset-0 bg-black/60 backdrop-blur-sm" @click="historyOpen = false" />
        <aside
          class="absolute inset-y-0 right-0 w-[360px] max-w-[92vw] bg-ink-900 border-l border-line2 shadow-2xl flex flex-col animate-pop"
        >
          <div class="flex items-center justify-between px-4 h-14 border-b border-line/70 shrink-0">
            <div class="flex items-center gap-2">
              <History class="w-4 h-4 text-aqua" />
              <span class="text-[14px] font-semibold">生成历史</span>
              <span class="text-[11px] text-faint tabular-nums">{{ store.jobs.length }} 条</span>
            </div>
            <button class="btn-icon" title="关闭" @click="historyOpen = false"><X class="w-4 h-4" /></button>
          </div>

          <div v-if="store.jobs.length" class="flex-1 overflow-y-auto p-2.5 flex flex-col gap-2">
            <button
              v-for="job in historyJobs"
              :key="job.id"
              class="text-left rounded-xl border border-line/70 bg-ink-850/60 p-3 hover:border-brand/40 transition-colors"
              @click="openHistoryItem(job)"
            >
              <div class="flex items-center gap-2">
                <span class="relative flex w-1.5 h-1.5 shrink-0">
                  <span
                    v-if="job.status === 'queued' || job.status === 'running'"
                    class="absolute inline-flex w-full h-full rounded-full opacity-75 animate-ping"
                    :class="(STATUS_META[job.status] ?? STATUS_META.queued).dot"
                  />
                  <span class="relative inline-flex w-1.5 h-1.5 rounded-full" :class="(STATUS_META[job.status] ?? STATUS_META.queued).dot" />
                </span>
                <span class="text-[11.5px] font-medium" :class="(STATUS_META[job.status] ?? STATUS_META.queued).tone">
                  {{ (STATUS_META[job.status] ?? STATUS_META.queued).label }}
                </span>
                <component
                  :is="job.task_type === 'video' ? VideoIcon : job.task_type === 'doc' ? FileText : ImageIcon"
                  class="w-3 h-3 text-faint"
                />
                <span class="text-[11px] text-faint truncate flex-1">{{ job.model_name || job.model_id }}</span>
              </div>
              <p class="mt-1.5 text-[11.5px] text-muted leading-relaxed line-clamp-2">{{ job.prompt }}</p>
              <div class="mt-1.5 flex items-center gap-2 text-[10px] text-faint tabular-nums">
                <span>{{ formatTime(job.created_at) }}</span>
                <span v-if="job.error_msg" class="text-bad truncate flex-1">{{ job.error_msg }}</span>
              </div>
            </button>
          </div>
          <div v-else class="flex-1 grid place-items-center text-center p-6">
            <div>
              <History class="w-8 h-8 text-faint mx-auto mb-2" />
              <p class="text-[13px] text-muted">还没有生成记录</p>
            </div>
          </div>
        </aside>
      </div>
    </Teleport>

    <!-- 成就墙：我的创作 -->

  </div>
</template>
<style scoped>
.studio-center{background:linear-gradient(180deg,#141420,#0c0c14 58%);overflow-y:auto}
.scene-strip{display:grid;grid-template-columns:repeat(9,minmax(64px,1fr));padding:16px;gap:7px;overflow-x:auto;flex:none}
.scene-strip button,.suggestions .grid button{border-radius:12px;overflow:hidden;position:relative;isolation:isolate;border:1px solid #ffffff18;height:72px;font-size:12px;color:white}
.scene-strip button:hover,.scene-strip button[aria-pressed=true],.suggestions .grid button:hover{border-color:#bc9dff}
.scene-strip img,.suggestions img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:71%;z-index:-1;transition:.3s}
.scene-strip button:hover img,.suggestions button:hover img{transform:scale(1.1)}
.scene-strip span,.suggestions span{position:absolute;bottom:0;left:0;right:0;padding:25px 0 7px;background:linear-gradient(transparent,#050510ed)}
.all-scenes{display:grid;place-content:center;justify-items:center;gap:6px;background:#29223f}
.suggestions{max-width:950px;margin:auto;padding:6px 0 20px}
.suggestions .grid button{height:auto;aspect-ratio:1.65}
.suggestions span{text-align:left;padding:36px 12px 10px;font-size:13px}
@media(max-width:768px),(max-height:730px){.scene-strip{padding:10px}.scene-strip button{height:52px}.studio-center>div.overflow-y-auto{min-height:260px}}
</style>
