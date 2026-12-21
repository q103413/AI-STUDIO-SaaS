<script setup lang="ts">
import { ref } from 'vue'
import { ArrowRight, LayoutGrid, Sparkles } from 'lucide-vue-next'
import { EXAMPLES, SCENARIOS } from '@/data/scenarios'

const props = withDefaults(defineProps<{ activeId?: string }>(), { activeId: '' })

const emit = defineEmits<{
  (e: 'activate', id: string): void
  (e: 'preview', id: string): void
  /** 打开示例库，带上场景 id（空串表示看全部） */
  (e: 'open', sceneId: string): void
}>()

const rail = ref<HTMLDivElement | null>(null)

/** 点场景卡片 = 切到大图 + 打开该场景的示例库 */
function pick(id: string) {
  emit('activate', id)
  emit('open', id)
}

function scrollBy(dir: 1 | -1) {
  rail.value?.scrollBy({ left: dir * 320, behavior: 'smooth' })
}
</script>

<template>
  <div class="relative px-5 pt-3.5 pb-2 border-b border-line/60 bg-ink-900/25">
    <div class="flex items-center gap-2 mb-2">
      <Sparkles class="w-3.5 h-3.5 text-brand-soft" />
      <span class="section-title">场景库</span>
      <span class="text-[11px] text-faint">点开挑示例，自动配好模型 / 比例 / 提示词</span>
      <div class="ml-auto flex items-center gap-1">
        <button
          class="h-6 px-2 rounded-md border border-brand/35 bg-brand/10 text-[11px] text-brand-soft flex items-center gap-1 hover:bg-brand/20 transition-colors"
          @click="emit('open', '')"
        >
          <LayoutGrid class="w-3 h-3" />全部 {{ EXAMPLES.length }} 个示例
        </button>
        <button class="btn-icon w-6 h-6" title="向左" @click="scrollBy(-1)">
          <ArrowRight class="w-3.5 h-3.5 rotate-180" />
        </button>
        <button class="btn-icon w-6 h-6" title="向右" @click="scrollBy(1)">
          <ArrowRight class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <div ref="rail" class="flex gap-2 overflow-x-auto pb-1 scenario-rail">
      <button
        v-for="s in SCENARIOS"
        :key="s.id"
        class="scenario-chip group relative shrink-0 w-[132px] h-[64px] rounded-xl border bg-ink-800/60 overflow-hidden text-left px-2.5 py-2 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-[0_10px_28px_-16px_rgba(124,92,255,.9)]"
        :class="
          s.id === props.activeId
            ? 'border-brand/70 shadow-[0_0_0_1px_rgba(124,92,255,.55)] bg-ink-750/70'
            : 'border-line/80'
        "
        @click="pick(s.id)"
        @mouseenter="emit('preview', s.id)"
        @mouseleave="emit('preview', '')"
      >
        <span class="absolute inset-0 bg-gradient-to-br opacity-70 pointer-events-none" :class="s.accent" />
        <span class="relative flex items-center gap-1.5">
          <span class="text-[15px] leading-none">{{ s.emoji }}</span>
          <span class="text-[12px] font-medium">{{ s.name }}</span>
          <span class="ml-auto text-[9px] text-faint">{{ s.templates.length }}</span>
        </span>
        <span class="relative block text-[10px] text-faint mt-1 truncate">{{ s.tagline }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.scenario-rail::-webkit-scrollbar {
  height: 4px;
}
</style>
