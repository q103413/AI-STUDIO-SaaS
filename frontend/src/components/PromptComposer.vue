<script setup lang="ts">
import PromptStudio from './PromptStudio.vue'
import { useAuthStore } from '@/stores/auth'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ChevronDown,
  FileText,
  History,
  ImagePlus,
  Lightbulb,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-vue-next'
import type { AIModel } from '@/types'
import { useUiStore } from '@/stores/ui'
import { useMeStore } from '@/stores/me'

const props = defineProps<{
  model: AIModel | null
  params: Record<string, unknown>
  refImages: string[]
  submitting: boolean
}>()

const emit = defineEmits<{
  (e: 'submit', payload: { prompt: string; negative: string; style: string }): void
  (e: 'update:refImages', v: string[]): void
  (e: 'update:param', key: string, value: unknown): void
  (e: 'upload', files: File[]): void
}>()

const ui = useUiStore()
const auth = useAuthStore()
const me = useMeStore()

const prompt = ref('')
const negative = ref('')
const style = ref('')
const showNegative = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const taRef = ref<HTMLTextAreaElement | null>(null)
const histWrap = ref<HTMLElement | null>(null)
const exampleWrap = ref<HTMLElement | null>(null)
const dragging = ref(false)
const focused = ref(false)
const historyOpen = ref(false)
const exampleOpen = ref(false)
const HIST_KEY='ai-studio-prompt-history-'+useAuthStore().user?.id
const history = ref<string[]>(loadHistory())

const MAX_LEN = 1000


const STYLES = ['电影级光影', '赛博朋克', '国潮插画', '极简产品图', '日系胶片', '3D 渲染', '二次元']

const INSPIRE_IMAGE = [
  '一瓶磨砂玻璃质感的精华液立在浅灰色石台上，水珠沿瓶身滑落，柔光棚拍，浅景深，商业产品摄影',
  '雨后的重庆洪崖洞夜景，霓虹倒映在湿漉漉的石板路上，来往行人打伞，电影宽幅构图，冷暖对比色调',
  '一只戴着飞行护目镜的橘猫机长坐在驾驶舱里，窗外是火烧云与星河，3D 皮克斯风格，细节丰富',
  '国潮插画：一条金色锦鲤跃出青花瓷碗，祥云与水花环绕，朱红底，烫金描边，春节主视觉',
  '清晨的山间茶园，戴斗笠的采茶人背影，薄雾缭绕，逆光金色轮廓，胶片质感，8K 细节',
  '极简主义咖啡海报：一杯冰美式悬浮在墨绿色背景中央，飞溅的冰块定格，几何光影，高级质感',
]
const INSPIRE_VIDEO = [
  '慢镜头：一只布偶猫从洒满阳光的窗台轻巧跃下，毛发在逆光中泛起金边，镜头缓缓跟随，24fps 电影感',
  '镜头从城市天际线俯冲推进到街头，霓虹灯牌逐个亮起，雨滴砸在积水里荡开涟漪，赛博朋克氛围',
  '产品广告：香水瓶在黑色水面上缓缓旋转，丝带般的光带环绕流动，粒子飞舞，棚拍布光',
  '国风动画：白衣剑客立于竹林雨夜，落叶被剑气卷起，镜头环绕一周后定格在出鞘的剑光上',
  '航拍推进：秋日枫林公路，一辆复古旅行车驶过弯道，阳光穿过树隙形成光束，色彩温暖通透',
]
const INSPIRE_DOC = [
  '为「云感护颈枕」写一篇小红书种草文案，面向 25-40 岁伏案上班族：先用 3 个扎心场景引起共鸣，再给出 5 条卖点短句，最后给行动号召，语气真诚不浮夸',
  '写一份「AI 图像生成工具」竞品分析报告：对比 5 个主流产品的定位、价格、核心能力与优劣势，给出选型建议表格，结论先行',
  '为「冬季健身打卡活动」写一份运营活动方案：包含活动目标、目标人群、玩法机制、奖励设计、传播节奏与复盘指标，用表格呈现排期',
  '写一份「智能手表新品发布会」演讲稿：开场用悬念抓住注意力，中间用 3 个用户故事讲清卖点，结尾给出价格与预约方式，口语化有节奏感',
  '为社区咖啡店写一份开业宣传方案：目标人群画像、开业活动、朋友圈与短视频脚本各 1 条、预算分配表、一周传播日历',
]

const maxRefs = computed(() => props.model?.capabilities?.max_ref_images ?? 0)
const isDoc = computed(() => props.model?.task_type === 'doc')
const ratioParam = computed(() =>
  props.model?.capabilities?.params?.find((p) => p.key === 'ratio'),
)
const ratios = computed(() => ratioParam.value?.options ?? [])
const currentRatio = computed(() => String(props.params.ratio ?? ratioParam.value?.default ?? ''))
const placeholder = computed(() =>
  auth.visiting && props.model?.task_type==='video' ? '输入一句话，试试不同配色的粒子动效…' : auth.visiting && props.model?.task_type==='image' ? '试试云海、竹林、肖像、宠物或电商，也可以上传自己的图片…' : isDoc.value
    ? '写清楚主题、目标读者与结构要求：例如「为云感护颈枕写详情页文案，面向 25-40 岁伏案上班族，先痛点再卖点，含 5 条卖点短句和一张参数表」'
    : '描述画面：一只在星空中漫步的机械狐狸，赛博朋克霓虹与体积光，电影级构图…（点击上方「灵感」可随机填入）',
)

const estimate = computed(() => {
  const m = props.model
  if (!m) return '—'
  if (isDoc.value) return m.cost_per_unit > 0 ? `≈ ¥${m.cost_per_unit.toFixed(2)} / 篇` : '免费（本地引擎）'
  const n = Number(props.params.n ?? 1) || 1
  const cost = m.cost_per_unit * (m.task_type === 'video' ? 1 : n)
  if (cost <= 0) return '免费（本地引擎）'
  return `≈ ¥${cost.toFixed(2)}`
})

/** 积分预估：与后端一致，图片按 n 倍乘 */
const pointsEstimate = computed(() => {
  const m = props.model
  if (!m) return 0
  const n = m.task_type === 'image' ? Number(props.params.n ?? 1) || 1 : 1
  return (m.points_cost ?? 0) * n
})

const canSubmit = computed(() => !!prompt.value.trim() && !!props.model && !props.submitting)

function loadHistory(): string[] {
  try {
    const raw = localStorage.getItem(HIST_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string').slice(0, 10) : []
  } catch {
    return []
  }
}

function saveHistory() {
  const t = prompt.value.trim()
  if (!t) return
  const next = [t, ...history.value.filter((x) => x !== t)].slice(0, 10)
  history.value = next
  try {
    localStorage.setItem(HIST_KEY, JSON.stringify(next))
  } catch {
    /* 隐私模式下可能写入失败，忽略 */
  }
}

function useHistoryItem(h: string) {
  prompt.value = h
  historyOpen.value = false
  focusTextarea()
}

function clearHistory() {
  history.value = []
  historyOpen.value = false
  try {
    localStorage.removeItem(HIST_KEY)
  } catch {
    /* ignore */
  }
  ui.info('已清空提示词历史')
}

function toggleHistory() {
  history.value = loadHistory()
  historyOpen.value = !historyOpen.value
}

function focusTextarea() {
  taRef.value?.focus({ preventScroll: true })
  taRef.value?.scrollIntoView({ block: 'nearest' })
}

function submit() {
  if (!canSubmit.value) return
  saveHistory()
  historyOpen.value = false
  emit('submit', { prompt: prompt.value.trim(), negative: negative.value.trim(), style: style.value })
}

function inspire() {
  const pool = isDoc.value
    ? INSPIRE_DOC
    : props.model?.task_type === 'video'
      ? INSPIRE_VIDEO
      : INSPIRE_IMAGE
  let pick = pool[Math.floor(Math.random() * pool.length)]
  if (pool.length > 1 && pick === prompt.value.trim()) {
    pick = pool[(pool.indexOf(pick) + 1) % pool.length]
  }
  prompt.value = pick
  me.recordInspire()
  ui.info('已填入灵感提示词', '可以继续修改，或再点一次换一条')
  focusTextarea()
}

const inspirePool = computed(() =>
  isDoc.value ? INSPIRE_DOC : props.model?.task_type === 'video' ? INSPIRE_VIDEO : INSPIRE_IMAGE,
)

function useExample(text: string) {
  prompt.value = text
  exampleOpen.value = false
  focusTextarea()
  ui.info('已填入示例提示词', '可以继续修改后生成')
}

function clearAll() {
  prompt.value = ''
  negative.value = ''
  style.value = ''
  showNegative.value = false
  focusTextarea()
  ui.info('已清空提示词')
}

function polish() {
  const base = prompt.value.trim()
  if (!base) {
    ui.info('先写几个字再润色', '例如描述主体 + 场景，再点「润色」补全画质与风格词')
    focusTextarea()
    return
  }
  const add = isDoc.value
    ? ['结构清晰、结论先行', '分点给出可执行建议', '补充关键数据或案例']
    : props.model?.task_type === 'video'
      ? ['运镜平稳、主体连贯', '电影级光影与色彩层次', '4K 超清细节']
      : ['超清细节、专业构图', '光影层次丰富', '8K 画质、质感细腻']
  let out = base.replace(/[，,。.\s]+$/, '')
  const tips: string[] = []
  for (const t of add) {
    const head = t.split('、')[0]
    if (!out.includes(head)) {
      out = `${out}，${t}`
      tips.push(t)
    }
  }
  if (!isDoc.value && style.value && !out.includes(style.value)) out = `${style.value}，${out}`
  prompt.value = out
  if (tips.length) ui.ok('提示词已润色', `补充了：${tips.join(' / ')}`)
  else ui.info('提示词已经很完整了', '常用的画质关键词基本都在里面了')
}

function toggleStyle(s: string) {
  style.value = style.value === s ? '' : s
}

function pickFiles() {
  fileInput.value?.click()
}

function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.files?.length) emit('upload', Array.from(input.files))
  input.value = ''
}

function removeRef(i: number) {
  const next = props.refImages.slice()
  next.splice(i, 1)
  emit('update:refImages', next)
}

function onDragLeave(e: DragEvent) {
  const cur = e.currentTarget as HTMLElement | null
  if (!cur) return
  const to = e.relatedTarget as Node | null
  if (!to || !cur.contains(to)) dragging.value = false
}

function onDrop(e: DragEvent) {
  dragging.value = false
  const url = e.dataTransfer?.getData('text/plain') ?? ''
  if ((/^(\/media\/|https?:)/.test(url) || (auth.visiting && /^(blob:|\/thumbs\/|\/heroes\/)/.test(url))) && !props.refImages.includes(url)) {
    emit('update:refImages', [...props.refImages, url])
    return
  }
  const files = Array.from(e.dataTransfer?.files ?? []).filter((f) => f.type.startsWith('image/'))
  if (files.length) emit('upload', files)
}

function addRef(url: string) {
  if (!url || props.refImages.includes(url)) return
  emit('update:refImages', [...props.refImages, url])
}

function onDocPointer(e: PointerEvent) {
  if (historyOpen.value && histWrap.value && !histWrap.value.contains(e.target as Node)) historyOpen.value = false
  if (exampleOpen.value && exampleWrap.value && !exampleWrap.value.contains(e.target as Node)) exampleOpen.value = false
}

onMounted(() => document.addEventListener('pointerdown', onDocPointer))
onBeforeUnmount(() => document.removeEventListener('pointerdown', onDocPointer))

defineExpose({
  addRef,
  inspire,
  polish,
  clear: () => {
    prompt.value = ''
    negative.value = ''
  },
  setPrompt: (v: string) => {
    prompt.value = v
  },
  setStyle: (v: string) => {
    style.value = v
  },
  focus: focusTextarea,
})
</script>

<template>
  <div
    class="composer-box shrink-0 px-3 sm:px-5 pt-4 pb-3 border-b border-line/70 bg-ink-900/40 transition-all duration-300"
    :class="dragging ? 'composer-drop' : focused ? 'composer-glow' : ''"
    @dragover.prevent="dragging = true"
    @dragleave="onDragLeave"
    @drop.prevent="onDrop"
  >
    <!-- 比例快捷 + 辅助按钮 + 成本 -->
    <div class="flex items-center gap-2 mb-2.5 flex-wrap">
      <div v-if="ratios.length && !isDoc" class="flex items-center gap-1.5 flex-wrap">
        <span class="text-[11px] text-faint">快捷比例</span>
        <button
          v-for="r in ratios"
          :key="String(r.value)"
          class="px-2 h-6 rounded-md text-[11px] border transition-colors"
          :class="
            String(r.value) === currentRatio
              ? 'border-brand/60 bg-brand/15 text-brand-soft'
              : 'border-line/70 bg-ink-800/60 text-muted hover:text-txt'
          "
          @click="emit('update:param', 'ratio', r.value)"
        >
          {{ r.value }}
        </button>
      </div>

      <PromptStudio :text="prompt" :kind="model?.task_type??'image'" @apply="prompt=$event"/>
      <!-- 示例 / 灵感 / 润色 / 历史 / 清空 -->
      <div class="flex items-center gap-1.5">
        <div ref="exampleWrap" class="relative">
          <button
            class="h-6 px-2 rounded-md text-[11px] border bg-ink-800/60 flex items-center gap-1 transition-colors"
            :class="
              exampleOpen
                ? 'border-brand/60 text-brand-soft'
                : 'border-line/70 text-muted hover:text-brand-soft hover:border-brand/50'
            "
            title="示例提示词"
            @click="exampleOpen = !exampleOpen"
          >
            <Sparkles class="w-3 h-3" />示例
          </button>
          <div
            v-if="exampleOpen"
            class="absolute left-0 top-full mt-1.5 z-40 w-[460px] max-w-[74vw] rounded-xl border border-line2 bg-ink-800 shadow-2xl overflow-hidden animate-pop"
          >
            <div class="flex items-center justify-between px-3 h-9 border-b border-line/70">
              <span class="text-[11.5px] text-muted">
                示例提示词 · {{ isDoc ? '文档' : model?.task_type === 'video' ? '视频' : '图像' }}
              </span>
              <span class="text-[10.5px] text-faint">{{ inspirePool.length }} 条</span>
            </div>
            <div class="max-h-[260px] overflow-y-auto p-1.5">
              <button
                v-for="(ex, i) in inspirePool"
                :key="i"
                class="w-full text-left px-2.5 py-2 rounded-lg text-[12px] text-muted hover:bg-ink-700 hover:text-txt transition-colors leading-relaxed line-clamp-2"
                @click="useExample(ex)"
              >
                {{ ex }}
              </button>
            </div>
          </div>
        </div>
        <button
          class="h-6 px-2 rounded-md text-[11px] border border-line/70 bg-ink-800/60 text-muted hover:text-warn hover:border-warn/50 flex items-center gap-1 transition-colors"
          title="随机填入一条灵感提示词"
          @click="inspire"
        >
          <Lightbulb class="w-3 h-3" />灵感
        </button>
        <button
          class="h-6 px-2 rounded-md text-[11px] border border-line/70 bg-ink-800/60 text-muted hover:text-brand-soft hover:border-brand/50 flex items-center gap-1 transition-colors"
          title="按本地规则补全画质 / 风格 / 结构关键词"
          @click="polish"
        >
          <Sparkles class="w-3 h-3" />润色
        </button>
        <div ref="histWrap" class="relative">
          <button
            class="h-6 px-2 rounded-md text-[11px] border bg-ink-800/60 flex items-center gap-1 transition-colors"
            :class="
              historyOpen
                ? 'border-aqua/60 text-aqua'
                : 'border-line/70 text-muted hover:text-aqua hover:border-aqua/50'
            "
            title="最近使用过的提示词（保存在本机浏览器）"
            @click="toggleHistory"
          >
            <History class="w-3 h-3" />历史
            <span v-if="history.length" class="text-[10px] text-faint tabular-nums">{{ history.length }}</span>
          </button>

          <div
            v-if="historyOpen"
            class="absolute left-0 top-full mt-1.5 z-40 w-[440px] max-w-[72vw] rounded-xl border border-line2 bg-ink-800 shadow-2xl overflow-hidden animate-pop"
          >
            <div class="flex items-center justify-between px-3 h-9 border-b border-line/70">
              <span class="text-[11.5px] text-muted">提示词历史 · 最近 {{ history.length }}/10 条</span>
              <button
                v-if="history.length"
                class="text-[11px] text-faint hover:text-bad flex items-center gap-0.5"
                @click="clearHistory"
              >
                <Trash2 class="w-3 h-3" />清空
              </button>
            </div>
            <div v-if="history.length" class="max-h-[240px] overflow-y-auto p-1.5">
              <button
                v-for="(h, i) in history"
                :key="i"
                class="w-full text-left px-2.5 py-2 rounded-lg text-[12px] text-muted hover:bg-ink-700 hover:text-txt transition-colors leading-relaxed line-clamp-2"
                @click="useHistoryItem(h)"
              >
                {{ h }}
              </button>
            </div>
            <p v-else class="px-3 py-5 text-[11.5px] text-faint text-center">还没有历史记录，成功提交一次生成后会自动记住提示词</p>
          </div>
        </div>
        <button
          class="h-6 px-2 rounded-md text-[11px] border border-line/70 bg-ink-800/60 text-muted hover:text-bad hover:border-bad/50 flex items-center gap-1 transition-colors"
          title="清空提示词 / 负向词 / 风格"
          @click="clearAll"
        >
          <Trash2 class="w-3 h-3" />清空
        </button>
      </div>

      <div v-if="!auth.visiting" class="ml-auto flex items-center gap-3 text-[11px] text-faint">
        <span class="flex items-center gap-1">
          本次扣除
          <b class="text-brand-soft font-medium tabular-nums">{{ pointsEstimate }}</b>
          <span class="text-faint">积分</span>
        </span>
        <span class="hidden sm:inline">·</span>
        <span class="hidden sm:inline">预估成本 <b class="text-muted font-medium">{{ estimate }}</b></span>
        <span class="hidden lg:inline">Ctrl + Enter 快速生成</span>
      </div>
    </div>

    <div class="prompt-row flex gap-3 items-stretch">
      <!-- 参考图 -->
      <div v-if="!isDoc && maxRefs" class="flex gap-2 items-center shrink-0">
        <div
          v-for="(img, i) in refImages"
          :key="img + i"
          class="relative w-14 h-14 rounded-xl overflow-hidden border border-line group animate-pop"
        >
          <img :src="img" class="w-full h-full object-cover" alt="参考图" />
          <button
            class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 grid place-items-center transition"
            title="移除参考图"
            @click="removeRef(i)"
          >
            <X class="w-4 h-4 text-white" />
          </button>
          <span class="absolute bottom-0.5 left-1 text-[9px] text-white/80">{{ i === 0 ? '首帧' : `参${i}` }}</span>
        </div>

        <button
          v-if="refImages.length < Math.max(maxRefs, 1)"
          class="w-14 h-14 rounded-xl border border-dashed flex flex-col items-center justify-center gap-0.5 transition-colors"
          :class="dragging ? 'border-brand bg-brand/10' : 'border-line2 hover:border-brand/60 hover:bg-ink-800'"
          title="上传参考图，或从右侧资产库拖入"
          @click="pickFiles"
        >
          <ImagePlus class="w-4 h-4 text-faint" />
          <span class="text-[9px] text-faint">参考图</span>
        </button>
        <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onFileChange" />
      </div>

      <!-- 提示词 -->
      <div class="flex-1 min-w-0 relative">
        <textarea
          ref="taRef"
          v-model="prompt"
          rows="3"
          :maxlength="MAX_LEN"
          :placeholder="placeholder"
          class="w-full h-full min-h-[76px] px-3.5 pt-2.5 pb-9 pr-5 bg-ink-850/90 border border-line rounded-xl text-[13px] leading-relaxed text-txt placeholder:text-faint/80 resize-none focus:outline-none focus:border-brand/60 focus:ring-2 focus:ring-brand/15 transition-all duration-200"
          @focus="focused = true"
          @blur="focused = false"
          @keydown.ctrl.enter="submit"
          @keydown.meta.enter="submit"
        />
        <span
          class="absolute left-3.5 bottom-2 text-[10px] tabular-nums pointer-events-none transition-colors"
          :class="prompt.length >= MAX_LEN ? 'text-bad' : prompt.length > 800 ? 'text-warn' : 'text-faint'"
        >
          {{ prompt.length }}/{{ MAX_LEN }}
        </span>
        <div class="absolute right-2 bottom-1.5 flex items-center gap-1.5">
          <button
            v-if="!isDoc && !auth.visiting"
            class="btn-ghost h-6 px-2 text-xs"
            :class="showNegative ? 'text-brand-soft border-brand/40' : ''"
            title="负向提示词"
            @click="showNegative = !showNegative"
          >
            负向词 <ChevronDown class="w-3.5 h-3.5 transition-transform" :class="showNegative ? 'rotate-180' : ''" />
          </button>
        </div>
      </div>

      <button class="btn-primary px-5 min-w-[104px]" :disabled="!canSubmit" @click="submit">
        <Loader2 v-if="submitting" class="w-4 h-4 animate-spin" />
        <Wand2 v-else class="w-4 h-4" />
        {{ submitting ? '处理中' : auth.visiting ? '开始体验' : isDoc ? '生成文档' : '生成' }}
      </button>
    </div>

    <!-- 负向提示词 -->
    <div v-if="showNegative && !isDoc" class="mt-2 animate-fade-up">
      <input
        v-model="negative"
        placeholder="负向提示词：低清、模糊、多余手指、水印…（留空则用默认）"
        class="input-base h-9 px-3 text-[12px]"
      />
    </div>

    <!-- 风格（文档任务隐藏） -->
    <div v-if="!isDoc && (!auth.visiting || model?.task_type==='image')" class="flex items-center gap-1.5 mt-2.5 flex-wrap">
      <Sparkles class="w-3 h-3 text-faint" />
      <span class="text-[11px] text-faint mr-0.5">风格</span>
      <button
        v-for="s in auth.visiting ? STYLES.filter(t=>/电影|胶片|朋克/.test(t)) : STYLES"
        :key="s"
        class="px-2 h-6 rounded-md text-[11px] border transition-colors"
        :class="
          style === s
            ? 'border-brand/60 bg-brand/15 text-brand-soft'
            : 'border-line/70 bg-ink-800/50 text-muted hover:text-txt'
        "
        @click="toggleStyle(s)"
      >
        {{ s }}
      </button>
      <button
        class="ml-1 px-2 h-6 rounded-md text-[11px] text-faint hover:text-txt flex items-center gap-0.5"
        @click="pickFiles"
      >
        <Upload class="w-3 h-3" />上传参考
      </button>
      <span v-if="refImages.length" class="text-[11px] text-brand-soft ml-auto">
        {{ refImages.length }}/{{ Math.max(maxRefs, 1) }} 张参考图将参与生成
      </span>
    </div>

    <!-- 文档任务提示 -->
    <div v-if="isDoc && !auth.visiting" class="flex items-center gap-2 mt-2.5 text-[11px] text-faint">
      <FileText class="w-3 h-3 text-ok" />
      输出 Markdown 文档，含标题、分节、表格与可执行建议；生成后可在卡片里直接打开或下载。
    </div>

    <!-- 拖拽提示 -->
    <p v-if="dragging" class="mt-2 text-[11px] text-brand-soft flex items-center gap-1">
      <ImagePlus class="w-3 h-3" />松手即可把图片 / 资产拖入作为参考图
    </p>
  </div>
</template>
<style scoped>
.composer-box{container-type:inline-size;background:#101019}
.prompt-row>.btn-primary{background:linear-gradient(135deg,#7455ef,#9875ff);box-shadow:none}
@container(max-width:580px){
  .prompt-row{flex-wrap:wrap;gap:8px}
  .prompt-row>div:first-child:not(.relative){max-width:100%}
  .prompt-row>div:first-child:not(.relative){order:2;flex-wrap:wrap}
  .prompt-row>div.relative{flex:1 0 100%}
  .prompt-row>.btn-primary{order:3;flex:1;height:48px;align-self:center}
  .prompt-row textarea{min-height:118px}
}
</style>
