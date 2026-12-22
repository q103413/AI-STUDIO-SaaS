<script setup lang="ts">
import { computed } from 'vue'
import { Gauge } from 'lucide-vue-next'
import { useDirectorStore } from '@/stores/director'

const d = useDirectorStore()

const total = computed(() => Math.max(1, d.totalDuration))
// 生成时间刻度（按 5s 一档）
const ticks = computed(() => {
  const arr: number[] = []
  for (let t = 0; t <= total.value; t += 5) arr.push(t)
  if (arr[arr.length - 1] !== total.value) arr.push(total.value)
  return arr
})
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-2">
      <Gauge class="w-3.5 h-3.5 text-warn" />
      <span class="text-[12px] font-medium">Timeline · 时间轴</span>
      <span class="ml-auto text-[10px] text-faint tabular-nums">共 {{ d.totalDuration }}s</span>
    </div>

    <div class="rounded-xl border border-line/70 bg-ink-900/60 p-3">
      <div class="flex gap-1 h-10">
        <button
          v-for="(s, i) in d.shots"
          :key="s.index"
          class="relative rounded-md border transition-all overflow-hidden group"
          :style="{ flexGrow: s.duration }"
          :class="d.selectedIndex === i ? 'border-aqua/80 bg-aqua/25' : 'border-line/60 bg-ink-850/70 hover:border-line2'"
          :title="`${s.title} · ${s.duration}s`"
          @click="d.selectShot(i)"
        >
          <span class="absolute inset-x-0 top-1 text-center text-[9.5px] font-semibold tabular-nums text-txt/80">{{ s.index }}</span>
          <span class="absolute inset-x-0 bottom-0.5 text-center text-[9px] text-faint tabular-nums">{{ s.duration }}s</span>
        </button>
      </div>
      <div class="relative h-4 mt-1.5">
        <div
          v-for="t in ticks"
          :key="t"
          class="absolute top-0 -translate-x-1/2 text-[8.5px] text-faint tabular-nums"
          :style="{ left: `${(t / total) * 100}%` }"
        >
          {{ t }}s
        </div>
      </div>
    </div>
  </div>
</template>
