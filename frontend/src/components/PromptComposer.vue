<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ChevronDown,
  FileText,
  ImagePlus,
  Loader2,
  Plus,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-vue-next'
import type { AIModel } from '@/types'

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

const prompt = ref('')
const negative = ref('')
const style = ref('')
const showNegative = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const dragging = ref(false)

const STYLES = ['电影级光影', '赛博朋克', '国潮插画', '极简产品图', '日系胶片', '3D 渲染', '二次元']

const maxRefs = computed(() => props.model?.capabilities?.max_ref_images ?? 0)
const isDoc = computed(() => props.model?.task_type === 'doc')
const ratioParam = computed(() =>
  props.model?.capabilities?.params?.find((p) => p.key === 'ratio'),
)
const ratios = computed(() => ratioParam.value?.options ?? [])
const currentRatio = computed(() => String(props.params.ratio ?? ratioParam.value?.default ?? ''))
const placeholder = computed(() =>
  isDoc.value
    ? '写清楚主题、目标读者与结构要求：例如「为云感护颈枕写详情页文案，面向 25-40 岁伏案上班族，先痛点再卖点，含 5 条卖点短句和一张参数表」'
    : '描述画面：一只在星空中漫步的机械狐狸，赛博朋克霓虹与体积光，电影级构图…',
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

function submit() {
  if (!canSubmit.value) return
  emit('submit', { prompt: prompt.value.trim(), negative: negative.value.trim(), style: style.value })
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

function onDrop(e: DragEvent) {
  dragging.value = false
  const url = e.dataTransfer?.getData('text/plain')
  if (url && !props.refImages.includes(url)) {
    emit('update:refImages', [...props.refImages, url])
    return
  }
  if (e.dataTransfer?.files?.length) {
    emit('upload', Array.from(e.dataTransfer.files))
  }
}

function addRef(url: string) {
  if (!url || props.refImages.includes(url)) return
  emit('update:refImages', [...props.refImages, url])
}

defineExpose({
  addRef,
  clear: () => (prompt.value = ''),
  setPrompt: (v: string) => {
    prompt.value = v
  },
  setStyle: (v: string) => {
    style.value = v
  },
  focus: () => {
    (document.querySelector('textarea') as HTMLTextAreaElement | null)?.focus()
  },
})
</script>

<template>
  <div class="px-5 pt-4 pb-3 border-b border-line/70 bg-ink-900/40">
    <!-- 比例快捷 + 成本 -->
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
      <div class="ml-auto flex items-center gap-3 text-[11px] text-faint">
        <span class="flex items-center gap-1">
          本次扣除
          <b class="text-brand-soft font-medium tabular-nums">{{ pointsEstimate }}</b>
          <span class="text-faint">积分</span>
        </span>
        <span class="hidden sm:inline">·</span>
        <span>预估成本 <b class="text-muted font-medium">{{ estimate }}</b></span>
        <span class="hidden sm:inline">Ctrl + Enter 快速生成</span>
      </div>
    </div>

    <div class="flex gap-3 items-stretch">
      <!-- 参考图 -->
      <div v-if="!isDoc" class="flex gap-2 items-center shrink-0">
        <div
          v-for="(img, i) in refImages"
          :key="img + i"
          class="relative w-14 h-14 rounded-xl overflow-hidden border border-line group"
        >
          <img :src="img" class="w-full h-full object-cover" alt="参考图" />
          <button
            class="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 grid place-items-center transition"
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
          @dragover.prevent="dragging = true"
          @dragleave="dragging = false"
          @drop.prevent="onDrop"
        >
          <ImagePlus class="w-4 h-4 text-faint" />
          <span class="text-[9px] text-faint">参考图</span>
        </button>
        <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onFileChange" />
      </div>

      <!-- 提示词 -->
      <div class="flex-1 min-w-0 relative">
        <textarea
          v-model="prompt"
          rows="3"
          :placeholder="placeholder"
          class="w-full h-full min-h-[76px] px-3.5 py-2.5 pr-24 bg-ink-850/90 border border-line rounded-xl text-[13px] leading-relaxed text-txt placeholder:text-faint/80 resize-none focus:outline-none focus:border-brand/60 focus:ring-2 focus:ring-brand/15 transition"
          @keydown.ctrl.enter="submit"
          @keydown.meta.enter="submit"
        />
        <div class="absolute right-2.5 bottom-2.5 flex items-center gap-1.5">
          <button
            v-if="!isDoc"
            class="btn-ghost h-8 px-2"
            :class="showNegative ? 'text-brand-soft border-brand/40' : ''"
            title="负向提示词"
            @click="showNegative = !showNegative"
          >
            <ChevronDown class="w-3.5 h-3.5 transition-transform" :class="showNegative ? 'rotate-180' : ''" />
          </button>
        </div>
      </div>

      <button class="btn-primary px-5 min-w-[104px]" :disabled="!canSubmit" @click="submit">
        <Loader2 v-if="submitting" class="w-4 h-4 animate-spin" />
        <Wand2 v-else class="w-4 h-4" />
        {{ submitting ? '提交中' : isDoc ? '生成文档' : '生成' }}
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
    <div v-if="!isDoc" class="flex items-center gap-1.5 mt-2.5 flex-wrap">
      <Sparkles class="w-3 h-3 text-faint" />
      <span class="text-[11px] text-faint mr-0.5">风格</span>
      <button
        v-for="s in STYLES"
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
    <div v-if="isDoc" class="flex items-center gap-2 mt-2.5 text-[11px] text-faint">
      <FileText class="w-3 h-3 text-ok" />
      输出 Markdown 文档，含标题、分节、表格与可执行建议；生成后可在卡片里直接打开或下载。
    </div>
  </div>
</template>
