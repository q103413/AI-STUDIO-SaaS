<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Lightbulb, LayoutGrid, Shuffle, Sparkles, X } from 'lucide-vue-next'

const props = defineProps<{ username: string; displayName: string }>()

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'random'): void
  (e: 'inspire'): void
  (e: 'library'): void
}>()

const visible = ref(false)

function todayStr() {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

const KEY = computed(() => `ai-studio-welcome:${props.username || 'guest'}`)

const greet = computed(() => {
  const h = new Date().getHours()
  if (h < 5) return '夜深了'
  if (h < 12) return '早上好'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
})

const tip = computed(() => {
  const h = new Date().getHours()
  if (h < 6) return '夜深灵感更安静，适合沉淀一个分镜脚本。'
  if (h < 10) return '清晨脑力最清醒，写一句精准提示词胜过十句堆砌。'
  if (h < 14) return '午间来一张高质感主图，下午开会正好用。'
  if (h < 19) return '下午适合批量出片，把灵感一次跑完。'
  return '晚上光影情绪最足，试试专辑封面或雨夜氛围。'
})

const actions = [
  { icon: Shuffle, label: '手气不错', desc: '随机套用一条示例', tone: 'text-warn bg-warn/15 border-warn/30 hover:bg-warn/20', run: () => emit('random') },
  { icon: Lightbulb, label: '来点灵感', desc: '填入一句场景提示词', tone: 'text-aqua bg-aqua/15 border-aqua/30 hover:bg-aqua/20', run: () => emit('inspire') },
  { icon: LayoutGrid, label: '逛示例库', desc: '25 个模板带预览', tone: 'text-brand-soft bg-brand/15 border-brand/30 hover:bg-brand/20', run: () => emit('library') },
]

function dismiss() {
  try {
    localStorage.setItem(KEY.value, todayStr())
  } catch {
    /* ignore */
  }
  visible.value = false
  emit('close')
}

function run(fn: () => void) {
  dismiss()
  fn()
}

onMounted(() => {
  try {
    visible.value = localStorage.getItem(KEY.value) !== todayStr()
  } catch {
    visible.value = true
  }
})
</script>

<template>
  <div
    v-if="visible"
    class="welcome-card relative mx-3 mt-3 shrink-0 rounded-2xl border border-line2/70 bg-ink-900/80 overflow-hidden"
  >
    <!-- 顶部流光 + 漂浮光点 -->
    <div class="absolute inset-x-0 top-0 h-[2px] bg-brand-grad-x bg-[length:200%_100%] animate-gradient-x pointer-events-none" />
    <div class="hero-spark pointer-events-none" style="left: 82%; top: 18%" />
    <div class="hero-spark pointer-events-none" style="left: 8%; top: 72%; animation-delay: 1.8s" />
    <div class="absolute -left-10 -top-12 w-44 h-44 rounded-full bg-brand/15 blur-3xl pointer-events-none" />
    <div class="absolute -right-8 -bottom-12 w-40 h-40 rounded-full bg-aqua/10 blur-3xl pointer-events-none" />

    <div class="relative flex items-start gap-3 px-4 py-3 md:px-5 md:py-3.5">
      <span class="w-9 h-9 rounded-xl bg-brand-grad grid place-items-center shrink-0 mt-0.5 shadow-[0_10px_26px_-10px_rgba(124,92,255,.9)]">
        <Sparkles class="w-4 h-4 text-white" />
      </span>

      <div class="min-w-0 flex-1">
        <p class="text-[14px] font-semibold flex items-center gap-1.5 flex-wrap">
          {{ greet }}，<span class="text-grad">{{ displayName }}</span>
        </p>
        <p class="text-[11.5px] text-muted mt-0.5 leading-relaxed">{{ tip }}</p>

        <div class="mt-2.5 flex flex-wrap gap-2">
          <button
            v-for="a in actions"
            :key="a.label"
            class="flex items-center gap-2 h-9 pl-2.5 pr-3 rounded-xl border text-[12px] transition-colors"
            :class="a.tone"
            @click="run(a.run)"
          >
            <component :is="a.icon" class="w-3.5 h-3.5" />
            <span class="font-medium">{{ a.label }}</span>
            <span class="text-[10.5px] opacity-75 hidden sm:inline">{{ a.desc }}</span>
          </button>
        </div>
      </div>

      <button class="btn-icon w-7 h-7 shrink-0" title="今天不再显示" @click="dismiss">
        <X class="w-3.5 h-3.5" />
      </button>
    </div>
  </div>
</template>
