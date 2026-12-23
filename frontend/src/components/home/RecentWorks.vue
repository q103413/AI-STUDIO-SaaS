<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight, FileText, Image as ImageIcon, Play, Sparkles, Video as VideoIcon } from 'lucide-vue-next'
import type { Job, LightboxItem } from '@/types'
import Lightbox from '@/components/Lightbox.vue'

const props = defineProps<{ jobs: Job[]; loading: boolean }>()
const emit = defineEmits<{ (e: 'continue'): void; (e:'restore', job:Job):void }>()

const succeeded = computed(() =>
  props.jobs
    .filter((j) => j.status === 'succeeded' && (j.result_url || j.result_urls?.length))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 12),
)

const lightboxOpen = ref(false)
const lightboxIndex = ref(0)
const lightboxItems = ref<LightboxItem[]>([])

function mediaTypeOf(url: string): 'image' | 'video' {
  return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url) ? 'video' : 'image'
}

function preview(job: Job) {
  const items: LightboxItem[] = succeeded.value
    .filter((j) => j.task_type !== 'doc')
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

function shortText(s: string, max = 40) {
  const t = s.replace(/\s+/g, ' ').trim()
  return t.length > max ? `${t.slice(0, max)}…` : t
}

function openDoc(job: Job) {
  if (job.result_url) window.open(job.result_url, '_blank', 'noopener')
}

function onClick(job: Job) {
  if (job.task_type === 'doc') openDoc(job)
  else preview(job)
}
</script>

<template>
  <section class="relative my-8">
    <div class="max-w-[1400px] mx-auto">
      <div class="flex items-end justify-between mb-5">
        <div>
          <p class="section-title mb-1.5">Recent Works</p>
          <h2 class="text-[22px] md:text-[26px] font-bold tracking-tight text-txt">最近创作</h2>
        </div>
        <button class="btn-ghost h-9 px-3 text-[12.5px]" @click="emit('continue')">
          进入工作台继续
          <ArrowRight class="w-4 h-4" />
        </button>
      </div>

      <div v-if="loading" class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        <div v-for="i in 8" :key="i" class="aspect-[4/3] rounded-2xl skeleton" />
      </div>

      <div v-else-if="succeeded.length" class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
        <div
          v-for="j in succeeded"
          :key="j.id"
          class="group relative aspect-[4/3] rounded-2xl overflow-hidden border border-line/80 bg-ink-900 cursor-pointer"
          @click="onClick(j)"
        >
          <!-- 图像 / 视频封面 -->
          <template v-if="j.task_type !== 'doc'">
            <img
              :src="j.thumb_url || j.result_url"
              class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
              alt=""
              loading="lazy"
            />
            <span
              v-if="j.task_type === 'video'"
              class="absolute inset-0 grid place-items-center bg-black/20"
            >
              <span class="w-11 h-11 rounded-full bg-black/50 border border-white/30 grid place-items-center">
                <Play class="w-4 h-4 text-white translate-x-[1px]" />
              </span>
            </span>
          </template>

          <!-- 文档封面 -->
          <div v-else class="w-full h-full bg-ink-800 px-3 py-3 flex flex-col">
            <div class="flex items-center gap-1.5">
              <span class="w-5 h-5 rounded grid place-items-center bg-ok/15 border border-ok/25">
                <FileText class="w-3 h-3 text-ok" />
              </span>
              <span class="text-[10px] text-ok">文档</span>
              <span class="ml-auto text-[8.5px] text-faint border border-line2/70 rounded px-1">MD</span>
            </div>
            <p class="mt-2 text-[13px] font-medium leading-snug line-clamp-2">{{ j.prompt }}</p>
            <div class="mt-auto space-y-1.5">
              <div class="h-1.5 rounded-full bg-line2/60" />
              <div class="h-1.5 rounded-full bg-line2/50 w-[82%]" />
              <div class="h-1.5 rounded-full bg-line2/40 w-[64%]" />
            </div>
          </div>

          <!-- 类型徽标 + 遮罩 -->
          <span class="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-ink-950/95 to-transparent pointer-events-none" />
          <span
            class="absolute top-2 left-2 w-6 h-6 rounded-md grid place-items-center border"
            :class="
              j.task_type === 'video'
                ? 'text-aqua border-aqua/30 bg-aqua/15'
                : j.task_type === 'doc'
                  ? 'text-ok border-ok/30 bg-ok/15'
                  : 'text-brand-soft border-brand/30 bg-brand/15'
            "
          >
            <component :is="j.task_type === 'video' ? VideoIcon : j.task_type === 'doc' ? FileText : ImageIcon" class="w-3 h-3" />
          </span>

          <button class="absolute top-2 right-2 text-xs text-white px-3 py-1.5 rounded-full bg-black/65 hover:bg-brand/80" @click.stop="emit('restore',j)">复用提示词</button>
          <div class="absolute left-2.5 bottom-2 right-2.5 min-w-0">
            <p class="text-[11px] text-txt/90 truncate">{{ shortText(j.prompt) }}</p>
            <p class="text-[10px] text-faint mt-0.5">{{ j.model_name ?? j.model_id }}</p>
          </div>
        </div>
      </div>

      <!-- 空态 -->
      <div v-else class="rounded-2xl border border-line/70 bg-ink-900/50 px-6 py-12 flex flex-col items-center gap-3 text-center">
        <div class="w-12 h-12 rounded-2xl bg-brand/10 border border-brand/25 grid place-items-center">
          <Sparkles class="w-5 h-5 text-brand-soft" />
        </div>
        <p class="text-[14px] font-medium text-txt">还没有作品</p>
        <p class="text-[12px] text-faint max-w-[340px] leading-relaxed">
          套用场景模板或写一句提示词，生成的第一张图 / 视频 / 文档就会出现在这里。
        </p>
        <button class="btn-primary h-10 px-4 text-[13px] mt-1" @click="emit('continue')">
          <Sparkles class="w-4 h-4" />开始创作
        </button>
      </div>
    </div>

    <Lightbox v-model:open="lightboxOpen" v-model:index="lightboxIndex" :items="lightboxItems" />
  </section>
</template>
