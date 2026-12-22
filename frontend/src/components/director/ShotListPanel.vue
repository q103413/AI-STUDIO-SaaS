<script setup lang="ts">
import { ArrowDown, ArrowUp, ListOrdered, Plus, Trash2 } from 'lucide-vue-next'
import { useDirectorStore } from '@/stores/director'
import { CAMERA_MOVEMENTS } from '@/data/directorDefs'

const d = useDirectorStore()
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-2">
      <ListOrdered class="w-3.5 h-3.5 text-brand-soft" />
      <span class="text-[12px] font-medium">Shot List · 镜头清单</span>
      <span class="ml-auto text-[10px] text-faint">{{ d.shots.length }} 镜头</span>
    </div>

    <div class="flex flex-col gap-1.5">
      <div
        v-for="(s, i) in d.shots"
        :key="s.index"
        class="flex items-center gap-1.5 rounded-lg border px-2 py-1.5 transition-colors"
        :class="d.selectedIndex === i ? 'border-aqua/60 bg-aqua/5' : 'border-line/60 bg-ink-900/50 hover:border-line2'"
        @click="d.selectShot(i)"
      >
        <span class="w-5 h-5 rounded-md bg-brand/15 text-brand-soft text-[10px] grid place-items-center shrink-0 tabular-nums">{{ s.index }}</span>
        <div class="flex-1 min-w-0">
          <p class="text-[11px] text-txt truncate leading-tight">{{ s.title }}</p>
          <p class="text-[9.5px] text-faint truncate leading-tight">{{ s.narration || '（无旁白）' }}</p>
        </div>
        <select
          :value="s.camera"
          class="h-6 px-1 text-[10px] bg-ink-850 border border-line rounded text-muted focus:outline-none shrink-0"
          title="镜头运动"
          @click.stop
          @change="d.updateShot(i, { camera: ($event.target as HTMLSelectElement).value })"
        >
          <option v-for="c in CAMERA_MOVEMENTS" :key="c.key" :value="c.key">{{ c.label }}</option>
        </select>
        <label class="flex items-center gap-0.5 text-[10px] text-faint shrink-0">
          <input
            type="number"
            :value="s.duration"
            min="1"
            max="30"
            class="input-base h-6 w-10 px-1 text-[11px] text-center tabular-nums"
            @click.stop
            @change="d.updateDuration(i, Number(($event.target as HTMLInputElement).value))"
          />
          s
        </label>
        <div class="flex flex-col gap-0.5 shrink-0">
          <button
            class="w-5 h-5 grid place-items-center rounded text-faint hover:text-txt hover:bg-ink-700 transition-colors disabled:opacity-30"
            title="上移"
            :disabled="i === 0"
            @click.stop="d.moveShot(i, -1)"
          >
            <ArrowUp class="w-3 h-3" />
          </button>
          <button
            class="w-5 h-5 grid place-items-center rounded text-faint hover:text-bad hover:bg-ink-700 transition-colors"
            title="删除镜头"
            @click.stop="d.removeShot(i)"
          >
            <Trash2 class="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>

    <button class="btn-ghost h-8 w-full text-[11px]" @click="d.addShot()">
      <Plus class="w-3 h-3" />添加镜头
    </button>
  </div>
</template>
