<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight, FileText, Image as ImageIcon, Play, Star, Video as VideoIcon, Wand2 } from 'lucide-vue-next'
import { EXAMPLES, KIND_LABEL, type ExampleItem } from '@/data/scenarios'
import type { TaskType } from '@/types'
import { useMeStore } from '@/stores/me'

const emit = defineEmits<{
  (e: 'apply', item: ExampleItem): void
}>()

const me = useMeStore()

const FAV_KEY = 'ai-studio-fav-examples'
const favs = ref<string[]>(loadFavs())
const filter = ref<'all' | TaskType>('all')

function loadFavs(): string[] {
  try {
    const raw = localStorage.getItem(FAV_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

const filtered = computed(() => {
  const list = filter.value === 'all' ? EXAMPLES : EXAMPLES.filter((e) => e.kind === filter.value)
  return list.slice(0, 14)
})

function isFav(id: string) {
  return favs.value.includes(id)
}

function toggleFav(id: string) {
  const on = !isFav(id)
  favs.value = on ? [...favs.value, id] : favs.value.filter((x) => x !== id)
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(favs.value))
  } catch {
    /* ignore */
  }
  if (on) me.recordFav()
}

const TABS: { key: 'all' | TaskType; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'image', label: '图像' },
  { key: 'video', label: '视频' },
  { key: 'doc', label: '文档' },
]

const KIND_ICON: Record<TaskType, unknown> = { image: ImageIcon, video: VideoIcon, doc: FileText }
const KIND_CLS: Record<TaskType, string> = {
  image: 'text-brand-soft border-brand/30 bg-brand/15',
  video: 'text-aqua border-aqua/30 bg-aqua/15',
  doc: 'text-ok border-ok/30 bg-ok/15',
}
</script>

<template>
  <section id="templates" class="relative px-4 md:px-8 mt-14">
    <div class="max-w-[1400px] mx-auto">
      <div class="flex items-end justify-between mb-5">
        <div>
          <p class="section-title mb-1.5">Featured Templates</p>
          <h2 class="text-[22px] md:text-[26px] font-bold tracking-tight text-txt">精选模板</h2>
        </div>
        <div class="flex items-center gap-1.5">
          <button
            v-for="t in TABS"
            :key="t.key"
            class="h-7 px-2.5 rounded-lg text-[12px] border transition-colors"
            :class="
              filter === t.key
                ? 'border-brand/50 bg-brand/15 text-brand-soft'
                : 'border-line/80 text-faint hover:text-muted hover:border-line2'
            "
            @click="filter = t.key"
          >
            {{ t.label }}
          </button>
        </div>
      </div>

      <div class="flex gap-3 overflow-x-auto scrollbar-none pb-2 -mx-1 px-1">
        <div
          v-for="e in filtered"
          :key="e.id"
          class="group relative shrink-0 w-[248px] rounded-2xl border border-line/80 bg-ink-900 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/60 hover:shadow-[0_18px_44px_-24px_rgba(124,92,255,.85)]"
        >
          <!-- 预览 -->
          <div class="relative aspect-[4/3] overflow-hidden">
            <img
              v-if="e.thumb"
              :src="e.thumb"
              :alt="e.template.title"
              class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
            />
            <div v-else class="w-full h-full bg-ink-800 px-3 py-3 flex flex-col gap-1.5">
              <div class="flex items-center gap-1.5">
                <span class="w-5 h-5 rounded grid place-items-center bg-ok/15 border border-ok/25">
                  <FileText class="w-3 h-3 text-ok" />
                </span>
                <span class="text-[9.5px] text-ok">文档示例</span>
                <span class="ml-auto text-[8.5px] text-faint border border-line2/70 rounded px-1">MD</span>
              </div>
              <p class="text-[12px] font-medium leading-snug line-clamp-1">{{ e.template.title }}</p>
              <div class="space-y-1.5">
                <div class="h-1.5 rounded-full bg-line2/70" />
                <div class="h-1.5 rounded-full bg-line2/60 w-[86%]" />
                <div class="h-1.5 rounded-full bg-line2/50 w-[92%]" />
                <div class="h-1.5 rounded-full bg-line2/40 w-[64%]" />
                <div class="h-1.5 rounded-full bg-line2/30 w-[78%]" />
              </div>
            </div>

            <span class="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-ink-900/95 to-transparent pointer-events-none" />
            <span class="absolute top-2 left-2 inline-flex items-center gap-1 h-[20px] px-1.5 rounded border text-[10px]" :class="KIND_CLS[e.kind]">
              <component :is="KIND_ICON[e.kind]" class="w-2.5 h-2.5" />
              {{ KIND_LABEL[e.kind] }}
            </span>

            <!-- 收藏 -->
            <button
              class="absolute top-2 right-2 z-10 w-6 h-6 rounded-full grid place-items-center border transition-all"
              :class="
                isFav(e.id)
                  ? 'bg-warn/20 border-warn/60 text-warn'
                  : 'bg-black/45 border-white/15 text-white/70 hover:text-warn hover:border-warn/50'
              "
              :title="isFav(e.id) ? '取消收藏' : '收藏这个模板'"
              @click="toggleFav(e.id)"
            >
              <Star class="w-3.5 h-3.5" :fill="isFav(e.id) ? 'currentColor' : 'none'" />
            </button>

            <span v-if="e.kind === 'video'" class="absolute inset-0 grid place-items-center pointer-events-none">
              <span class="w-9 h-9 rounded-full bg-black/45 border border-white/25 grid place-items-center">
                <Play class="w-3.5 h-3.5 text-white translate-x-[1px]" />
              </span>
            </span>
          </div>

          <!-- 信息与操作 -->
          <div class="px-3 py-2.5">
            <div class="flex items-center gap-1.5 min-w-0">
              <span class="text-[11px] shrink-0">{{ e.scenarioEmoji }}</span>
              <span class="text-[12.5px] font-medium truncate">{{ e.template.title }}</span>
            </div>
            <p v-if="e.template.note" class="mt-1 text-[11px] text-faint line-clamp-1">{{ e.template.note }}</p>

            <button
              class="mt-2.5 w-full h-8 rounded-lg border border-brand/40 bg-brand/10 text-brand-soft text-[12px] flex items-center justify-center gap-1.5 hover:bg-brand/20 transition-colors"
              @click="emit('apply', e)"
            >
              <Wand2 class="w-3.5 h-3.5" />一键套用
            </button>
          </div>
        </div>

        <!-- 更多 -->
        <button
          class="shrink-0 w-[180px] rounded-2xl border border-dashed border-line2/70 bg-ink-900/40 flex flex-col items-center justify-center gap-2 text-muted hover:text-txt hover:border-brand/50 transition-colors"
          @click="emit('apply', filtered[0] ?? EXAMPLES[0])"
        >
          <span class="text-[20px]">+</span>
          <span class="text-[12px]">查看更多模板</span>
          <ArrowRight class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  </section>
</template>
