<script setup lang="ts">
import {copyText} from '@/copyText'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  ImageIcon,
  Sparkles,
  Video as VideoIcon,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-vue-next'
import type { LightboxItem } from '@/types'
import { useUiStore } from '@/stores/ui'

const props = defineProps<{
  open: boolean
  items: LightboxItem[]
  index: number
}>()

const emit = defineEmits<{
  (e: 'update:open', v: boolean): void
  (e: 'update:index', v: number): void
  (e: 'useRef', url: string): void
}>()

const ui = useUiStore()
const zoomed = ref(false)
const failed = ref(false)

const current = computed<LightboxItem | null>(() => props.items[props.index] ?? null)
const hasPrev = computed(() => props.items.length > 1)
const counter = computed(() => `${props.index + 1} / ${props.items.length}`)

function close() {
  zoomed.value = false
  emit('update:open', false)
}

function go(step: number) {
  if (!props.items.length) return
  zoomed.value = false
  failed.value = false
  const n = props.items.length
  emit('update:index', (props.index + step + n) % n)
}

function jump(i: number) {
  zoomed.value = false
  failed.value = false
  emit('update:index', i)
}

async function copyLink() {
  if (!current.value) return
  try {
    await copyText(current.value.url)
    ui.ok('链接已复制')
  } catch {
    ui.err('复制失败')
  }
}

function useRef() {
  if (!current.value) return
  if(current.value.type==='video' && !current.value.poster){ui.info('视频没有可用封面');return}
  emit('useRef', current.value.type==='video'?current.value.poster!:current.value.url)
}

function onKey(e: KeyboardEvent) {
  if (!props.open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    close()
  } else if (e.key === 'ArrowLeft') {
    e.preventDefault()
    go(-1)
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    go(1)
  } else if (e.key === ' ') {
    const tag = (e.target as HTMLElement | null)?.tagName
    if (tag === 'VIDEO' || tag === 'BUTTON' || tag === 'INPUT') return
    e.preventDefault()
    zoomed.value = !zoomed.value
  }
}

watch(
  () => props.index,
  () => {
    zoomed.value = false
    failed.value = false
  },
)

watch(
  () => props.open,
  (open) => {
    if (!open) {
      zoomed.value = false
      failed.value = false
    }
  },
)

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div v-if="props.open && current" class="fixed inset-0 z-[100] flex flex-col bg-black/90 backdrop-blur-sm">
      <!-- 顶栏 -->
      <div class="relative z-10 flex items-center gap-3 px-4 md:px-6 h-14 shrink-0">
        <span class="w-8 h-8 rounded-lg border grid place-items-center shrink-0"
          :class="current.type === 'video' ? 'text-aqua bg-aqua/15 border-aqua/30' : 'text-brand-soft bg-brand/15 border-brand/30'"
        >
          <component :is="current.type === 'video' ? VideoIcon : ImageIcon" class="w-4 h-4" />
        </span>
        <div class="min-w-0">
          <p class="text-[13px] font-medium truncate">{{ current.title || (current.type === 'video' ? '视频预览' : '图片预览') }}</p>
          <p class="text-[10.5px] text-faint">← → 切换 · 空格缩放 · Esc 关闭</p>
        </div>
        <span class="ml-2 chip tabular-nums shrink-0">{{ counter }}</span>
        <button class="ml-auto btn-icon" title="关闭 (Esc)" @click="close">
          <X class="w-4.5 h-4.5" />
        </button>
      </div>

      <!-- 媒体区 -->
      <div class="relative flex-1 min-h-0 flex items-center justify-center px-4 md:px-16 select-none">
        <button
          v-if="hasPrev"
          class="absolute left-2 md:left-5 z-10 w-10 h-10 rounded-full border border-white/15 bg-black/50 text-white/80 hover:text-white hover:bg-black/70 grid place-items-center transition"
          title="上一个 (←)"
          @click="go(-1)"
        >
          <ChevronLeft class="w-5 h-5" />
        </button>

        <template v-if="!failed">
          <video
            v-if="current.type === 'video'"
            :key="current.id"
            :src="current.url"
            :poster="current.poster"
            class="max-w-full max-h-full rounded-xl shadow-[0_40px_120px_-30px_rgba(0,0,0,1)]"
            controls
            autoplay
            playsinline
          />
          <img
            v-else
            :key="current.id"
            :src="current.url"
            :alt="current.title || '大图预览'"
            class="max-w-full max-h-full rounded-xl shadow-[0_40px_120px_-30px_rgba(0,0,0,1)] transition-transform duration-300 cursor-zoom-in"
            :class="zoomed ? 'scale-[1.6] cursor-zoom-out' : 'scale-100'"
            @click="zoomed = !zoomed"
            @error="failed = true"
          />
        </template>
        <div v-else class="flex flex-col items-center gap-2 text-center">
          <ImageIcon class="w-8 h-8 text-faint" />
          <p class="text-[13px] text-muted">原文件打不开</p>
          <a :href="current.url" target="_blank" class="btn-ghost h-8 px-3 text-[12px]">在新窗口打开</a>
        </div>

        <button
          v-if="hasPrev"
          class="absolute right-2 md:right-5 z-10 w-10 h-10 rounded-full border border-white/15 bg-black/50 text-white/80 hover:text-white hover:bg-black/70 grid place-items-center transition"
          title="下一个 (→)"
          @click="go(1)"
        >
          <ChevronRight class="w-5 h-5" />
        </button>
      </div>

      <!-- 底部信息与操作 -->
      <div class="relative z-10 shrink-0 px-4 md:px-6 py-3 border-t border-white/10 bg-ink-950/80">
        <div class="flex items-center gap-2 flex-wrap">
          <p v-if="current.prompt" class="text-[12px] text-muted leading-relaxed line-clamp-2 flex-1 min-w-[200px]" :title="current.prompt">
            <Sparkles class="w-3 h-3 text-brand-soft inline mr-1 -mt-0.5" />{{ current.prompt }}
          </p>
          <span v-else class="flex-1" />

          <div class="flex items-center gap-1.5 shrink-0">
            <button
              v-if="current.type === 'image'"
              class="btn-ghost h-8 px-2.5 text-[11.5px]"
              :title="zoomed ? '还原 (空格)' : '放大 (空格)'"
              @click="zoomed = !zoomed"
            >
              <component :is="zoomed ? ZoomOut : ZoomIn" class="w-3.5 h-3.5" />{{ zoomed ? '还原' : '放大' }}
            </button>
            <button class="btn-ghost h-8 px-2.5 text-[11.5px]" @click="useRef">
              <Wand2 class="w-3.5 h-3.5" />用作参考
            </button>
            <a :href="current.url" download target="_blank" class="btn-ghost h-8 px-2.5 text-[11.5px]">
              <Download class="w-3.5 h-3.5" />下载
            </a>
            <button class="btn-ghost h-8 px-2.5 text-[11.5px]" @click="copyLink">
              <Copy class="w-3.5 h-3.5" />复制链接
            </button>
            <a :href="current.url" target="_blank" class="btn-ghost h-8 px-2.5 text-[11.5px]">
              <ExternalLink class="w-3.5 h-3.5" />原图
            </a>
          </div>
        </div>

        <!-- 缩略图胶片条 -->
        <div v-if="props.items.length > 1" class="mt-2.5 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          <button
            v-for="(it, i) in props.items"
            :key="it.id"
            class="relative w-14 h-10 rounded-md overflow-hidden border shrink-0 transition-all"
            :class="i === props.index ? 'border-brand opacity-100 scale-[1.04]' : 'border-white/10 opacity-60 hover:opacity-100'"
            @click="jump(i)"
          >
            <img
              v-if="it.type === 'image'"
              :src="it.url"
              class="w-full h-full object-cover"
              alt=""
            />
            <video v-else :src="it.url" :poster="it.poster" class="w-full h-full object-cover pointer-events-none" muted preload="metadata" />
            <span v-if="it.type === 'video'" class="absolute inset-0 grid place-items-center bg-black/30">
              <VideoIcon class="w-3.5 h-3.5 text-white" />
            </span>
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>
