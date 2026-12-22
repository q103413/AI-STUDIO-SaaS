<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertTriangle,
  Ban,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Film,
  ImageIcon,
  Maximize2,
  RotateCcw,
  ShieldAlert,
  Star,
  Timer,
  Video as VideoIcon,
} from 'lucide-vue-next'
import type { Job } from '@/types'
import { STATUS_META, PROVIDER_LABEL } from '@/stores/workbench'
import { useUiStore } from '@/stores/ui'

const props = defineProps<{ job: Job; fav?: boolean }>()
const emit = defineEmits<{
  (e: 'cancel', id: string): void
  (e: 'retry', id: string): void
  (e: 'useRef', url: string): void
  (e: 'preview', job: Job): void
  (e: 'toggleFav', id: string): void
}>()

const ui = useUiStore()
const busy = ref(false)

const meta = computed(() => STATUS_META[props.job.status] ?? STATUS_META.queued)
const isDoc = computed(() => props.job.task_type === 'doc')
const isVideo = computed(() => props.job.task_type === 'video')
const isDone = computed(() => props.job.status === 'succeeded')
const isActive = computed(() => props.job.status === 'queued' || props.job.status === 'running')
const isProblem = computed(() =>
  ['failed', 'blocked', 'canceled'].includes(props.job.status),
)

const params = computed<Record<string, unknown>>(() => {
  try {
    return JSON.parse(props.job.params_json || '{}')
  } catch {
    return {}
  }
})

const chips = computed(() =>
  Object.entries(params.value)
    .filter(([, v]) => v !== '' && v !== null && v !== undefined)
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${String(v)}`),
)

const elapsed = computed(() => {
  const start = new Date(props.job.started_at ?? props.job.created_at).getTime()
  const end = props.job.finished_at ? new Date(props.job.finished_at).getTime() : Date.now()
  const s = Math.max(0, Math.round((end - start) / 1000))
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m${s % 60}s`
})

/* ---------- 文档卡：读取 .md 并做轻量结构化预览 ---------- */
const docText = ref('')
const docLoading = ref(false)

const docTitle = computed(() => {
  const line = docText.value.split(/\r?\n/).find((l) => l.startsWith('# '))
  return line ? line.replace(/^#\s*/, '') : '文档'
})
const docChars = computed(() => docText.value.replace(/\s/g, '').length)

const docBlocks = computed(() => {
  const out: { type: 'h1' | 'h2' | 'quote' | 'table' | 'p'; text: string }[] = []
  for (const raw of docText.value.split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    if (line.startsWith('### ')) out.push({ type: 'h2', text: line.slice(4) })
    else if (line.startsWith('## ')) out.push({ type: 'h2', text: line.slice(3) })
    else if (line.startsWith('# ')) out.push({ type: 'h1', text: line.slice(2) })
    else if (line.startsWith('>')) out.push({ type: 'quote', text: line.replace(/^>\s*/, '') })
    else if (line.startsWith('|')) out.push({ type: 'table', text: line })
    else if (/^([-*_]\s*){3,}$/.test(line)) continue
    else out.push({ type: 'p', text: line.replace(/^[-*+]\s+/, '· ').replace(/\*\*/g, '') })
    if (out.length >= 44) break
  }
  return out
})

async function loadDoc() {
  if (!isDoc.value || !props.job.result_url || props.job.status !== 'succeeded') return
  if (docText.value) return
  docLoading.value = true
  try {
    const r = await fetch(props.job.result_url)
    docText.value = r.ok ? await r.text() : ''
  } catch {
    docText.value = ''
  } finally {
    docLoading.value = false
  }
}

watch(() => [props.job.status, props.job.result_url], loadDoc, { immediate: true })

async function copyDoc() {
  try {
    const text = docText.value || (await (await fetch(props.job.result_url!)).text())
    await navigator.clipboard.writeText(text)
    ui.ok('文档全文已复制')
  } catch {
    ui.err('复制失败')
  }
}

async function copyLink(url: string) {
  try {
    await navigator.clipboard.writeText(url)
    ui.ok('链接已复制')
  } catch {
    ui.err('复制失败')
  }
}

const shortId = computed(() => props.job.id.slice(0, 8))

async function copyId() {
  try {
    await navigator.clipboard.writeText(props.job.id)
    ui.ok('任务 ID 已复制')
  } catch {
    ui.err('复制失败')
  }
}

async function copyPrompt() {
  try {
    await navigator.clipboard.writeText(props.job.prompt)
    ui.ok('提示词已复制')
  } catch {
    ui.err('复制失败')
  }
}

function cancel() {
  busy.value = true
  emit('cancel', props.job.id)
  setTimeout(() => (busy.value = false), 600)
}
</script>

<template>
  <article
    class="card-surface overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-lift animate-fade-up"
    :class="isDoc ? 'card-doc' : ''"
  >
    <!-- 顶部状态条 -->
    <div class="flex items-center gap-2 px-3 py-2 border-b border-line/70 bg-ink-850/60">
      <span class="relative flex w-1.5 h-1.5">
        <span
          v-if="isActive"
          class="absolute inline-flex w-full h-full rounded-full opacity-75 animate-ping"
          :class="meta.dot"
        />
        <span class="relative inline-flex w-1.5 h-1.5 rounded-full" :class="meta.dot" />
      </span>
      <span class="text-[11px] font-medium" :class="meta.tone">{{ meta.label }}</span>
      <span class="text-[11px] text-faint truncate">{{ job.model_name || job.model_id }}</span>
      <button
        class="text-[10px] text-faint/80 hover:text-aqua tabular-nums shrink-0 transition-colors"
        title="点击复制任务 ID"
        @click="copyId"
      >
        #{{ shortId }}
      </button>
      <span class="ml-auto text-[10px] text-faint flex items-center gap-1 shrink-0">
        <button
          class="shrink-0 grid place-items-center w-5 h-5 -mr-1 rounded transition-colors"
          :class="props.fav ? 'text-warn' : 'text-faint/60 hover:text-warn'"
          title="收藏 / 取消收藏"
          @click="emit('toggleFav', props.job.id)"
        >
          <Star class="w-3.5 h-3.5" :class="props.fav ? 'fill-warn' : ''" />
        </button>
        <component :is="isDoc ? FileText : isVideo ? VideoIcon : ImageIcon" class="w-3 h-3" />
        {{ PROVIDER_LABEL[job.provider] ?? job.provider }}
        <span class="mx-0.5">·</span>
        <Clock class="w-3 h-3" />{{ elapsed }}
      </span>
    </div>

    <!-- 预览区 -->
    <div
      class="relative bg-ink-950/60 grid place-items-center overflow-hidden"
      :class="
        isDoc
          ? 'doc-surface'
          : isDone && job.result_url
            ? isVideo
              ? 'h-[250px]'
              : 'h-[300px]'
            : 'h-[188px]'
      "
    >
      <!-- 成功：文档 -->
      <div v-if="isDoc && isDone && job.result_url" class="w-full doc-sheet">
        <div class="flex items-center gap-1.5 px-3 py-2 border-b border-line/50 bg-ink-850/50">
          <FileText class="w-3.5 h-3.5 text-ok shrink-0" />
          <span class="text-[11px] text-muted truncate">{{ docTitle }}</span>
          <span class="ml-auto text-[10px] text-faint tabular-nums shrink-0">{{ docChars }} 字</span>
        </div>
        <div class="max-h-[246px] overflow-y-auto px-3.5 py-2.5 doc-preview">
          <template v-for="(b, i) in docBlocks" :key="i">
            <h3 v-if="b.type === 'h1'" class="text-[13px] font-semibold text-txt mb-1">{{ b.text }}</h3>
            <h4
              v-else-if="b.type === 'h2'"
              class="text-[11.5px] font-medium text-brand-soft mt-2 mb-0.5 flex items-center gap-1"
            >
              <span class="w-1 h-1 rounded-full bg-brand/70" />{{ b.text }}
            </h4>
            <p v-else-if="b.type === 'quote'" class="text-[11px] text-muted border-l-2 border-brand/40 pl-2 my-1.5">
              {{ b.text }}
            </p>
            <p v-else-if="b.type === 'table'" class="text-[10px] text-faint/90 font-mono truncate">{{ b.text }}</p>
            <p v-else class="text-[11.5px] text-muted leading-relaxed">{{ b.text }}</p>
          </template>
          <p v-if="!docBlocks.length" class="text-[11px] text-faint">
            {{ docLoading ? '读取文档内容…' : '文档已生成，点「打开」查看全文' }}
          </p>
        </div>
        <div class="flex items-center gap-1 px-2.5 py-1.5 border-t border-line/60 bg-ink-900/60">
          <a :href="job.result_url" target="_blank" class="btn-ghost h-7 px-2 text-[11px]">
            <ExternalLink class="w-3 h-3" />打开
          </a>
          <a :href="job.result_url" download class="btn-ghost h-7 px-2 text-[11px]">
            <Download class="w-3 h-3" />下载
          </a>
          <button class="btn-ghost h-7 px-2 text-[11px]" @click="copyDoc">
            <Copy class="w-3 h-3" />复制全文
          </button>
          <span class="ml-auto chip text-[10px]">{{ String(params.format ?? 'markdown') }}</span>
        </div>
      </div>

      <!-- 成功 -->
      <template v-else-if="isDone && job.result_url">
        <video
          v-if="isVideo"
          :src="job.result_url"
          :poster="job.thumb_url"
          class="w-full h-full object-contain bg-black"
          controls
          playsinline
          preload="metadata"
        />
        <img
          v-else
          :src="job.result_url"
          class="max-w-full max-h-full object-contain cursor-zoom-in"
          alt="生成结果"
          loading="lazy"
          title="点击查看大图"
          @click="emit('preview', props.job)"
        />
      </template>

      <!-- 进行中 -->
      <div v-else-if="isActive" class="absolute inset-0 p-3 flex flex-col justify-between overflow-hidden scanline">
        <div class="skeleton absolute inset-0 opacity-60" />
        <div class="relative flex items-center gap-1.5 text-[11px] text-muted">
          <Timer class="w-3 h-3" />
          {{ job.status === 'queued' ? '等待调度…' : isDoc ? '撰写中…' : '渲染中…' }}
        </div>
        <div class="relative">
          <div class="flex items-center justify-between text-[10px] text-faint mb-1">
            <span>{{ job.status === 'queued' ? '排队' : '进度' }}</span>
            <span class="tabular-nums">{{ job.progress }}%</span>
          </div>
          <div class="h-1 rounded-full bg-white/10 overflow-hidden">
            <div
              class="h-full bg-brand-grad transition-all duration-500"
              :style="{ width: `${Math.max(job.progress, 4)}%` }"
            />
          </div>
        </div>
      </div>

      <!-- 审核拦截 -->
      <div v-else-if="job.status === 'blocked'" class="absolute inset-0 grid place-items-center px-4 text-center">
        <div>
          <ShieldAlert class="w-7 h-7 text-warn mx-auto mb-2" />
          <p class="text-[12px] text-warn">触发上游内容审核</p>
          <p class="text-[11px] text-faint mt-1 leading-relaxed">建议换 FLUX / 本地开源模型重试，或调整提示词</p>
        </div>
      </div>

      <!-- 失败 / 取消 -->
      <div v-else class="absolute inset-0 grid place-items-center px-4 text-center">
        <div>
          <component
            :is="job.status === 'canceled' ? Ban : AlertTriangle"
            class="w-7 h-7 mx-auto mb-2"
            :class="job.status === 'canceled' ? 'text-faint' : 'text-bad'"
          />
          <p class="text-[12px]" :class="job.status === 'canceled' ? 'text-muted' : 'text-bad'">
            {{ job.status === 'canceled' ? '已取消生成' : '生成失败' }}
          </p>
          <p v-if="job.error_msg" class="text-[11px] text-faint mt-1 leading-relaxed line-clamp-3">{{ job.error_msg }}</p>
        </div>
      </div>

      <!-- 悬浮操作 -->
      <div
        v-if="isDone && job.result_url && !isDoc"
        class="absolute inset-x-0 bottom-0 p-2 flex items-center gap-1 bg-gradient-to-t from-black/85 to-transparent opacity-0 hover:opacity-100 transition-opacity"
      >
        <button class="btn-ghost h-7 px-2 text-[11px]" title="放大查看" @click="emit('preview', props.job)">
          <Maximize2 class="w-3 h-3" />大图
        </button>
        <button class="btn-ghost h-7 px-2 text-[11px]" @click="emit('useRef', job.result_url!)">
          <ImageIcon class="w-3 h-3" />用作参考
        </button>
        <button
          v-if="isVideo"
          class="btn-ghost h-7 px-2 text-[11px]"
          @click="emit('useRef', job.thumb_url || job.result_url!)"
        >
          <Film class="w-3 h-3" />设为尾帧
        </button>
        <a :href="job.result_url" download target="_blank" class="btn-ghost h-7 px-2 text-[11px]">
          <Download class="w-3 h-3" />
        </a>
        <button class="btn-ghost h-7 px-2 text-[11px]" @click="copyLink(job.result_url!)">
          <Copy class="w-3 h-3" />
        </button>
      </div>
    </div>

    <!-- 提示词与操作 -->
    <div class="px-3 py-2.5 flex flex-col gap-2">
      <div class="flex items-start gap-1.5">
        <p class="flex-1 text-[12px] leading-relaxed text-muted line-clamp-2" :title="job.prompt">{{ job.prompt }}</p>
        <button class="btn-ghost h-6 w-6 shrink-0 grid place-items-center" title="复制提示词" @click="copyPrompt">
          <Copy class="w-3 h-3" />
        </button>
      </div>
      <div v-if="chips.length" class="flex flex-wrap gap-1">
        <span v-for="c in chips" :key="c" class="chip">{{ c }}</span>
      </div>

      <div class="flex items-center gap-1.5 pt-0.5">
        <button
          v-if="isActive"
          class="btn-ghost h-7 px-2 text-[11px] hover:text-bad hover:border-bad/40"
          :disabled="busy"
          @click="cancel"
        >
          <Ban class="w-3 h-3" />取消生成
        </button>
        <button
          v-if="isProblem"
          class="btn-ghost h-7 px-2 text-[11px]"
          @click="emit('retry', job.id)"
        >
          <RotateCcw class="w-3 h-3" />重新生成
        </button>
        <span v-if="isActive" class="text-[10px] text-faint ml-auto">若已开始渲染，上游可能仍会计费</span>
        <span v-else-if="isDone" class="text-[10px] text-faint ml-auto tabular-nums">
          {{ isDoc ? '文档' : isVideo ? '视频' : '图像' }} ·
          {{ job.cost_actual > 0 ? `¥${job.cost_actual.toFixed(2)}` : '本地' }}
        </span>
      </div>
    </div>
  </article>
</template>
