<script setup lang="ts">
import {copyText} from '@/copyText'
import { computed, ref, watch } from 'vue'
import { AlertTriangle, CheckCircle2, ClipboardCopy, MousePointerClick, Sparkles } from 'lucide-vue-next'
import { useWorkflowStore } from '@/stores/workflow'
import { useWorkbenchStore } from '@/stores/workbench'
import { useUiStore } from '@/stores/ui'
import { nodeTheme } from '@/data/workflowDefs'
import { NODE_CAPABILITIES } from '@/types/workflow'
import type { WorkflowNodeType } from '@/types/workflow'
import type { AIModel, TaskType } from '@/types'

const wf = useWorkflowStore()
const wb = useWorkbenchStore()
const ui = useUiStore()

const node = computed(() => wf.selectedNode)
const nodeType = computed(() => (node.value ? (node.value.type as WorkflowNodeType) : null))
const theme = computed(() => (nodeType.value ? nodeTheme(nodeType.value) : null))
const cap = computed(() => (nodeType.value ? NODE_CAPABILITIES[nodeType.value] : null))

const GEN_TASK: Record<string, TaskType> = { image_gen: 'image', video_gen: 'video', doc_gen: 'doc' }
const genTask = computed<TaskType | null>(() => (nodeType.value ? GEN_TASK[nodeType.value] ?? null : null))

const models = computed<AIModel[]>(() =>
  genTask.value ? wb.models.filter((m) => m.task_type === genTask.value && m.enabled) : [],
)

const name = ref('')
const prompt = ref('')
const brief = ref('')
const modelId = ref('')
const modelVersion = ref('')

watch(
  node,
  (n) => {
    name.value = (n?.data.label as string) ?? ''
    prompt.value = ((n?.data.params as Record<string, unknown> | undefined)?.prompt as string) ?? ''
    brief.value = ((n?.data.params as Record<string, unknown> | undefined)?.brief as string) ?? ''
    modelId.value = (n?.data.modelId as string) ?? ''
    if (n && genTask.value) {
      modelVersion.value = wb.models.find((m) => m.id === modelId.value)?.display_name ?? ''
    }
  },
  { immediate: true },
)

watch(modelId, (v) => {
  if (!node.value || !genTask.value) return
  node.value.data.modelId = v
  node.value.data.params = { ...(node.value.data.params as Record<string, unknown>), model: v }
  wf.dirty = true
  modelVersion.value = wb.models.find((m) => m.id === v)?.display_name ?? ''
})

function commitName() {
  if (!node.value) return
  node.value.data.label = name.value || theme.value?.label || '节点'
  wf.dirty = true
}

function commitPrompt() {
  if (!node.value) return
  node.value.data.params = { ...(node.value.data.params as Record<string, unknown>), prompt: prompt.value }
  wf.dirty = true
}

function commitBrief() {
  if (!node.value) return
  node.value.data.params = { ...(node.value.data.params as Record<string, unknown>), brief: brief.value }
  wf.dirty = true
}

async function copyOutput() {
  const out = node.value?.data.output
  const text = typeof out === 'string' ? out : JSON.stringify(out)
  try {
    await copyText(text)
    ui.ok('已复制执行结果')
  } catch {
    ui.err('复制失败')
  }
}

const isGen = computed(() => !!genTask.value)
const isLogic = computed(() => !!nodeType.value && ['start', 'input', 'prompt', 'output'].includes(nodeType.value))
const isPlaceholder = computed(() => nodeType.value === 'llm' || nodeType.value === 'agent')
const outputText = computed(() => {
  const out = node.value?.data.output
  if (out == null) return ''
  if (typeof out === 'string') return out
  return JSON.stringify(out)
})
</script>

<template>
  <div class="flex flex-col h-full min-h-0 bg-ink-900/60 border-l border-line/70">
    <div class="px-3 py-2.5 border-b border-line/70 flex items-center justify-between shrink-0">
      <div class="flex items-center gap-1.5">
        <Sparkles class="w-3.5 h-3.5 text-brand-soft" />
        <span class="text-[13px] font-medium">节点属性</span>
      </div>
      <span v-if="node" class="text-[10px] text-faint px-1.5 py-0.5 rounded bg-ink-800">{{ node.type }}</span>
    </div>

    <!-- 空态 -->
    <div v-if="!node" class="flex-1 min-h-0 grid place-items-center p-6">
      <div class="text-center space-y-2">
        <MousePointerClick class="w-8 h-8 text-faint mx-auto" />
        <p class="text-[12px] text-faint">点击画布中的节点查看并编辑属性</p>
      </div>
    </div>

    <!-- 属性 -->
    <div v-else class="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
      <!-- 头部 -->
      <div class="flex items-start gap-2.5">
        <span class="w-9 h-9 rounded-lg grid place-items-center shrink-0" :class="theme!.accentBg">
          <component :is="theme!.icon" class="w-5 h-5" :class="theme!.accentText" />
        </span>
        <div class="min-w-0">
          <p class="text-[13px] font-semibold leading-tight">{{ theme!.label }}</p>
          <p class="text-[11px] text-faint leading-tight">{{ theme!.description }}</p>
        </div>
      </div>

      <!-- 能力标注 -->
      <div
        class="flex items-start gap-2 rounded-lg px-2.5 py-2 border text-[11px]"
        :class="cap!.executable ? 'bg-ok/10 border-ok/30 text-ok' : isPlaceholder ? 'bg-warn/10 border-warn/30 text-warn' : 'bg-ink-850 border-line/70 text-muted'"
      >
        <CheckCircle2 v-if="cap!.executable" class="w-3.5 h-3.5 mt-px shrink-0" />
        <AlertTriangle v-else-if="isPlaceholder" class="w-3.5 h-3.5 mt-px shrink-0" />
        <span>{{ cap!.executable ? `真实后端接口：${cap!.backend}` : isPlaceholder ? `未接后端：${cap!.note}` : `前端逻辑节点：${cap!.note}` }}</span>
      </div>

      <!-- 名称 -->
      <label class="block space-y-1">
        <span class="text-[10.5px] text-faint">节点名称</span>
        <input v-model="name" class="input-base w-full h-8 px-2.5 text-[12px]" @change="commitName" />
      </label>

      <!-- 模型选择 -->
      <label v-if="isGen" class="block space-y-1">
        <span class="text-[10.5px] text-faint">生成模型</span>
        <select v-model="modelId" class="input-base w-full h-8 px-2 text-[12px]">
          <option value="" disabled>选择模型</option>
          <option v-for="m in models" :key="m.id" :value="m.id">
            {{ m.display_name }} · {{ m.points_cost }} 积分
          </option>
        </select>
      </label>

      <!-- 提示词 -->
      <label v-if="isGen" class="block space-y-1">
        <span class="text-[10.5px] text-faint">提示词</span>
        <textarea
          v-model="prompt"
          rows="4"
          class="input-base w-full px-2.5 py-2 text-[12px] resize-y leading-relaxed"
          placeholder="描述要生成的内容…"
          @change="commitPrompt"
        />
      </label>

      <!-- 输入节点：需求描述 -->
      <label v-if="node.type === 'input'" class="block space-y-1">
        <span class="text-[10.5px] text-faint">需求描述</span>
        <textarea
          v-model="brief"
          rows="4"
          class="input-base w-full px-2.5 py-2 text-[12px] resize-y leading-relaxed"
          placeholder="一句话描述你的创作需求…"
          @change="commitBrief"
        />
      </label>

      <!-- prompt 节点 -->
      <label v-if="node.type === 'prompt'" class="block space-y-1">
        <span class="text-[10.5px] text-faint">提示词内容</span>
        <textarea
          v-model="prompt"
          rows="4"
          class="input-base w-full px-2.5 py-2 text-[12px] resize-y leading-relaxed"
          placeholder="整理后的提示词…"
          @change="commitPrompt"
        />
      </label>

      <!-- 不支持的节点：参数说明 -->
      <div v-if="node.type === 'llm' || node.type === 'agent'" class="space-y-1">
        <span class="text-[10.5px] text-faint">节点说明</span>
        <p class="text-[11.5px] text-muted leading-relaxed bg-ink-850 border border-line/70 rounded-lg px-2.5 py-2">
          {{ node.type === 'llm' ? '当前后端尚未提供独立 LLM 对话接口，此节点仅用于编排示意，执行时不会伪装成功。' : 'Agent 节点仅用于前端拆分创作任务，本身不产生产物。' }}
        </p>
      </div>

      <!-- 执行结果 -->
      <div v-if="outputText" class="space-y-1">
        <div class="flex items-center justify-between">
          <span class="text-[10.5px] text-faint">执行结果</span>
          <button class="btn-icon w-6 h-6" title="复制结果" @click="copyOutput">
            <ClipboardCopy class="w-3 h-3" />
          </button>
        </div>
        <div class="rounded-lg border border-line/70 bg-ink-850 overflow-hidden">
          <img v-if="node.type === 'image_gen' && typeof node.data.output === 'string'" :src="node.data.output" class="w-full" alt="" />
          <video v-else-if="node.type === 'video_gen' && typeof node.data.output === 'string'" :src="node.data.output" controls class="w-full" />
          <p v-else class="text-[11px] text-muted p-2.5 break-all whitespace-pre-wrap">{{ outputText }}</p>
        </div>
      </div>
    </div>
  </div>
</template>
