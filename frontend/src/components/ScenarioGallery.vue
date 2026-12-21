<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight, FileText, ImageIcon, Sparkles, Video, X } from 'lucide-vue-next'
import { SCENARIOS, type Scenario, type ScenarioTemplate } from '@/data/scenarios'
import type { TaskType } from '@/types'

const props = withDefaults(defineProps<{ activeId?: string }>(), { activeId: '' })

const emit = defineEmits<{
  (e: 'apply', payload: { scenario: Scenario; template: ScenarioTemplate; kind: TaskType }): void
  (e: 'activate', id: string): void
  (e: 'preview', id: string): void
}>()

const open = ref<Scenario | null>(null)
const rail = ref<HTMLDivElement | null>(null)

const KIND_META: Record<TaskType, { label: string; icon: unknown; cls: string }> = {
  image: { label: '图像', icon: ImageIcon, cls: 'text-brand-soft border-brand/30 bg-brand/10' },
  video: { label: '视频', icon: Video, cls: 'text-aqua border-aqua/30 bg-aqua/10' },
  doc: { label: '文档', icon: FileText, cls: 'text-ok border-ok/30 bg-ok/10' },
}

const templates = computed(() => open.value?.templates ?? [])

function kindOf(t: ScenarioTemplate): TaskType {
  return t.kind ?? open.value?.kind ?? 'image'
}

function pick(s: Scenario) {
  open.value = s
  emit('activate', s.id)
}

/** 顶部大图的「查看模板」直接打开对应场景 */
function openScene(id: string) {
  const s = SCENARIOS.find((x) => x.id === id)
  if (s) open.value = s
}

defineExpose({ openScene })

function use(t: ScenarioTemplate) {
  if (!open.value) return
  emit('apply', { scenario: open.value, template: t, kind: kindOf(t) })
  open.value = null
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
      <span class="text-[11px] text-faint">点开选模板，自动配好模型 / 比例 / 提示词</span>
      <div class="ml-auto flex items-center gap-1">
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
        @click="pick(s)"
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

    <!-- 模板浮层 -->
    <Teleport to="body">
      <div v-if="open" class="fixed inset-0 z-50 flex items-center justify-center p-6">
        <div class="absolute inset-0 bg-black/65 backdrop-blur-sm animate-fade-in" @click="open = null" />
        <div
          class="relative w-full max-w-[720px] max-h-[82vh] flex flex-col rounded-2xl border border-line2/70 bg-ink-850/95 shadow-[0_40px_120px_-40px_rgba(0,0,0,.9)] animate-pop"
        >
          <div class="flex items-center gap-2.5 px-5 py-3.5 border-b border-line/70">
            <span class="text-[20px]">{{ open.emoji }}</span>
            <div class="leading-tight">
              <p class="text-[14px] font-medium">{{ open.name }}场景</p>
              <p class="text-[11px] text-faint">{{ open.tagline }}</p>
            </div>
            <button class="ml-auto btn-icon" @click="open = null"><X class="w-4 h-4" /></button>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto p-4 flex flex-col gap-2.5">
            <button
              v-for="t in templates"
              :key="t.title"
              class="group text-left rounded-xl border border-line/80 bg-ink-800/60 px-3.5 py-3 transition-all hover:border-brand/50 hover:bg-ink-750/70"
              @click="use(t)"
            >
              <div class="flex items-center gap-2">
                <span class="chip" :class="KIND_META[kindOf(t)].cls">
                  <component :is="KIND_META[kindOf(t)].icon" class="w-3 h-3" />
                  {{ KIND_META[kindOf(t)].label }}
                </span>
                <span class="text-[13px] font-medium">{{ t.title }}</span>
                <span v-if="t.ratio" class="text-[10px] text-faint">{{ t.ratio }}</span>
                <span class="ml-auto text-[11px] text-brand-soft opacity-0 group-hover:opacity-100 transition-opacity">
                  套用 →
                </span>
              </div>
              <p class="text-[11.5px] text-muted leading-relaxed mt-1.5 line-clamp-2">{{ t.prompt }}</p>
              <p v-if="t.note" class="text-[10.5px] text-faint mt-1">{{ t.note }}</p>
            </button>
          </div>

          <div class="px-5 py-2.5 border-t border-line/70 text-[10.5px] text-faint">
            套用后会自动切到对应模型（未配 Key 时回落到本地模拟），提示词可直接改。
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.scenario-rail::-webkit-scrollbar {
  height: 4px;
}
</style>
