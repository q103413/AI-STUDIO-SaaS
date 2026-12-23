<script setup lang="ts">
import {copyText} from '@/copyText'
import { computed, markRaw, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Boxes,
  ChevronRight,
  Copy,
  FilePlus2,
  GitBranch,
  LayoutTemplate,
  Play,
  Redo2,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
  Workflow as WorkflowIcon,
  X,
  Zap,
} from 'lucide-vue-next'
import StartCards from '@/components/StartCards.vue'
import { VueFlow, Panel } from '@vue-flow/core'
import type { NodeTypesObject, NodeMouseEvent } from '@vue-flow/core'
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import { MiniMap } from '@vue-flow/minimap'
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'
import '@vue-flow/controls/dist/style.css'
import '@vue-flow/minimap/dist/style.css'

import TopBar from '@/components/TopBar.vue'
import WorkflowNode from '@/components/agent/WorkflowNode.vue'
import InspectorPanel from '@/components/agent/InspectorPanel.vue'
import RunPanel from '@/components/agent/RunPanel.vue'
import { useWorkflowStore } from '@/stores/workflow'
import { useWorkbenchStore } from '@/stores/workbench'
import { useSseStore } from '@/stores/sse'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useMeStore } from '@/stores/me'
import { NODE_PALETTE, nodeTheme } from '@/data/workflowDefs'
import { NODE_CAPABILITIES, type WFNode, type WorkflowNodeType, type WorkflowNodeData } from '@/types/workflow'
import type { TaskType } from '@/types'

const wf = useWorkflowStore()
const displayedEdges = computed(() => {
  if (!wf.running || matchMedia('(prefers-reduced-motion: reduce)').matches) return wf.edges
  const running = new Set(wf.nodes.filter(n => n.data.status === 'running').map(n => n.id))
  return wf.edges.map(edge => running.has(edge.target) ? { ...edge, animated: true } : edge)
})
const wb = useWorkbenchStore()
const sse = useSseStore()
const ui = useUiStore()
const auth = useAuthStore()
const me = useMeStore()

const nodeTypes: NodeTypesObject = Object.fromEntries(NODE_PALETTE.map((t) => [t, markRaw(WorkflowNode)]))

const GEN_TASK: Record<string, TaskType> = { image_gen: 'image', video_gen: 'video', doc_gen: 'doc' }

const wfName = ref('')
const brief = ref('')
const planning = ref(false)
const flow=ref<InstanceType<typeof VueFlow>>()
const leftOpen = ref(window.innerWidth>960)
const rightOpen = ref(window.innerWidth>=1280)
const runningStart = ref(0)

const paletteVisible = ref(false)
const templatesOpen = ref(false)
const runPanelOpen = ref(false)

const TEMPLATES = [
  { id: 'fantasy', name: '奇幻电影预告', desc: '图片 + 视频 + 文案', brief: '制作云海飞鱼的电影海报图片、短视频预告和宣传文案' },
  { id: 'ecom', name: '香氛视觉设计', desc: '产品主图', brief: '为一款香水制作电影感的电商主图' },
  { id: 'short', name: '节气短视频', desc: '视频 + 文案', brief: '为冬至汤圆制作节日短视频和文案' },
  { id: 'doc', name: '文档方案', desc: '文档 + 配图', brief: '写一份 AI 产品发布会策划方案并配封面图' },
]

watch(
  () => wf.currentId,
  (id) => {
    const w = wf.current
    wfName.value = w?.name ?? ''
  },
  { immediate: true },
)

function syncName() {
  if (!wf.current) return
  wf.current.name = wfName.value || '未命名工作流'
  wf.dirty = true
}

function newBlank() {
  wf.newWorkflow()
  wfName.value = wf.current?.name ?? ''
}

function onSave() {
  syncName()
  wf.saveWorkflow()
}

const samples=TEMPLATES.slice(0,3).map((t,i)=>({name:t.name,caption:t.desc,src:['/heroes/sky.webp','/heroes/ecom.jpg','/thumbs/guochao-1.jpg'][i]}))
function fitPlan(){
 if(window.innerWidth<=960)leftOpen.value=false
 setTimeout(()=>flow.value?.fitView({padding:.14}),130)
}
function loadTpl(t: (typeof TEMPLATES)[number]) {
  newBlank()
  brief.value=t.brief
  wfName.value = t.name
  syncName()
  wf.planWorkflow(t.brief)
  fitPlan()
  templatesOpen.value = false
}

function onPlan() {
  if (!brief.value.trim()) {
    ui.info('请先输入创作需求，例如「帮我制作一套高端汽车品牌宣传素材」')
    return
  }
  if (!wf.currentId) newBlank()
  wf.planWorkflow(brief.value.trim())
  fitPlan()
}

/* ---------- 执行：真实提交 job，不伪造进度 ---------- */
function topologicalOrder(): WFNode[] {
  const indeg = new Map<string, number>()
  const adj = new Map<string, string[]>()
  for (const n of wf.nodes) {
    indeg.set(n.id, 0)
    adj.set(n.id, [])
  }
  for (const e of wf.edges) {
    if (!adj.has(e.source)) adj.set(e.source, [])
    if (!indeg.has(e.target)) indeg.set(e.target, 0)
    if (!indeg.has(e.source)) indeg.set(e.source, 0)
    adj.get(e.source)!.push(e.target)
    indeg.set(e.target, indeg.get(e.target)! + 1)
  }
  const queue = wf.nodes.filter((n) => indeg.get(n.id) === 0).map((n) => n.id)
  const order: string[] = []
  while (queue.length) {
    const id = queue.shift()!
    order.push(id)
    for (const t of adj.get(id) ?? []) {
      indeg.set(t, indeg.get(t)! - 1)
      if (indeg.get(t) === 0) queue.push(t)
    }
  }
  const map = new Map(wf.nodes.map((n) => [n.id, n]))
  return order.map((id) => map.get(id)!).filter(Boolean)
}

function getInputBrief(): string {
  const input = wf.nodes.find((n) => n.type === 'input')
  return ((input?.data.params as Record<string, unknown> | undefined)?.brief as string) ?? ''
}

function defaultModelFor(task: TaskType): string | undefined {
  const m =
    wb.models.find((x) => x.task_type === task && x.provider === 'mock' && x.enabled) ??
    wb.models.find((x) => x.task_type === task && x.enabled)
  return m?.id
}

function waitJob(jobId: string, node: WFNode): Promise<void> {
  const theme = nodeTheme(node.type as WorkflowNodeType)
  return new Promise((resolve) => {
    const started = Date.now()
    const timer = setInterval(() => {
      const job = wb.jobs.find((j) => j.id === jobId)
      if (!job) {
        if (Date.now() - started > 10_000) {
          clearInterval(timer)
          wf.setNodeStatus(node.id, 'failed', { error: '未收到任务状态，请查看生成历史' })
          resolve()
        }
        return
      }
      if (['succeeded', 'failed', 'canceled', 'blocked'].includes(job.status)) {
        clearInterval(timer)
        if (job.status === 'succeeded') {
          const url = job.result_url || job.result_urls[0]
          wf.setNodeStatus(node.id, 'success', { output: url ?? '已生成（见生成历史）' })
          wf.pushLog('ok', `${theme.label}：生成完成 ${url ? '· ' + url : ''}`)
        } else {
          wf.setNodeStatus(node.id, 'failed', { error: job.error_msg || job.status })
          wf.pushLog('err', `${theme.label}：${job.error_msg || job.status}`)
        }
        resolve()
      }
    }, 500)
  })
}

async function runGenNode(node: WFNode) {
  const type = node.type as WorkflowNodeType
  const theme = nodeTheme(type)
  const task = GEN_TASK[type]
  const data = node.data as WorkflowNodeData
  const prompt = ((data.params as Record<string, unknown> | undefined)?.prompt as string) || getInputBrief()
  const modelId = (data.modelId as string) || defaultModelFor(task) || ''
  if (!modelId) {
    wf.setNodeStatus(node.id, 'failed', { error: '没有可用的生成模型' })
    wf.pushLog('err', `${theme.label}：没有可用的生成模型`)
    return
  }
  if (!prompt) {
    wf.setNodeStatus(node.id, 'failed', { error: '缺少提示词' })
    wf.pushLog('err', `${theme.label}：缺少提示词，请在节点属性中填写`)
    return
  }
  wf.setNodeStatus(node.id, 'running')
  wf.pushLog('info', `${theme.label}：提交任务（模型 ${modelId}）…`)
  try {
    const res = await wb.submit({ model_id: modelId, prompt })
    const jobId = res.job.id
    ;(data.params as Record<string, unknown>).jobId = jobId
    wf.pushLog('info', `${theme.label}：任务已提交，任务 ID ${jobId}`)
    await waitJob(jobId, node)
  } catch (e) {
    wf.setNodeStatus(node.id, 'failed', { error: (e as Error).message })
    wf.pushLog('err', `${theme.label}：${(e as Error).message}`)
  }
}

async function runWorkflow() {
  if (wf.running) return
  if (!wf.nodes.length) {
    ui.info('工作流还是空的，先添加节点或让 Agent 帮你规划')
    return
  }
  if (!wf.currentId) newBlank()
  runPanelOpen.value=true
  const order=topologicalOrder()
  if(order.length!==wf.nodes.length){
    ui.err('节点存在循环连接，请断开回路后再运行')
    return
  }
  wf.running = true
  runningStart.value = performance.now()
  wf.resetRunState()
  wf.clearLogs()

  wf.pushLog('info', `开始执行，共 ${order.length} 个节点（拓扑顺序）`)
  for (const node of order) {
    const cap = NODE_CAPABILITIES[node.type as WorkflowNodeType]
    const label = nodeTheme(node.type as WorkflowNodeType).label
    const blocked=wf.edges.some(edge=>edge.target===node.id&&wf.nodes.some(n=>n.id===edge.source&&n.data.status==='failed'))
    if(blocked) {
      wf.setNodeStatus(node.id,'failed',{error:'上游节点失败，已跳过'})
      wf.pushLog('warn',label+' · 上游节点失败，已跳过')
    } else if (['start', 'input', 'prompt', 'output'].includes(node.type)) {
      wf.setNodeStatus(node.id, 'success')
      wf.pushLog('ok', `${label}：编排节点通过`)
    } else if (!cap.executable) {
      wf.setNodeStatus(node.id, 'failed', { error: cap.note })
      wf.pushLog('warn', `${label}：${cap.note}`)
    } else {
      await runGenNode(node)
    }
  }
  wf.running = false
  const sec = ((performance.now() - runningStart.value) / 1000).toFixed(1)
  if(wf.nodes.some(n=>n.data.status==='failed'))wf.pushLog('warn','有节点未完成，请查看执行记录')
  else wf.pushLog('ok', `执行结束，耗时 ${sec}s`)
}

function copyWorkflow() {
  if (!wf.nodes.length) return
  copyText(JSON.stringify({ name: wfName.value, nodes: wf.nodes, edges: wf.edges }, null, 2))
    .then(() => ui.ok('工作流 JSON 已复制'))
    .catch(() => ui.err('复制失败'))
}

function onSelectNode(e: NodeMouseEvent) {
  wf.selectedNodeId = e.node.id
}

function onPaneClick() {
  wf.selectedNodeId = ''
}

onMounted(async () => {
  wb.reset()
  me.load()
  try {
    await wb.bootstrap()
    sse.connect(() => wb.currentProjectId, (evt, payload) => wb.applySSE(evt, payload))
  } catch (e) {
    ui.err('初始化失败', (e as Error).message)
  }
  if (!wf.currentId && wf.workflows.length) wf.loadWorkflow(wf.workflows[0].id)
})
onBeforeUnmount(() => sse.close())
</script>

<template>
  <div class="h-screen w-full flex flex-col bg-ink-950 overflow-hidden">
    <TopBar />

    <!-- 工作流工具栏 -->
    <div class="flex overflow-x-auto items-center gap-2 px-3 md:px-4 h-14 border-b border-line/70 bg-ink-900/50 shrink-0">
      <div class="flex items-center gap-2 shrink-0">
        <WorkflowIcon class="w-4 h-4 text-brand-soft shrink-0" />
        <input
          v-model="wfName"
          class="bg-transparent outline-none text-[14px] font-semibold min-w-0 w-[140px] sm:w-[220px] truncate placeholder:text-faint"
          placeholder="工作流名称"
          @change="syncName"
        />
        <span v-if="wf.dirty" class="w-1.5 h-1.5 rounded-full bg-warn shrink-0" title="有未保存修改" />
      </div>

      <div class="flex items-center gap-1 ml-1 shrink-0">
        <button class="btn-ghost h-8 px-2.5 text-[12px] gap-1.5" title="保存工作流" @click="onSave">
          <Save class="w-3.5 h-3.5" />保存
        </button>
        <button class="btn-ghost h-8 px-2.5 text-[12px] gap-1.5" title="新建空白工作流" @click="newBlank">
          <FilePlus2 class="w-3.5 h-3.5" />新建
        </button>
      </div>

      <div class="h-6 w-px bg-line/70 mx-1 hidden sm:block shrink-0" />

      <div class="flex items-center gap-1 shrink-0">
        <button class="btn-icon w-8 h-8" title="撤销" :disabled="!wf.undoStack.length" @click="wf.undo()">
          <Undo2 class="w-4 h-4" />
        </button>
        <button class="btn-icon w-8 h-8" title="重做" :disabled="!wf.redoStack.length" @click="wf.redo()">
          <Redo2 class="w-4 h-4" />
        </button>
        <button class="btn-icon w-8 h-8" title="自动布局" @click="wf.autoLayout()">
          <GitBranch class="w-4 h-4" />
        </button>
        <button class="btn-icon w-8 h-8" title="复制工作流 JSON" @click="copyWorkflow">
          <Copy class="w-4 h-4" />
        </button>
      </div>

      <div class="ml-auto flex items-center gap-2 shrink-0 max-sm:sticky max-sm:right-0 max-sm:z-10 max-sm:pl-2 max-sm:bg-ink-900">
        <button
          class="flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-medium bg-brand-grad text-white shadow-[0_8px_24px_-10px_rgba(124,92,255,.9)] hover:brightness-110 transition disabled:opacity-50"
          :disabled="wf.running"
          @click="runWorkflow"
        >
          <Play v-if="!wf.running" class="w-3.5 h-3.5" />
          <span v-else class="w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
          {{ wf.running ? '执行中' : '运行' }}
        </button>
      </div>
    </div>

    <!-- 主体 -->
    <div class="agent-wrap relative flex-1 min-h-0 flex">
      <button v-if="leftOpen" class="absolute left-[244px] top-3 z-20 min-[961px]:hidden btn-ghost h-8 w-8" title="关闭节点栏" @click="leftOpen=false"><X class="w-4 h-4"/></button>
      <!-- 左栏 -->
      <aside
        class="shrink-0 border-r border-line/70 bg-ink-900/40 flex-col overflow-hidden"
        :class="leftOpen ? 'w-[240px] flex' : 'hidden'"
      >
        <!-- Agent 规划 -->
        <div class="p-3 border-b border-line/70">
          <div class="flex items-center gap-1.5 mb-2">
            <Wand2 class="w-3.5 h-3.5 text-fuchsia-300" />
            <span class="text-[12px] font-medium">Agent 智能规划</span>
          </div>
          <textarea
            v-model="brief"
            rows="3"
            class="input-base w-full px-2.5 py-2 text-[11.5px] resize-none leading-relaxed"
            placeholder="例如：帮我制作一套高端汽车品牌宣传素材"
          />
          <div class="flex gap-1.5 mt-1.5">
            <button
              class="flex-1 flex items-center justify-center gap-1 h-8 rounded-lg bg-fuchsia-500/15 border border-fuchsia-400/30 text-fuchsia-300 text-[11.5px] hover:bg-fuchsia-500/25 transition"
              @click="onPlan"
            >
              <Zap class="w-3 h-3" />规划工作流
            </button>
            <button
              class="flex items-center justify-center gap-1 h-8 px-2 rounded-lg bg-ink-800 border border-line/70 text-muted text-[11px] hover:text-txt"
              @click="templatesOpen = !templatesOpen"
            >
              <LayoutTemplate class="w-3 h-3" />模板
            </button>
          </div>
          <!-- 模板 -->
          <div v-if="templatesOpen" class="mt-2 space-y-1 animate-fade-up">
            <button
              v-for="t in TEMPLATES"
              :key="t.id"
              class="w-full text-left px-2.5 py-2 rounded-lg border border-line/70 bg-ink-850 hover:border-brand/40 transition"
              @click="loadTpl(t)"
            >
              <p class="text-[11.5px] font-medium">{{ t.name }}</p>
              <p class="text-[10px] text-faint">{{ t.desc }}</p>
            </button>
          </div>
        </div>

        <!-- 我的工作流 -->
        <div class="flex-1 min-h-0 overflow-y-auto">
          <div class="px-3 pt-2.5 pb-1.5 flex items-center justify-between">
            <span class="text-[10.5px] font-medium text-faint">我的工作流</span>
            <span class="text-[10px] text-faint">{{ wf.workflows.length }}</span>
          </div>
          <div class="px-2 space-y-1 pb-2">
            <button
              v-for="w in wf.workflows"
              :key="w.id"
              class="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left text-[12px] transition group"
              :class="w.id === wf.currentId ? 'bg-brand/15 border border-brand/40 text-txt' : 'text-muted hover:bg-ink-850 border border-transparent hover:text-txt'"
              @click="wf.loadWorkflow(w.id)"
            >
              <Boxes class="w-3.5 h-3.5 shrink-0 text-faint" />
              <span class="min-w-0 truncate flex-1">{{ w.name }}</span>
              <span class="text-[10px] text-faint shrink-0">{{ w.id===wf.currentId ? wf.nodes.length : w.nodes.length }} 节点</span>
              <button
                class="opacity-0 group-hover:opacity-100 text-faint hover:text-bad shrink-0"
                title="删除"
                @click.stop="wf.deleteWorkflow(w.id)"
              >
                <Trash2 class="w-3 h-3" />
              </button>
            </button>
            <p v-if="!wf.workflows.length" class="px-2.5 py-3 text-[11px] text-faint">还没有工作流，新建一个开始吧。</p>
          </div>
        </div>

        <!-- 节点面板 -->
        <div class="border-t border-line/70 p-3 shrink-0 max-h-[45%] overflow-y-auto">
          <div class="flex items-center gap-1.5 mb-2">
            <Sparkles class="w-3.5 h-3.5 text-brand-soft" />
            <span class="text-[12px] font-medium">节点</span>
            <span class="text-[10px] text-faint ml-auto">点击添加</span>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <button
              v-for="t in NODE_PALETTE"
              :key="t"
              class="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left transition hover:translate-y-[-1px]"
              :class="[nodeTheme(t).accentBorder, nodeTheme(t).accentBg]"
              :title="nodeTheme(t).description"
              @click="wf.addNode(t)"
            >
              <component :is="nodeTheme(t).icon" class="w-3.5 h-3.5 shrink-0" :class="nodeTheme(t).accentText" />
              <span class="text-[11px] truncate text-txt">{{ nodeTheme(t).label }}</span>
            </button>
          </div>
        </div>
      </aside>

      <!-- 画布 -->
      <div class="flex-1 min-w-0 relative">
        <VueFlow ref="flow"
          :nodes="(wf.nodes as any)"
          :edges="(displayedEdges as any)"
          :node-types="nodeTypes"
          :nodes-draggable="true"
          :nodes-connectable="true"
          :elements-selectable="true"
          :snap-to-grid="true"
          :snap-grid="[16, 16]"
          :delete-key-code="['Backspace', 'Delete']"
          :apply-default="false"
          fit-view-on-init
          class="agent-canvas"
          @nodes-change="wf.onNodesChange"
          @edges-change="wf.onEdgesChange"
          @connect="wf.onConnect"
          @node-click="onSelectNode"
          @pane-click="onPaneClick"
        >
          <Background :gap="16" pattern-color="#ffffff0d" />
          <Controls position="bottom-left" />
          <MiniMap position="bottom-right" pannable zoomable class="!bg-ink-900/80 !border-line/50" />
          <Panel position="top-right">
            <div class="flex items-center gap-1 rounded-lg bg-ink-900/85 border border-line/70 px-2 py-1 text-[10.5px] text-faint backdrop-blur">
              <span>{{ wf.nodes.length }} 节点</span>
              <span class="text-line2">·</span>
              <span>{{ wf.edges.length }} 连线</span>
            </div>
          </Panel>
        </VueFlow>
        <div v-if="!wf.nodes.length" class="absolute inset-x-0 top-14 bottom-4 lg:bottom-28 overflow-y-auto flex px-6 py-2 lg:px-12">
         <StartCards title="从一段创意到完整作品" note="选择模板搭建流程，拖动节点调整布局。点击节点查看配置，运行后在下方查看记录。" :entries="samples" @select="i=>loadTpl(TEMPLATES[i])"/>
        </div>
        <button v-if="wf.selectedNodeId && !rightOpen" class="absolute top-14 right-3 z-10 btn-ghost" @click="rightOpen=true">节点属性</button>
        <button v-if="leftOpen" class="absolute top-3 left-1 z-20 btn-ghost h-8 w-8 hidden min-[961px]:grid" title="收起节点栏" @click="leftOpen=false"><X class="w-4 h-4"/></button>
        <!-- 移动端左栏开关 -->
        <button v-if="!leftOpen" class="absolute top-3 left-3 z-10 btn-ghost h-8 px-2 text-[11px]" @click="leftOpen = true">
          <ChevronRight class="w-3.5 h-3.5" />节点
        </button>

      </div>

      <!-- 右栏：属性 -->
      <aside class="shrink-0 border-l bg-ink-900 border-line/70 w-[280px] flex-col" :class="rightOpen ? 'flex' : 'hidden'">
        <button class="btn-ghost h-9 shrink-0" @click="rightOpen=false">收起属性面板 ×</button>
        <InspectorPanel />
      </aside>
    </div>

    <!-- 底部执行面板 -->
    <RunPanel v-model="runPanelOpen" />
  </div>
</template>

<style scoped>
.agent-canvas :deep(.vue-flow__edge-path) {
  stroke: #4b4b6a;
  stroke-width: 1.5;
}
.agent-canvas :deep(.vue-flow__edge.selected .vue-flow__edge-path),
.agent-canvas :deep(.vue-flow__edge:hover .vue-flow__edge-path) {
  stroke: #7c5cff;
  stroke-width: 2;
}
.agent-canvas :deep(.vue-flow__connection-path) {
  stroke: #7c5cff;
  stroke-width: 2;
}
.agent-canvas :deep(.vue-flow__minimap) {
  border-radius: 10px;
  overflow: hidden;
}
</style>
