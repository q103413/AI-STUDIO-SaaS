<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, FileText, Image as ImageIcon, Play, Video } from 'lucide-vue-next'
import { SCENARIOS, scenarioById } from '@/data/scenarios'
import { heroImage, heroMeta } from '@/data/heroes'
import type { TaskType } from '@/types'

const props = defineProps<{ sceneId: string }>()

const emit = defineEmits<{
  (e: 'select', id: string): void
  (e: 'apply', id: string): void
  (e: 'open-templates', id: string): void
}>()

const scene = computed(() => scenarioById(props.sceneId) ?? SCENARIOS[0])
const meta = computed(() => heroMeta(scene.value.id, { name: scene.value.name, tagline: scene.value.tagline }))
const firstTemplate = computed(() => scene.value.templates[0])
const extraTemplates = computed(() => scene.value.templates.slice(1, 4))

const KIND_META: Record<TaskType, { label: string; icon: unknown }> = {
  image: { label: '图像', icon: ImageIcon },
  video: { label: '视频', icon: Video },
  doc: { label: '文档', icon: FileText },
}
</script>

<template>
  <section
    class="relative mx-3 mt-3 shrink-0 overflow-hidden rounded-2xl border border-line2/70 bg-ink-900 shadow-lift ring-1 ring-inset ring-white/5"
    aria-label="场景主视觉"
  >
    <!-- 场景主图：切换场景时淡入放大 -->
    <div class="absolute inset-0 overflow-hidden bg-ink-950">
      <img
        :key="scene.id"
        :src="heroImage(scene.id)"
        class="hero-shot absolute inset-0 w-full h-full object-cover object-right"
        alt=""
        draggable="false"
      />
      <!-- 光效：斜向光束 + 漂浮光点（纯装饰，不拦截点击） -->
      <div class="hero-beam pointer-events-none" />
      <div class="hero-spark pointer-events-none" style="left: 64%; top: 24%; animation-delay: 0s" />
      <div class="hero-spark pointer-events-none" style="left: 80%; top: 62%; animation-delay: 1.5s" />
      <div class="hero-spark pointer-events-none" style="left: 52%; top: 74%; animation-delay: 2.8s" />
    </div>
    <!-- 可读性遮罩：左侧压暗，右侧保留主体 -->
    <div class="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/70 to-transparent pointer-events-none" />
    <div class="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-transparent to-transparent pointer-events-none" />
    <!-- 场景色氛围光 -->
    <div class="absolute inset-0 opacity-20 pointer-events-none bg-gradient-to-br" :class="scene.accent" />

    <div class="relative flex flex-col h-[222px] max-md:h-[182px]">
      <div class="flex-1 min-h-0 flex items-start gap-3 px-4 pt-3 md:px-5 md:pt-3.5">
        <div class="min-w-0 w-full md:max-w-[66%] 2xl:max-w-[58%]">
          <!-- 徽标行 -->
          <div class="flex items-center gap-1.5 flex-wrap">
            <span
              class="inline-flex items-center gap-1 h-[20px] pl-1.5 pr-2 rounded-full border border-warn/45 bg-ink-950/70 text-[10.5px] font-medium text-warn max-w-full truncate"
            >
              <span class="w-1 h-1 rounded-full bg-warn" />
              AI 场景工作流 · 参数已配好 · 提示词可改
            </span>
            <span
              class="inline-flex items-center gap-1 h-[20px] px-1.5 rounded-full border border-white/10 bg-ink-950/60 text-[10px] text-muted"
            >
              <component :is="KIND_META[scene.kind].icon" class="w-2.5 h-2.5" />
              {{ KIND_META[scene.kind].label }}
            </span>
            <span class="text-[10px] text-faint">{{ scene.templates.length }} 个模板</span>
          </div>

          <!-- 标题 -->
          <h2 class="mt-1.5 text-[23px] max-md:text-[20px] font-bold tracking-tight text-txt leading-[1.15] flex items-center gap-1.5">
            <span class="text-[19px] max-md:text-[17px] leading-none">{{ scene.emoji }}</span>
            <span class="truncate">{{ meta.slogan }}</span>
            <span
              class="shrink-0 text-[11px] font-black px-1.5 py-[2px] rounded-md text-ink-950 bg-gradient-to-br from-warn to-amber-500 shadow-[0_4px_12px_-6px_rgba(251,191,36,.9)]"
            >AI</span>
          </h2>
          <p class="mt-1 text-[11.5px] leading-relaxed text-muted line-clamp-2 max-md:line-clamp-1 max-w-[520px]">{{ meta.sub }}</p>

          <!-- 三步流程 -->
          <div class="mt-1.5 flex flex-wrap items-center gap-1.5 max-md:hidden">
            <span
              v-for="(step, i) in meta.steps"
              :key="step"
              class="inline-flex items-center gap-1 h-[21px] pl-[3px] pr-2 rounded-md border border-white/10 bg-ink-950/65 text-[10.5px] text-muted whitespace-nowrap"
            >
              <span class="w-[15px] h-[15px] rounded-full bg-warn text-ink-950 text-[9px] font-bold grid place-items-center">{{ i + 1 }}</span>
              {{ step }}
            </span>
          </div>

          <!-- 主操作 -->
          <div class="mt-2 flex items-center gap-2">
            <button
              class="h-[30px] pl-2.5 pr-3 rounded-lg text-[12px] font-semibold text-ink-950 bg-gradient-to-r from-warn to-amber-500 hover:brightness-105 active:brightness-95 inline-flex items-center gap-1.5 shadow-[0_10px_24px_-12px_rgba(251,191,36,.95)] transition"
              @click="emit('apply', scene.id)"
            >
              <Play class="w-3.5 h-3.5" />
              <span class="max-w-[220px] truncate">套用「{{ firstTemplate.title }}」</span>
            </button>
            <button
              class="h-[30px] px-2.5 rounded-lg text-[11.5px] border border-line2/80 bg-ink-900/70 text-muted hover:text-txt hover:border-brand/50 inline-flex items-center gap-1 transition"
              @click="emit('open-templates', scene.id)"
            >
              查看 {{ scene.templates.length }} 个模板
              <ArrowRight class="w-3 h-3" />
            </button>
          </div>
        </div>

        <!-- 右侧模板编号卡（宽屏才显示） -->
        <div class="hidden 2xl:flex flex-col gap-1.5 ml-auto pr-1 shrink-0">
          <button
            v-for="(t, i) in extraTemplates"
            :key="t.title"
            class="w-[138px] text-left rounded-lg border border-white/10 bg-ink-950/55 px-2 py-1 hover:border-warn/50 hover:bg-ink-950/75 transition"
            @click="emit('open-templates', scene.id)"
          >
            <span class="text-[9px] font-mono text-warn">0{{ i + 2 }}</span>
            <p class="text-[10.5px] text-txt truncate leading-tight">{{ t.title }}</p>
          </button>
        </div>
      </div>

      <!-- 胶片缩略条：与场景库双向同步 -->
      <div class="shrink-0 h-[42px] flex items-center gap-1 px-2.5 overflow-x-auto hero-strip border-t border-white/5 bg-ink-950/60">
        <button
          v-for="s in SCENARIOS"
          :key="s.id"
          class="group relative shrink-0 w-[60px] h-[30px] rounded-md overflow-hidden border transition-all duration-200"
          :class="
            s.id === scene.id
              ? 'border-warn/80 opacity-100 shadow-[0_0_0_1px_rgba(251,191,36,.5)] scale-[1.04]'
              : 'border-white/10 opacity-65 hover:opacity-100 hover:border-white/30'
          "
          :title="`切到「${s.name}」场景`"
          @click="emit('select', s.id)"
        >
          <img :src="heroImage(s.id)" class="absolute inset-0 w-full h-full object-cover object-right" alt="" />
          <span class="absolute inset-x-0 bottom-0 h-[13px] bg-ink-950/85" />
          <span class="absolute left-1 bottom-[2px] right-1 flex items-center gap-0.5 text-[9px] font-medium text-txt leading-none">
            <span class="text-[8.5px]">{{ s.emoji }}</span>
            <span class="truncate">{{ s.name }}</span>
          </span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero-shot {
  /* 只做轻微推近，不做透明度动画：避免动画被暂停时整块主图不可见 */
  animation: heroIn 0.6s cubic-bezier(0.22, 0.61, 0.36, 1) both;
  will-change: transform;
}
@keyframes heroIn {
  from {
    transform: scale(1.05);
  }
  to {
    transform: none;
  }
}
.hero-strip::-webkit-scrollbar {
  height: 3px;
}
</style>
