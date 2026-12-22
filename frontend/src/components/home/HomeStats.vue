<script setup lang="ts">
import { computed } from 'vue'
import { Clock, Coins, FileText, Image as ImageIcon, Video as VideoIcon, Sparkles } from 'lucide-vue-next'
import type { Job } from '@/types'

const props = defineProps<{
  total: number
  images: number
  videos: number
  docs: number
  balance: number
  jobs: Job[]
  loading: boolean
}>()

const recent = computed(() =>
  [...props.jobs]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 3),
)

function relTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60000)
  if (m < 1) return '刚刚'
  if (m < 60) return `${m} 分钟前`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} 小时前`
  return `${Math.floor(h / 24)} 天前`
}

const METRICS = computed(() => [
  { key: 'total', label: '作品总数', value: props.total, icon: Sparkles, cls: 'text-brand-soft' },
  { key: 'image', label: '图片', value: props.images, icon: ImageIcon, cls: 'text-brand-soft' },
  { key: 'video', label: '视频', value: props.videos, icon: VideoIcon, cls: 'text-aqua' },
  { key: 'doc', label: '文档', value: props.docs, icon: FileText, cls: 'text-ok' },
  { key: 'points', label: '积分余额', value: props.balance, icon: Coins, cls: 'text-warn' },
])

const TYPE_ICON: Record<string, unknown> = { image: ImageIcon, video: VideoIcon, doc: FileText }
const TYPE_CLS: Record<string, string> = {
  image: 'text-brand-soft border-brand/30 bg-brand/15',
  video: 'text-aqua border-aqua/30 bg-aqua/15',
  doc: 'text-ok border-ok/30 bg-ok/15',
}
</script>

<template>
  <section class="relative px-4 md:px-8 mt-12">
    <div class="max-w-[1400px] mx-auto">
      <div class="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div
          v-for="m in METRICS"
          :key="m.key"
          class="card-surface rounded-2xl px-4 py-4 flex flex-col gap-2"
        >
          <div class="flex items-center gap-2">
            <component :is="m.icon" class="w-4 h-4" :class="m.cls" />
            <span class="text-[11.5px] text-faint">{{ m.label }}</span>
          </div>
          <p class="text-[26px] md:text-[30px] font-bold leading-none tabular-nums" :class="m.cls">
            {{ m.value.toLocaleString() }}
          </p>
        </div>
      </div>

      <!-- 最近使用 -->
      <div class="mt-4 rounded-2xl border border-line/70 bg-ink-900/60 px-4 py-3 flex flex-col md:flex-row md:items-center gap-3">
        <div class="flex items-center gap-2 shrink-0">
          <Clock class="w-4 h-4 text-faint" />
          <span class="text-[12px] text-faint">最近使用</span>
        </div>

        <div v-if="loading" class="flex-1 flex items-center gap-2">
          <div class="h-2 w-1/3 rounded-full skeleton" />
          <div class="h-2 w-1/4 rounded-full skeleton" />
        </div>
        <div v-else-if="recent.length" class="flex-1 flex flex-col md:flex-row md:items-center gap-2 md:gap-5 min-w-0">
          <div v-for="j in recent" :key="j.id" class="flex items-center gap-2 min-w-0">
            <span class="w-6 h-6 rounded-md grid place-items-center border shrink-0" :class="TYPE_CLS[j.task_type] ?? ''">
              <component :is="TYPE_ICON[j.task_type] ?? ImageIcon" class="w-3 h-3" />
            </span>
            <p class="text-[11.5px] text-muted truncate max-w-[180px]" :title="j.prompt">{{ j.prompt }}</p>
            <span class="text-[10.5px] text-faint shrink-0 tabular-nums">{{ relTime(j.created_at) }}</span>
          </div>
        </div>
        <p v-else class="flex-1 text-[12px] text-faint">还没有创作记录，点击上方「开始创作」生成你的第一件作品</p>
      </div>
    </div>
  </section>
</template>
