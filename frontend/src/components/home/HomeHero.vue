<script setup lang="ts">
import { computed } from 'vue'
import { ArrowRight, Play, Sparkles } from 'lucide-vue-next'
import { SCENARIOS, scenarioById } from '@/data/scenarios'
import { heroImage, heroMeta } from '@/data/heroes'
import { useWorkbenchStore } from '@/stores/workbench'
import { useMeStore } from '@/stores/me'

const emit = defineEmits<{
  (e: 'start'): void
  (e: 'templates'): void
  (e: 'apply', sceneId: string): void
  (e: 'enter', type: 'image' | 'video' | 'doc' | 'agent'): void
}>()

const store = useWorkbenchStore()
const me = useMeStore()

const scene = computed(() => scenarioById(store.activeSceneId) ?? SCENARIOS[0])
const meta = computed(() => heroMeta(scene.value.id, { name: scene.value.name, tagline: scene.value.tagline }))

function select(id: string) {
  store.setScene(id)
  me.recordScene(id)
}

const CAPABILITIES: { type: 'image' | 'video' | 'doc' | 'agent'; label: string }[] = [
  { type: 'image', label: 'AI Image' },
  { type: 'video', label: 'AI Video' },
  { type: 'agent', label: 'AI Agent' },
  { type: 'doc', label: 'AI Document' },
]
</script>

<template>
  <section class="relative px-4 md:px-8 pt-8 md:pt-12">
    <div class="max-w-[1400px] mx-auto">
      <!-- 背景光效 -->
      <div class="pointer-events-none absolute inset-0 overflow-hidden">
        <div class="orb w-[480px] h-[480px] -left-32 top-16 bg-brand/25" />
        <div class="orb w-[400px] h-[400px] right-[2%] -top-16 bg-aqua/15" style="animation-delay: -7s" />
      </div>

      <div class="relative grid lg:grid-cols-[1.05fr_1fr] gap-8 lg:gap-12 items-center">
        <!-- 左侧文字 -->
        <div class="relative z-10">
          <div class="inline-flex items-center gap-1.5 h-7 px-3 rounded-full border border-warn/40 bg-warn/10 text-[11.5px] text-warn mb-5">
            <span class="w-1.5 h-1.5 rounded-full bg-warn animate-pulse" />
            AI Creative Workspace · 专业图像 / 视频 / 文档创作
          </div>

          <h1 class="text-[40px] md:text-[54px] leading-[1.06] font-bold tracking-tight text-txt">
            Create Without
            <span class="block text-grad">Limits.</span>
          </h1>
          <p class="mt-4 text-[15px] md:text-[17px] font-medium text-txt/90">
            Your imagination, powered by AI.
          </p>
          <p class="mt-2 text-[13px] md:text-[13.5px] text-muted leading-relaxed max-w-[520px]">
            从灵感到作品，让 AI 帮你完成每一次创作。多模型自由切换，场景模板一键套用，把提示词变成可交付的图像、视频与文档。
          </p>

          <!-- 操作按钮 -->
          <div class="mt-7 flex flex-wrap items-center gap-3">
            <button class="btn-primary h-12 pl-4 pr-5 text-[14px]" @click="emit('start')">
              <Sparkles class="w-4 h-4" />开始创作
            </button>
            <button
              class="btn-ghost h-12 pl-4 pr-4 text-[13.5px]"
              @click="emit('templates')"
            >
              探索模板
              <ArrowRight class="w-4 h-4" />
            </button>
          </div>

          <!-- 能力标签 -->
          <div class="mt-7 flex flex-wrap items-center gap-2">
            <button
              v-for="c in CAPABILITIES"
              :key="c.type"
              class="h-8 px-3 rounded-lg border border-line/80 bg-ink-850/60 text-[12px] text-muted hover:text-txt hover:border-brand/50 transition-colors"
              @click="emit('enter', c.type)"
            >
              {{ c.label }}
            </button>
          </div>
        </div>

        <!-- 右侧大图 -->
        <div class="relative">
          <div
            class="relative aspect-[16/9] rounded-2xl overflow-hidden border border-line2/70 shadow-[0_40px_100px_-40px_rgba(0,0,0,.9)] ring-1 ring-inset ring-white/5 group"
          >
            <img
              :key="scene.id"
              :src="heroImage(scene.id)"
              :alt="scene.name"
              class="hero-shot absolute inset-0 w-full h-full object-cover object-right"
              draggable="false"
            />
            <!-- 光效 -->
            <div class="hero-beam pointer-events-none" />
            <div class="hero-spark pointer-events-none" style="left: 66%; top: 22%" />
            <div class="hero-spark pointer-events-none" style="left: 82%; top: 60%; animation-delay: 1.6s" />
            <!-- 可读性遮罩 -->
            <div class="absolute inset-0 bg-gradient-to-r from-ink-950/70 via-transparent to-transparent pointer-events-none" />
            <div class="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-transparent pointer-events-none" />

            <!-- 大图上的场景信息 -->
            <div class="absolute left-4 bottom-4 right-4 flex items-end justify-between gap-3">
              <div class="min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="text-[20px] leading-none">{{ scene.emoji }}</span>
                  <span class="text-[15px] font-semibold text-txt">{{ meta.slogan }}</span>
                </div>
                <p class="mt-1 text-[11.5px] text-txt/70 leading-relaxed max-w-[440px] line-clamp-2">{{ meta.sub }}</p>
              </div>
              <button
                class="shrink-0 h-9 px-3 rounded-lg text-[12px] font-semibold text-ink-950 bg-gradient-to-r from-warn to-amber-500 hover:brightness-105 inline-flex items-center gap-1.5 shadow-[0_10px_24px_-12px_rgba(251,191,36,.95)] transition"
                @click="emit('apply', scene.id)"
              >
                <Play class="w-3.5 h-3.5" />
                套用场景
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 胶片缩略导航 -->
      <div class="relative mt-6 flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
        <button
          v-for="s in SCENARIOS"
          :key="s.id"
          class="group relative shrink-0 w-[104px] h-[58px] rounded-xl overflow-hidden border transition-all duration-200"
          :class="
            s.id === scene.id
              ? 'border-brand/80 shadow-[0_0_0_1px_rgba(124,92,255,.4),0_0_28px_-6px_rgba(124,92,255,.7)]'
              : 'border-white/10 opacity-70 hover:opacity-100 hover:border-white/30'
          "
          :title="`${s.name} · ${s.tagline}`"
          @click="select(s.id)"
        >
          <img :src="heroImage(s.id)" class="absolute inset-0 w-full h-full object-cover object-right" alt="" draggable="false" />
          <span class="absolute inset-x-0 bottom-0 h-[20px] bg-gradient-to-t from-ink-950/95 to-transparent" />
          <span class="absolute left-2 bottom-1.5 right-2 flex items-center gap-1 text-[10.5px] font-medium text-txt leading-none">
            <span class="text-[9.5px]">{{ s.emoji }}</span>
            <span class="truncate">{{ s.name }}</span>
          </span>
          <span
            v-if="s.id === scene.id"
            class="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-brand-soft shadow-[0_0_8px_rgba(155,130,255,1)]"
          />
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero-shot {
  animation: heroIn 0.7s cubic-bezier(0.22, 0.61, 0.36, 1) both;
  will-change: transform;
}
@keyframes heroIn {
  from {
    transform: scale(1.06);
  }
  to {
    transform: none;
  }
}
</style>
