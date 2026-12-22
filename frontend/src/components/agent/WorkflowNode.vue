<script setup lang="ts">
import { computed } from 'vue'
import { Handle, Position } from '@vue-flow/core'
import type { NodeProps } from '@vue-flow/core'
import { AlertTriangle, Loader2 } from 'lucide-vue-next'
import { nodeTheme } from '@/data/workflowDefs'
import type { WorkflowNodeData, WorkflowNodeType, NodeRunStatus } from '@/types/workflow'
import { NODE_CAPABILITIES } from '@/types/workflow'

const props = defineProps<NodeProps<WorkflowNodeData>>()

const theme = computed(() => nodeTheme(props.type as WorkflowNodeType))

const STATUS: Record<NodeRunStatus, { label: string; cls: string; dot: string }> = {
  waiting: { label: '待执行', cls: 'text-faint', dot: 'bg-ink-400' },
  running: { label: '运行中', cls: 'text-aqua', dot: 'bg-aqua animate-pulse' },
  success: { label: '成功', cls: 'text-ok', dot: 'bg-ok' },
  failed: { label: '失败', cls: 'text-bad', dot: 'bg-bad' },
  cancelled: { label: '已取消', cls: 'text-warn', dot: 'bg-warn' },
}

const status = computed(() => STATUS[props.data.status ?? 'waiting'])
const cap = computed(() => NODE_CAPABILITIES[props.type as keyof typeof NODE_CAPABILITIES])
// 只有 llm / agent 是「后端未接」的占位节点；start/input/prompt/output 是纯前端逻辑节点
const unsupported = computed(() => props.type === 'llm' || props.type === 'agent')
</script>

<template>
  <div
    class="wf-node min-w-[168px] max-w-[220px] rounded-xl border bg-ink-900/95 shadow-[0_8px_30px_-12px_rgba(0,0,0,.9)] transition-all duration-150 overflow-hidden"
    :class="[
      selected ? 'ring-2 ring-brand shadow-[0_0_0_4px_rgba(124,92,255,.18),0_12px_36px_-12px_rgba(124,92,255,.45)]' : '',
      data.status === 'failed' ? 'border-bad/70' : theme.accentBorder,
    ]"
  >
    <Handle
      v-if="theme.inputs > 0"
      type="target"
      :position="Position.Left"
      class="!w-2.5 !h-2.5 !border-2 !border-ink-900"
      :style="{ background: 'var(--port, #7c5cff)' }"
    />
    <Handle
      v-if="theme.outputs > 0"
      type="source"
      :position="Position.Right"
      class="!w-2.5 !h-2.5 !border-2 !border-ink-900"
      :style="{ background: 'var(--port, #7c5cff)' }"
    />

    <div class="flex items-center gap-2 px-3 py-2.5 border-b border-white/5">
      <span class="w-7 h-7 rounded-lg grid place-items-center shrink-0" :class="theme.accentBg">
        <component :is="theme.icon" class="w-4 h-4" :class="theme.accentText" />
      </span>
      <div class="min-w-0">
        <p class="text-[12.5px] font-semibold leading-tight truncate">{{ data.label }}</p>
        <p class="text-[10px] text-faint leading-tight">{{ theme.english }}</p>
      </div>
    </div>

    <div class="px-3 py-2 flex items-center justify-between gap-2">
      <span class="flex items-center gap-1.5 text-[10.5px]" :class="status.cls">
        <Loader2 v-if="data.status === 'running'" class="w-3 h-3 animate-spin" />
        <span v-else class="w-1.5 h-1.5 rounded-full" :class="status.dot" />
        {{ status.label }}
      </span>
      <span
        v-if="unsupported"
        class="flex items-center gap-1 text-[9.5px] px-1.5 py-0.5 rounded bg-warn/10 text-warn"
        title="当前后端未接此能力，仅编排占位"
      >
        <AlertTriangle class="w-3 h-3" />占位
      </span>
    </div>
  </div>
</template>
