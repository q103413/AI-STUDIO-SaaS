<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
  Sparkles,
  Video as VideoIcon,
  Wand2,
  X,
  Zap,
} from 'lucide-vue-next'
import TopBar from '@/components/TopBar.vue'
import ModelPicker from '@/components/ModelPicker.vue'
import DynamicParamForm from '@/components/DynamicParamForm.vue'
import PromptComposer from '@/components/PromptComposer.vue'
import ScenarioGallery from '@/components/ScenarioGallery.vue'
import ScenarioHero from '@/components/ScenarioHero.vue'
import ExampleLibrary from '@/components/ExampleLibrary.vue'
import JobCard from '@/components/JobCard.vue'
import AssetPanel from '@/components/AssetPanel.vue'
import StoryboardPanel from '@/components/StoryboardPanel.vue'
import { useWorkbenchStore } from '@/stores/workbench'
import { useSseStore } from '@/stores/sse'
import { useUiStore } from '@/stores/ui'
import { ApiError } from '@/api'
import { SCENARIOS, type ExampleItem, type Scenario, type ScenarioTemplate } from '@/data/scenarios'
import type { Shot, TaskType } from '@/types'

const store = useWorkbenchStore()
const sse = useSseStore()
const ui = useUiStore()

const params = reactive<Record<string, unknown>>({})
const refImages = ref<string[]>([])
const submitting = ref(false)
const composer = ref<InstanceType<typeof PromptComposer> | null>(null)
// 窄屏（<md / <xl）用抽屉替代常驻侧栏，避免左右栏被整体隐藏后无法操作
const drawer = ref<'left' | 'right' | null>(null)
const announceOpen = ref(true)
/** 当前场景（顶部大图与场景库共用一个，保证两边同步） */
const activeSceneId = ref(SCENARIOS[0].id)
/** 鼠标划过场景库时先在大图上预览，移开就回到已选场景 */
const previewSceneId = ref('')
const heroSceneId = computed(() => previewSceneId.value || activeSceneId.value)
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
  try {
    await store.bootstrap()
    sse.connect(() => store.currentProjectId, (evt, payload) => store.applySSE(evt, payload))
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
    ui.ok('任务已提交', `${res.model.display_name} · 扣除 ${res.points_cost} 积分，余额 ${res.balance}`)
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
  if (refImages.value.length >= Math.max(max, 1)) {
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

/* ---------- 场景模板套用 ---------- */
async function onApplyScenario(p: { scenario: Scenario; template: ScenarioTemplate; kind: TaskType }) {
  activeSceneId.value = p.scenario.id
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

/* ---------- 顶部大图的三个动作 ---------- */
function onHeroApply(id: string) {
  const s = SCENARIOS.find((x) => x.id === id)
  const t = s?.templates[0]
  if (!s || !t) return
  void onApplyScenario({ scenario: s, template: t, kind: t.kind ?? s.kind })
}

function onHeroOpenTemplates(id: string) {
  activeSceneId.value = id
  openLibrary(id)
}
</script>

<template>
  <div class="h-screen w-screen flex flex-col overflow-hidden bg-ink-950 aurora">
    <TopBar />

    <div class="flex-1 min-h-0 flex relative">
      <!-- 窄屏遮罩 -->
      <div
        v-if="drawer"
        class="md:hidden absolute inset-0 z-30 bg-black/60 backdrop-blur-sm"
        @click="drawer = null"
      />

      <!-- 左栏 -->
      <aside
        class="flex-col border-r border-line/80 bg-ink-900/95 backdrop-blur-xl shrink-0
          w-[318px] max-md:absolute max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:w-[86%] max-md:shadow-2xl"
        :class="drawer === 'left' ? 'drawer-open' : 'hidden md:flex'"
      >
        <div class="md:hidden flex items-center justify-between px-3 h-10 border-b border-line/70 shrink-0">
          <span class="section-title">模型与参数</span>
          <button class="btn-icon" @click="drawer = null"><X class="w-4 h-4" /></button>
        </div>
        <div class="p-3 border-b border-line/70">
          <div class="flex rounded-xl bg-ink-850 p-1 border border-line/70">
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
            该模型所属厂商 Key 未配置，提交会失败。请在 <span class="font-mono">C:\aistudio\.env</span> 填写后重启后端。
          </div>
          <div v-else class="flex items-center gap-1.5 text-[11px] text-faint">
            <Zap class="w-3 h-3 text-ok" />
            {{ model?.provider === 'mock' ? '本地模拟引擎，不消耗额度' : '适配器已就绪' }}
          </div>
        </div>
      </aside>

      <!-- 中栏 -->
      <main class="flex-1 min-w-0 flex flex-col">
        <!-- 站点公告（后台「系统配置」里填写） -->
        <div
          v-if="ui.announcement && announceOpen"
          class="mx-3 mt-3 shrink-0 flex items-start gap-2 rounded-xl border border-aqua/25 bg-aqua/10 px-3 py-2"
        >
          <Megaphone class="w-3.5 h-3.5 mt-0.5 shrink-0 text-aqua" />
          <p class="text-[11.5px] text-muted leading-relaxed min-w-0">{{ ui.announcement }}</p>
          <button class="ml-auto btn-icon w-6 h-6 shrink-0" title="关闭公告" @click="announceOpen = false">
            <X class="w-3 h-3" />
          </button>
        </div>
        <ScenarioHero
          v-if="store.mode === 'free'"
          :scene-id="heroSceneId"
          @select="activeSceneId = $event"
          @apply="onHeroApply"
          @open-templates="onHeroOpenTemplates"
        />
        <ScenarioGallery
          v-if="store.mode === 'free'"
          :active-id="activeSceneId"
          @activate="activeSceneId = $event"
          @preview="previewSceneId = $event"
          @open="openLibrary"
        />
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
        <div class="flex items-center gap-2 px-5 h-11 border-b border-line/60 bg-ink-900/30">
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

          <div class="ml-auto flex items-center gap-2 text-[11px] text-faint">
            <button
              class="md:hidden h-6 px-2 rounded-md border border-line bg-ink-800/70 text-muted flex items-center gap-1"
              @click="toggleDrawer('left')"
            >
              <Wand2 class="w-3 h-3" />模型
            </button>
            <button
              class="xl:hidden h-6 px-2 rounded-md border border-line bg-ink-800/70 text-muted flex items-center gap-1"
              @click="toggleDrawer('right')"
            >
              <ImageIcon class="w-3 h-3" />资产
            </button>
            <span v-if="store.counts.running" class="flex items-center gap-1 text-aqua">
              <Loader2 class="w-3 h-3 animate-spin" />{{ store.counts.running }} 生成中
            </span>
            <span v-if="store.counts.queued" class="text-muted">{{ store.counts.queued }} 排队</span>
            <span class="text-faint">共 {{ store.filteredJobs.length }} 条</span>
          </div>
        </div>

        <!-- 任务画布 -->
        <div class="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          <div v-if="store.loading.jobs && !store.jobs.length" class="columns-1 lg:columns-2 2xl:columns-3 gap-4">
            <div v-for="i in 6" :key="i" class="mb-4 rounded-2xl h-64 skeleton" />
          </div>

          <div v-else-if="store.filteredJobs.length" class="columns-1 lg:columns-2 2xl:columns-3 gap-4">
            <div v-for="job in store.filteredJobs" :key="job.id" class="mb-4 break-inside-avoid">
              <JobCard :job="job" @cancel="onCancel" @retry="onRetry" @use-ref="onUseRef" />
            </div>
          </div>

          <div v-else class="h-full min-h-[320px] flex flex-col items-center justify-center gap-3 text-center">
            <div class="w-14 h-14 rounded-2xl bg-brand/10 border border-brand/25 grid place-items-center aurora-ring">
              <Sparkles class="w-6 h-6 text-brand-soft" />
            </div>
            <div>
              <p class="text-sm text-txt">开始你的第一次生成</p>
              <p class="text-[12px] text-faint mt-1">
                上方「场景库」一键套用电商 / 萌宠 / 财经 / 音乐 / 漫剧模板；也可左侧选模型、中间写提示词，Ctrl + Enter 提交。
              </p>
            </div>
          </div>
        </div>
      </main>

      <!-- 右栏 -->
      <aside
        class="flex-col border-l border-line/80 bg-ink-900/95 backdrop-blur-xl shrink-0
          w-[292px] max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:z-40 max-xl:w-[86%] max-xl:shadow-2xl"
        :class="drawer === 'right' ? 'drawer-open' : 'hidden xl:flex'"
      >
        <div class="xl:hidden flex items-center justify-between px-3 h-10 border-b border-line/70 shrink-0">
          <span class="section-title">资产库</span>
          <button class="btn-icon" @click="drawer = null"><X class="w-4 h-4" /></button>
        </div>
        <AssetPanel
          :assets="store.assets"
          :loading="store.loading.assets"
          @upload="onUpload"
          @delete="onDeleteAsset"
          @use-ref="onUseRef"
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
  </div>
</template>
