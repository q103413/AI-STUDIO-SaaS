<script setup lang="ts">
import { computed } from 'vue'
import { Clock, FileText, Play, Star } from 'lucide-vue-next'
import type { Job } from '@/types'
import { PROVIDER_LABEL, STATUS_META } from '@/stores/workbench'

const props = defineProps<{ job: Job; fav: boolean }>()
const emit = defineEmits<{
  (e: 'open', job: Job): void
  (e: 'fav', id: string): void
}>()

const isVideo = computed(() => props.job.task_type === 'video')
const isDoc = computed(() => props.job.task_type === 'doc')

const cover = computed(() => props.job.thumb_url || props.job.result_url || props.job.result_urls[0] || '')

const duration = computed(() => {
  try {
    const p = props.job.params_json ? JSON.parse(props.job.params_json) : {}
    const d = p.duration
    return typeof d === 'number' ? d : undefined
  } catch {
    return undefined
  }
})

const statusMeta = computed(() => STATUS_META[props.job.status])

function fmtTime(s?: string) {
  if (!s) return ''
  const d = new Date(s)
  return d.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
}
</script>

<template>
  <div
    class="group relative mb-4 break-inside-avoid rounded-xl overflow-hidden border border-line/70 bg-ink-900 cursor-pointer animate-fade-up"
    @click="emit('open', job)"
  >
    <!-- 图片 / 视频封面 -->
    <div class="relative">
      <img v-if="cover && !isDoc" :src="cover" class="w-full block" loading="lazy" alt="" />
      <!-- 视频遮罩 -->
      <div v-if="isVideo" class="absolute inset-0 flex items-center justify-center">
        <span class="w-12 h-12 rounded-full bg-black/55 backdrop-blur grid place-items-center border border-white/25">
          <Play class="w-5 h-5 text-white ml-0.5" />
        </span>
        <span v-if="duration" class="absolute bottom-2 right-2 text-[10px] px-1.5 py-0.5 rounded bg-black/70 text-white">
          {{ duration }}s
        </span>
      </div>
      <!-- 文档封面 -->
      <div
        v-if="isDoc"
        class="w-full aspect-[4/3] flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-ok/15 via-ink-800 to-ink-850"
      >
        <FileText class="w-10 h-10 text-ok/80" />
        <p class="text-[12px] text-muted px-4 text-center line-clamp-2">{{ job.prompt || '文档' }}</p>
      </div>
    </div>

    <!-- hover 信息层 -->
    <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition flex flex-col justify-end p-3">
      <p class="text-[12.5px] font-medium text-white leading-snug line-clamp-2">{{ job.prompt || '未命名作品' }}</p>
      <div class="flex items-center justify-between mt-1.5">
        <span class="text-[10px] text-white/70">{{ PROVIDER_LABEL[job.provider] ?? job.provider }} · {{ fmtTime(job.created_at) }}</span>
        <button
          class="w-7 h-7 rounded-lg bg-white/15 hover:bg-white/25 grid place-items-center transition"
          title="收藏"
          @click.stop="emit('fav', job.id)"
        >
          <Star class="w-3.5 h-3.5" :class="fav ? 'fill-warn text-warn' : 'text-white'" />
        </button>
      </div>
    </div>

    <!-- 状态角标 -->
    <span
      v-if="statusMeta && job.status !== 'succeeded'"
      class="absolute top-2 left-2 text-[9.5px] px-1.5 py-0.5 rounded flex items-center gap-1"
      :class="statusMeta.tone"
    >
      {{ statusMeta.label }}
    </span>
  </div>
</template>
