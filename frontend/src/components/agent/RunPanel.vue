<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown, ChevronUp, Loader2, Terminal, Trash2 } from 'lucide-vue-next'
import { useWorkflowStore } from '@/stores/workflow'

const wf = useWorkflowStore()

const LEVEL_CLS: Record<string, string> = {
  info: 'text-muted',
  ok: 'text-ok',
  warn: 'text-warn',
  err: 'text-bad',
}

const expanded = defineModel<boolean>({ default: true })

const runningNodes = computed(() => wf.nodes.filter((n) => n.data.status === 'running').length)
const failedNodes = computed(() => wf.nodes.filter((n) => n.data.status === 'failed').length)
</script>

<template>
  <div class="border-t border-line/70 bg-ink-900/70 backdrop-blur-xl shrink-0">
    <!-- 头部 -->
    <button
      class="w-full flex items-center gap-2 px-3 h-9 hover:bg-white/5 transition-colors"
      @click="expanded = !expanded"
    >
      <Terminal class="w-3.5 h-3.5 text-brand-soft" />
      <span class="text-[12px] font-medium">执行面板</span>
      <span v-if="wf.running" class="flex items-center gap-1 text-[10.5px] text-aqua">
        <Loader2 class="w-3 h-3 animate-spin" />运行中 · {{ runningNodes }} 个节点
      </span>
      <span v-else-if="failedNodes" class="text-[10.5px] text-bad">{{ failedNodes }} 个节点失败</span>
      <span v-else class="text-[10.5px] text-faint">空闲</span>
      <span class="ml-auto flex items-center gap-1 text-faint">
        <button
          class="btn-icon w-6 h-6 hover:text-txt"
          title="清空日志"
          @click.stop="wf.clearLogs()"
        >
          <Trash2 class="w-3 h-3" />
        </button>
        <ChevronUp v-if="expanded" class="w-3.5 h-3.5" />
        <ChevronDown v-else class="w-3.5 h-3.5" />
      </span>
    </button>

    <!-- 日志 -->
    <div v-if="expanded" class="h-40 overflow-y-auto px-3 pb-3 font-mono text-[11px] leading-relaxed space-y-0.5">
      <p v-for="log in wf.logs" :key="log.id" class="flex gap-2" :class="LEVEL_CLS[log.level]">
        <span class="text-faint shrink-0">[{{ log.time }}]</span>
        <span class="break-all">{{ log.text }}</span>
      </p>
      <p v-if="!wf.logs.length" class="text-faint">暂无执行日志。运行工作流后将在此显示真实执行过程。</p>
    </div>
  </div>
</template>
