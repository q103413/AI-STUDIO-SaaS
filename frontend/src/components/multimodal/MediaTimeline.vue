<script setup lang="ts">
import { computed } from 'vue'
import { Plus, Trash2 } from 'lucide-vue-next'
import type { SubtitleCue } from '@/data/multimodalDefs'

const props = defineProps<{
  subtitles: SubtitleCue[]
  duration: number
  currentTime: number
}>()

const emit = defineEmits<{
  (e: 'seek', time: number): void
  (e: 'update', id: string, text: string): void
  (e: 'add', time: number): void
  (e: 'remove', id: string): void
}>()

const total = computed(() => props.duration || Math.max(props.currentTime, 10))

function pct(t: number): string {
  return `${Math.min(100, Math.max(0, (t / total.value) * 100))}%`
}

function fmt(t: number): string {
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

// 时间刻度（每 10% 一格，最多 11 个）
const ticks = computed(() => {
  const arr: number[] = []
  for (let i = 0; i <= 10; i++) arr.push((total.value * i) / 10)
  return arr
})
function saveSrt(){
 const stamp=(time:number)=>new Date(Math.round(time*1000)).toISOString().slice(11,23).replace('.',',')
 const cues=props.subtitles.filter(s=>s.text.trim() && (!props.duration || s.start<props.duration))
 const text=cues.map((s,i)=>[String(i+1),stamp(s.start)+' --> '+stamp(Math.min(s.end,props.duration||s.end)),s.text.trim()].join('\n')).join('\n\n')
 if(!text)return
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\uFEFF'+text+'\n'],{type:'application/x-subrip;charset=utf-8'}))
 a.download='字幕.srt'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
</script>

<template>
  <div class="flex flex-col h-full">
    <div class="flex items-center gap-2 px-3 py-1.5 border-b border-line/70 shrink-0">
      <span class="text-[11px] font-medium text-txt">时间轴</span>
      <span class="text-[10px] text-faint">{{ subtitles.length }} 条字幕</span>
      <button class="btn-ghost h-6 px-2 text-[10.5px] gap-1 ml-auto" title="在当前时间点添加字幕" @click="emit('add', currentTime)">
        <Plus class="w-3 h-3" />添加字幕
      </button><button class="btn-ghost h-6 px-2 text-xs" :disabled="!subtitles.some(s=>s.text.trim() && (!duration || s.start<duration))" @click="saveSrt">导出 SRT</button>
    </div>

    <!-- 轨道 -->
    <div class="relative flex-1 min-h-0 px-3 py-2">
      <!-- 刻度 -->
      <div class="relative h-4 mb-1">
        <div
          v-for="(t, i) in ticks"
          :key="i"
          class="absolute -translate-x-1/2 text-[9px] text-faint tabular-nums"
          :style="{ left: pct(t) }"
        >
          {{ fmt(t) }}
        </div>
      </div>

      <!-- 字幕轨道 -->
      <div class="relative h-9 rounded-lg bg-ink-850/60 border border-line/70 mb-1.5 overflow-hidden">
        <!-- 播放头 -->
        <div class="absolute top-0 bottom-0 w-px bg-brand-soft z-10" :style="{ left: pct(currentTime) }"></div>
        <div
          v-for="s in subtitles"
          :key="s.id"
          class="absolute top-1 bottom-1 rounded-md bg-brand/25 border border-brand/50 hover:bg-brand/40 cursor-pointer group transition"
          :style="{ left: pct(s.start), width: `calc(${pct(s.end)} - ${pct(s.start)})` }"
          :title="`${fmt(s.start)} - ${fmt(s.end)}：${s.text}`"
          @click="emit('seek', s.start)"
        >
          <span class="absolute inset-0 px-1.5 text-[9.5px] text-brand-soft truncate leading-[22px] pointer-events-none">
            {{ s.text }}
          </span>
        </div>
      </div>

      <!-- 字幕列表（可编辑） -->
      <div class="space-y-1 overflow-y-auto" style="max-height: 120px">
        <div v-for="s in subtitles" :key="s.id" class="flex items-center gap-1.5 group">
          <span class="text-[10px] text-faint tabular-nums w-[72px] shrink-0">{{ fmt(s.start) }} - {{ fmt(s.end) }}</span>
          <input
            :value="s.text"
            class="flex-1 min-w-0 h-6 px-2 rounded-md bg-ink-850/60 border border-line/70 text-[11px] text-txt outline-none focus:border-brand/50"
            @input="emit('update', s.id, ($event.target as HTMLInputElement).value)"
          />
          <button class="btn-icon !w-6 !h-6 shrink-0 opacity-0 group-hover:opacity-100" title="删除字幕" @click="emit('remove', s.id)">
            <Trash2 class="w-3 h-3" />
          </button>
        </div>
        <p v-if="!subtitles.length" class="text-[10px] text-faint py-2 text-center">拖动时间轴，在播放位置添加字幕</p>
      </div>
    </div>
  </div>
</template>
