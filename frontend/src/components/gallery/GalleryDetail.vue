<script setup lang="ts">
import {useUiStore} from '@/stores/ui'
import { computed } from 'vue'
import {
  CalendarClock,
  ClipboardCopy,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Star,
  Trash2,
  Video as VideoIcon,
  X,
  Zap,
} from 'lucide-vue-next'
import type { Asset, Job } from '@/types'
import { STATUS_META, PROVIDER_LABEL } from '@/stores/workbench'

const ui=useUiStore()
const props = defineProps<{ job: Job | null; assets: Asset[] }>()
const emit = defineEmits<{
  (e: 'close'): void
  (e: 'fav', id: string): void
  (e: 'retry', id: string): void
  (e: 'rework', job: Job): void
  (e: 'deleteAssets', ids: string[]): void
  (e: 'download', url: string): void
  (e: 'copy', text: string): void
}>()

const statusMeta = computed(() => (props.job ? STATUS_META[props.job.status] : null))
const isVideo = computed(() => props.job?.task_type === 'video')
const isDoc = computed(() => props.job?.task_type === 'doc')
const isImage = computed(() => props.job?.task_type === 'image')

const previewUrl = computed(() => props.job?.result_url || props.job?.result_urls[0] || props.job?.thumb_url || '')

const params = computed<Record<string, unknown>>(() => {
  try {
    return props.job?.params_json ? JSON.parse(props.job.params_json) : {}
  } catch {
    return {}
  }
})

const duration = computed(() => {
  const d = params.value.duration
  return typeof d === 'number' ? d : undefined
})

const cost = computed(() => {
  const c = props.job?.cost_actual
  return typeof c === 'number' && c > 0 ? c : undefined
})

const relatedAssets = computed(() => props.assets.filter((a) => a.job_id === props.job?.id))

function fmtTime(s?: string) {
  if (!s) return '—'
  const d = new Date(s)
  return d.toLocaleString('zh-CN', { hour12: false })
}

function fmtParams() {
  const p = params.value
  const keys = Object.keys(p).filter((k) => k !== 'prompt')
  if (!keys.length) return '—'
  return keys
    .map((k) => `${k}: ${typeof p[k] === 'object' ? JSON.stringify(p[k]) : String(p[k])}`)
    .join(' · ')
}

function onCopyPrompt() {
  if (props.job) emit('copy', props.job.prompt || '')
}

function onDeleteRelated() {
  const ids = relatedAssets.value.map((a) => a.id)
  if (ids.length) emit('deleteAssets', ids)
}
</script>

<template>
  <Teleport to="body">
    <div v-if="job" class="fixed inset-0 z-[100] grid place-items-center p-3 sm:p-6">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm" @click="emit('close')" />

      <div class="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border border-line2 bg-ink-900 shadow-[0_40px_120px_-30px_rgba(0,0,0,.98)] overflow-hidden animate-pop">
        <!-- 头部 -->
        <div class="flex items-center gap-2.5 px-4 h-13 border-b border-line/70 shrink-0">
          <span class="w-8 h-8 rounded-lg grid place-items-center" :class="isVideo ? 'bg-aqua/15' : isDoc ? 'bg-ok/15' : 'bg-brand/15'">
            <VideoIcon v-if="isVideo" class="w-4 h-4 text-aqua" />
            <FileText v-else-if="isDoc" class="w-4 h-4 text-ok" />
            <ImageIcon v-else class="w-4 h-4 text-brand-soft" />
          </span>
          <div class="min-w-0">
            <p class="text-[13.5px] font-semibold truncate">{{ job.prompt || '未命名作品' }}</p>
            <p class="text-[10.5px] text-faint">
              {{ job.id }} · {{ PROVIDER_LABEL[job.provider] ?? job.provider }} · {{ job.model_name || job.model_id }}
            </p>
          </div>
          <button class="btn-icon w-8 h-8 ml-auto shrink-0" title="关闭" @click="emit('close')">
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- 内容 -->
        <div class="flex-1 min-h-0 overflow-y-auto">
          <!-- 预览 -->
          <div class="p-4 sm:p-6 pb-2">
            <div class="rounded-xl overflow-hidden bg-ink-950 border border-line/70 grid place-items-center">
              <video v-if="isVideo && previewUrl" :src="previewUrl" controls class="w-full max-h-[52vh] bg-black" :poster="job.thumb_url || undefined" />
              <img v-else-if="previewUrl" :src="previewUrl" class="w-full max-h-[56vh] object-contain" alt="" />
              <div v-else class="w-full h-48 flex flex-col items-center justify-center gap-2 text-faint">
                <Loader2 v-if="statusMeta && !['succeeded', 'failed', 'canceled', 'blocked'].includes(job.status)" class="w-6 h-6 animate-spin" />
                <FileText v-else-if="isDoc" class="w-8 h-8 text-ok/70" />
                <p class="text-[12px]">{{ statusMeta?.label ?? '生成中' }} · 无预览</p>
              </div>
            </div>
          </div>

          <!-- 信息 -->
          <div class="px-4 sm:px-6 pb-5 space-y-4">
            <div class="space-y-1.5">
              <p class="text-[11px] font-medium text-faint">提示词</p>
              <div class="relative rounded-lg bg-ink-850 border border-line/70 px-3 py-2.5 pr-9">
                <p class="text-[12.5px] text-txt leading-relaxed whitespace-pre-wrap break-all">{{ job.prompt || '—' }}</p>
                <button class="absolute top-2 right-2 btn-icon w-6 h-6" title="复制提示词" @click="onCopyPrompt">
                  <ClipboardCopy class="w-3.5 h-3.5" />
                </button>
              </div>
              <p v-if="job.negative_prompt" class="text-[11px] text-faint leading-relaxed">负面：{{ job.negative_prompt }}</p>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div class="rounded-lg bg-ink-850 border border-line/70 px-2.5 py-2">
                <p class="text-[10px] text-faint">状态</p>
                <p class="text-[12px] mt-0.5" :class="statusMeta?.tone">{{ statusMeta?.label }}</p>
              </div>
              <div class="rounded-lg bg-ink-850 border border-line/70 px-2.5 py-2">
                <p class="text-[10px] text-faint">生成参数</p>
                <p class="text-[11px] mt-0.5 text-muted truncate" :title="fmtParams()">{{ fmtParams() }}</p>
              </div>
              <div class="rounded-lg bg-ink-850 border border-line/70 px-2.5 py-2">
                <p class="text-[10px] text-faint">积分成本</p>
                <p class="text-[12px] mt-0.5 text-brand-soft">{{ cost !== undefined ? cost : '—' }}</p>
              </div>
              <div class="rounded-lg bg-ink-850 border border-line/70 px-2.5 py-2">
                <p class="text-[10px] text-faint">时长</p>
                <p class="text-[12px] mt-0.5">{{ duration !== undefined ? `${duration}s` : '—' }}</p>
              </div>
              <div class="rounded-lg bg-ink-850 border border-line/70 px-2.5 py-2">
                <p class="text-[10px] text-faint">关联资产</p>
                <p class="text-[12px] mt-0.5">{{ relatedAssets.length }} 个</p>
              </div>
              <div class="rounded-lg bg-ink-850 border border-line/70 px-2.5 py-2 col-span-2 sm:col-span-1">
                <p class="text-[10px] text-faint">创建时间</p>
                <p class="text-[11px] mt-0.5 text-muted">{{ fmtTime(job.created_at) }}</p>
              </div>
            </div>

            <p v-if="job.error_msg" class="text-[12px] text-bad bg-bad/10 border border-bad/30 rounded-lg px-3 py-2">{{ job.error_msg }}</p>
          </div>
        </div>

        <!-- 底部操作 -->
        <div class="flex items-center gap-2 px-4 py-3 border-t border-line/70 shrink-0 flex-wrap">
          <button v-if="isImage && previewUrl && job.status==='succeeded'" class="btn-ghost h-9 px-3 text-[12px] gap-1.5" @click="ui.openBoard(previewUrl)">制作拼贴 ↗</button>
          <button v-if="previewUrl" class="btn-ghost h-9 px-3 text-[12px] gap-1.5" @click="emit('download', previewUrl)">
            <Download class="w-3.5 h-3.5" />下载
          </button>
          <button class="btn-ghost h-9 px-3 text-[12px] gap-1.5" @click="emit('fav', job.id)">
            <Star class="w-3.5 h-3.5" />收藏
          </button>
          <button class="btn-ghost h-9 px-3 text-[12px] gap-1.5" @click="emit('copy', job.prompt || '')">
            <ClipboardCopy class="w-3.5 h-3.5" />复制提示词
          </button>
          <button class="btn-ghost h-9 px-3 text-[12px] gap-1.5" @click="emit('rework', job)">
            <Zap class="w-3.5 h-3.5" />再次创作
          </button>
          <button v-if="['failed', 'canceled', 'blocked'].includes(job.status)" class="btn-ghost h-9 px-3 text-[12px] gap-1.5" @click="emit('retry', job.id)">
            <RefreshCw class="w-3.5 h-3.5" />重试
          </button>
          <button
            v-if="relatedAssets.length"
            class="btn-ghost h-9 px-3 text-[12px] gap-1.5 hover:text-bad ml-auto"
            title="删除关联资产（任务记录由后端保留）"
            @click="onDeleteRelated"
          >
            <Trash2 class="w-3.5 h-3.5" />删除关联资产
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
