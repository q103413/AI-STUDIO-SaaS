<script setup lang="ts">
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'
import type { Toast } from '@/stores/ui'

const ui = useUiStore()

const TONE: Record<Toast['type'], { bar: string; iconBg: string; iconText: string; barBg: string }> = {
  ok: {
    bar: 'bg-ok',
    iconBg: 'bg-ok/15 border-ok/30',
    iconText: 'text-ok',
    barBg: 'bg-ok/70',
  },
  err: {
    bar: 'bg-bad',
    iconBg: 'bg-bad/15 border-bad/30',
    iconText: 'text-bad',
    barBg: 'bg-bad/70',
  },
  info: {
    bar: 'bg-aqua',
    iconBg: 'bg-aqua/15 border-aqua/30',
    iconText: 'text-aqua',
    barBg: 'bg-aqua/70',
  },
}
</script>

<template>
  <div class="fixed bottom-5 right-5 z-[80] flex flex-col gap-2 w-[350px] max-w-[calc(100vw-2rem)] pointer-events-none">
    <!-- 进入动画不依赖 opacity：即使浏览器把过渡/帧回调暂停，Toast 也保持可见 -->
    <TransitionGroup
      enter-active-class="transition duration-300 ease-out"
      enter-from-class="translate-y-3 scale-[.97]"
      leave-active-class="transition duration-200 ease-in absolute"
      leave-to-class="opacity-0 translate-x-6 scale-[.97]"
      move-class="transition duration-200"
    >
      <div
        v-for="t in ui.toasts"
        :key="t.id"
        class="pointer-events-auto relative overflow-hidden rounded-xl border border-line2/80 bg-ink-800/95 backdrop-blur-xl shadow-[0_24px_70px_-24px_rgba(0,0,0,.95)] flex gap-2.5 items-start pl-4 pr-3 py-3"
      >
        <!-- 左侧色条 -->
        <span class="absolute left-0 top-0 bottom-0 w-[3px]" :class="TONE[t.type].bar" />
        <!-- 图标底 -->
        <span
          class="w-7 h-7 rounded-lg border grid place-items-center shrink-0"
          :class="[TONE[t.type].iconBg, TONE[t.type].iconText]"
        >
          <CheckCircle2 v-if="t.type === 'ok'" class="w-4 h-4" />
          <AlertTriangle v-else-if="t.type === 'err'" class="w-4 h-4" />
          <Info v-else class="w-4 h-4" />
        </span>
        <div class="min-w-0 flex-1 pt-0.5">
          <p class="text-[13px] font-medium text-txt leading-snug">{{ t.title }}</p>
          <p v-if="t.msg" class="text-[11.5px] text-muted mt-0.5 break-words leading-relaxed line-clamp-3">{{ t.msg }}</p>
        </div>
        <button class="btn-icon w-6 h-6 shrink-0" title="关闭" @click="ui.dismiss(t.id)">
          <X class="w-3.5 h-3.5" />
        </button>
        <!-- 自动消失进度条：4.2s，与 ui.push 的 dismiss 时间一致 -->
        <span class="toast-bar absolute left-0 right-0 bottom-0 h-[2px] origin-left" :class="TONE[t.type].barBg" />
      </div>
    </TransitionGroup>
  </div>
</template>