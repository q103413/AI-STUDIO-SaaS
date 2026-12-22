<script setup lang="ts">
import { computed } from 'vue'
import { Camera, Clapperboard, Mic } from 'lucide-vue-next'
import { useDirectorStore } from '@/stores/director'
import { CAMERA_MOVEMENTS } from '@/data/directorDefs'

const d = useDirectorStore()
const sel = computed(() => d.selectedShot)
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center gap-2">
      <span class="text-[12px] font-medium">Storyboard · 分镜故事板</span>
      <span class="text-[10px] text-faint">{{ d.shots.length }} 个镜头 · 共 {{ d.totalDuration }}s</span>
    </div>

    <!-- 故事板网格 -->
    <div class="grid grid-cols-2 md:grid-cols-3 gap-2.5">
      <button
        v-for="(s, i) in d.shots"
        :key="s.index"
        class="group relative rounded-xl overflow-hidden border text-left transition-all"
        :class="d.selectedIndex === i ? 'border-aqua/70 ring-2 ring-aqua/30' : 'border-line/70 hover:border-line2'"
        @click="d.selectShot(i)"
      >
        <div class="relative aspect-video w-full bg-ink-950/70 overflow-hidden">
          <div class="absolute inset-0 grid place-items-center bg-gradient-to-br from-ink-800/60 via-ink-900/40 to-ink-950/70">
            <Clapperboard class="w-6 h-6 text-faint group-hover:text-muted transition-colors" />
          </div>
          <span class="absolute top-1.5 left-1.5 text-[10px] font-semibold text-txt/80 bg-black/50 rounded px-1.5 py-0.5 tabular-nums">S{{ s.index }}</span>
          <span class="absolute bottom-1.5 left-1.5 text-[9.5px] text-txt/70 bg-black/50 rounded px-1 py-0.5 flex items-center gap-0.5">
            <Camera class="w-2.5 h-2.5" />{{ CAMERA_MOVEMENTS.find((c) => c.key === s.camera)?.label ?? s.camera }}
          </span>
          <span class="absolute bottom-1.5 right-1.5 text-[9.5px] text-txt/70 bg-black/50 rounded px-1 py-0.5 tabular-nums">{{ s.duration }}s</span>
        </div>
        <div class="px-2 py-1.5 border-t border-line/60 bg-ink-900/80">
          <p class="text-[11px] text-txt truncate">{{ s.title }}</p>
        </div>
      </button>
    </div>

    <!-- 选中镜头编辑器：Prompt Editor + Camera Movement + 旁白 -->
    <div v-if="sel" class="rounded-xl border border-line/70 bg-ink-900/60 p-3 space-y-2.5">
      <div class="flex items-center gap-2">
        <span class="w-5 h-5 rounded bg-aqua/15 text-aqua text-[10px] grid place-items-center shrink-0 tabular-nums">{{ sel.index }}</span>
        <span class="text-[12px] font-medium">{{ sel.title }}</span>
        <span class="ml-auto text-[10px] text-faint">Prompt Editor</span>
      </div>

      <div>
        <label class="text-[10.5px] text-faint">画面提示词（真实 AI 分镜，可编辑）</label>
        <textarea
          :value="sel.prompt"
          rows="3"
          class="mt-1 w-full px-3 py-2 bg-ink-850/80 border border-line rounded-lg text-[12px] leading-relaxed text-txt resize-none focus:outline-none focus:border-brand/60 placeholder:text-faint/70"
          placeholder="补充这个镜头的画面描述…"
          @input="d.updateShot(d.selectedIndex, { prompt: ($event.target as HTMLTextAreaElement).value })"
        />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label class="text-[10.5px] text-faint">镜头运动（演示编排，可编辑）</label>
          <select
            :value="sel.camera"
            class="mt-1 w-full input-base h-9 px-2 text-[12px]"
            @change="d.updateShot(d.selectedIndex, { camera: ($event.target as HTMLSelectElement).value })"
          >
            <option v-for="c in CAMERA_MOVEMENTS" :key="c.key" :value="c.key">{{ c.label }} · {{ c.en }}</option>
          </select>
          <p class="mt-1 text-[10px] text-faint leading-snug">{{ CAMERA_MOVEMENTS.find((c) => c.key === sel.camera)?.desc }}</p>
        </div>
        <div>
          <label class="text-[10.5px] text-faint flex items-center gap-1"><Mic class="w-3 h-3" />旁白（演示编排，可编辑）</label>
          <textarea
            :value="sel.narration"
            rows="2"
            class="mt-1 w-full px-3 py-2 bg-ink-850/80 border border-line rounded-lg text-[12px] text-txt resize-none focus:outline-none focus:border-brand/60"
            placeholder="为这个镜头写一句旁白…"
            @input="d.updateShot(d.selectedIndex, { narration: ($event.target as HTMLTextAreaElement).value })"
          />
        </div>
      </div>
    </div>
  </div>
</template>
