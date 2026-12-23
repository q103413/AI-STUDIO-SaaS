<script setup lang="ts">
import { FileText, ListChecks, Music, Sparkles } from 'lucide-vue-next'
import { useDirectorStore } from '@/stores/director'

const d = useDirectorStore()

const CARDS = [
  { key: 'analysis' as const, icon: Sparkles, title: '创意分析', hint: '创意分析 · 演示编排（可编辑）' },
  { key: 'outline' as const, icon: FileText, title: '故事大纲', hint: '故事大纲 · 演示编排（可编辑）' },
  { key: 'music' as const, icon: Music, title: '背景音乐建议', hint: '配乐建议 · 演示编排（可编辑）' },
]

function setText(key: 'analysis' | 'outline' | 'music', val: string) {
  d.updateMeta(key, val)
}
</script>

<template>
  <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 p-3">
    <div
      v-for="c in CARDS"
      :key="c.key"
      class="rounded-xl border border-line/70 bg-ink-900/60 p-3 flex flex-col min-h-[120px]"
    >
      <div class="flex items-center gap-2 mb-2">
        <component :is="c.icon" class="w-3.5 h-3.5 text-aqua shrink-0" />
        <span class="text-[12px] font-medium">{{ c.title }}</span>
        <span class="ml-auto text-[9.5px] px-1.5 py-0.5 rounded border border-warn/30 bg-warn/10 text-warn">演示编排</span>
      </div>
      <textarea
        :value="d.meta[c.key]"
        rows="4"
        class="flex-1 w-full bg-transparent text-[12px] leading-relaxed text-txt resize-none focus:outline-none placeholder:text-faint/70"
        :placeholder="c.hint"
        @input="setText(c.key, ($event.target as HTMLTextAreaElement).value)"
      />
    </div>

    <div class="rounded-xl border border-line/70 bg-ink-900/60 p-3 min-h-[120px]">
      <div class="flex items-center gap-2 mb-2">
        <ListChecks class="w-3.5 h-3.5 text-ok shrink-0" />
        <span class="text-[12px] font-medium">视频生成计划</span>
        <span class="ml-auto text-[9.5px] px-1.5 py-0.5 rounded border border-warn/30 bg-warn/10 text-warn">演示编排</span>
      </div>
      <ul class="space-y-1.5">
        <li v-for="(line, i) in d.meta.productionPlan" :key="i" class="flex items-start gap-1.5">
          <span class="w-4 h-4 mt-0.5 rounded bg-ok/15 text-ok text-[10px] grid place-items-center shrink-0 tabular-nums">{{ i + 1 }}</span>
          <input
            :value="line.replace(/^\d+\.\s*/, '')"
            class="flex-1 min-w-0 bg-transparent text-[12px] text-txt focus:outline-none placeholder:text-faint/70"
            @input="d.updateProductionPlan(i, ($event.target as HTMLInputElement).value)"
          />
        </li>
      </ul>
      <button class="mt-2 text-[11px] text-aqua hover:text-txt transition-colors self-start" @click="d.addPlanLine()">
        + 添加步骤
      </button>
    </div>
  </div>
</template>
