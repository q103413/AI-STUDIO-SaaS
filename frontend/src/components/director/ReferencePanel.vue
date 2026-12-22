<script setup lang="ts">
import { Map, Plus, Trash2, Users } from 'lucide-vue-next'
import { useDirectorStore } from '@/stores/director'
import { PANEL_TONES } from '@/data/directorDefs'

const d = useDirectorStore()

function tone(i: number) {
  return PANEL_TONES[i % PANEL_TONES.length]
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <!-- 场景管理 -->
    <div class="flex flex-col gap-2">
      <div class="flex items-center gap-2">
        <Map class="w-3.5 h-3.5 text-aqua" />
        <span class="text-[12px] font-medium">Scene Manager · 场景管理</span>
        <span class="ml-auto text-[9.5px] px-1.5 py-0.5 rounded border border-warn/30 bg-warn/10 text-warn">演示编排</span>
      </div>

      <div v-for="s in d.scenes" :key="s.id" class="rounded-lg border border-line/60 bg-ink-900/50 p-2.5 flex flex-col gap-1.5">
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full shrink-0" :class="tone(s.tone).dot" />
          <input
            :value="s.name"
            class="flex-1 min-w-0 bg-transparent text-[11.5px] font-medium text-txt focus:outline-none"
            @input="d.updateScene(s.id, { name: ($event.target as HTMLInputElement).value })"
          />
          <button class="w-5 h-5 grid place-items-center rounded text-faint hover:text-bad hover:bg-ink-700 transition-colors" title="删除场景" @click="d.removeScene(s.id)">
            <Trash2 class="w-3 h-3" />
          </button>
        </div>
        <div class="flex gap-1.5">
          <input
            :value="s.location"
            placeholder="地点"
            class="flex-1 min-w-0 h-6 px-1.5 bg-ink-850 border border-line rounded text-[10.5px] text-txt focus:outline-none focus:border-brand/50"
            @input="d.updateScene(s.id, { location: ($event.target as HTMLInputElement).value })"
          />
          <input
            :value="s.time"
            placeholder="时间（日/夜）"
            class="w-24 h-6 px-1.5 bg-ink-850 border border-line rounded text-[10.5px] text-txt focus:outline-none focus:border-brand/50"
            @input="d.updateScene(s.id, { time: ($event.target as HTMLInputElement).value })"
          />
        </div>
        <textarea
          :value="s.desc"
          rows="2"
          placeholder="场景描述…"
          class="w-full bg-transparent text-[10.5px] leading-relaxed text-muted resize-none focus:outline-none placeholder:text-faint/70"
          @input="d.updateScene(s.id, { desc: ($event.target as HTMLTextAreaElement).value })"
        />
      </div>
      <button class="btn-ghost h-8 w-full text-[11px]" @click="d.addScene()">
        <Plus class="w-3 h-3" />添加场景
      </button>
    </div>

    <!-- 角色参考 -->
    <div class="flex flex-col gap-2">
      <div class="flex items-center gap-2">
        <Users class="w-3.5 h-3.5 text-brand-soft" />
        <span class="text-[12px] font-medium">Character Reference · 角色参考</span>
        <span class="ml-auto text-[9.5px] px-1.5 py-0.5 rounded border border-warn/30 bg-warn/10 text-warn">演示编排</span>
      </div>

      <div v-for="c in d.characters" :key="c.id" class="rounded-lg border border-line/60 bg-ink-900/50 p-2.5 flex flex-col gap-1.5">
        <div class="flex items-center gap-1.5">
          <span class="w-6 h-6 rounded-md grid place-items-center text-[10px] font-semibold shrink-0" :class="tone(c.tone).chip">
            {{ c.name.slice(0, 1) }}
          </span>
          <input
            :value="c.name"
            class="flex-1 min-w-0 bg-transparent text-[11.5px] font-medium text-txt focus:outline-none"
            @input="d.updateCharacter(c.id, { name: ($event.target as HTMLInputElement).value })"
          />
          <button class="w-5 h-5 grid place-items-center rounded text-faint hover:text-bad hover:bg-ink-700 transition-colors" title="删除角色" @click="d.removeCharacter(c.id)">
            <Trash2 class="w-3 h-3" />
          </button>
        </div>
        <input
          :value="c.role"
          placeholder="定位（主角 / 配角 / 产品）"
          class="w-full h-6 px-1.5 bg-ink-850 border border-line rounded text-[10.5px] text-txt focus:outline-none focus:border-brand/50"
          @input="d.updateCharacter(c.id, { role: ($event.target as HTMLInputElement).value })"
        />
        <textarea
          :value="c.desc"
          rows="2"
          placeholder="外观 / 特征描述（用于保持角色一致性）…"
          class="w-full bg-transparent text-[10.5px] leading-relaxed text-muted resize-none focus:outline-none placeholder:text-faint/70"
          @input="d.updateCharacter(c.id, { desc: ($event.target as HTMLTextAreaElement).value })"
        />
      </div>
      <button class="btn-ghost h-8 w-full text-[11px]" @click="d.addCharacter()">
        <Plus class="w-3 h-3" />添加角色
      </button>
    </div>
  </div>
</template>
