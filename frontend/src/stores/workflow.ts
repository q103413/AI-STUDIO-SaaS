import {visiting} from '@/api/experience'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { applyNodeChanges, applyEdgeChanges, addEdge } from '@vue-flow/core'
import type { NodeChange, EdgeChange, Connection, GraphNode, GraphEdge } from '@vue-flow/core'
import type { WFNode, WFEdge, Workflow, WorkflowNodeType, WorkflowNodeData, NodeRunStatus, RunLog } from '@/types/workflow'
import { NODE_CAPABILITIES } from '@/types/workflow'
import { nodeTheme } from '@/data/workflowDefs'

const storageKey = () => (visiting.value ? "guest-" : "") + 'ai-studio-workflows'
const MAX_UNDO = 50

interface Snapshot {
  nodes: WFNode[]
  edges: WFEdge[]
}

function loadAll(): Workflow[] {
  try {
    const raw = localStorage.getItem(storageKey())
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

function persist(list: Workflow[]) {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(list))
  } catch {
    /* ignore */
  }
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T
}

function uid(prefix = 'n'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`
}

/** 构造节点（Node 类型不含运行时字段，Vue Flow 初始化时自动补全） */
function makeNode(type: WorkflowNodeType, position: { x: number; y: number }, data: WorkflowNodeData, id?: string): WFNode {
  return { id: id ?? uid(type), type, position, data }
}

function makeEdge(source: string, target: string): WFEdge {
  return { id: uid('e'), source, target }
}

export const useWorkflowStore = defineStore('workflow', () => {
  const workflows = ref<Workflow[]>(loadAll())
  const currentId = ref('')
  const nodes = ref<WFNode[]>([])
  const edges = ref<WFEdge[]>([])
  const selectedNodeId = ref('')
  const running = ref(false)
  const logs = ref<RunLog[]>([])
  const dirty = ref(false)

  const undoStack = ref<Snapshot[]>([])
  const redoStack = ref<Snapshot[]>([])

  const current = computed<Workflow | null>(() => workflows.value.find((w) => w.id === currentId.value) ?? null)
  const selectedNode = computed<WFNode | null>(() => nodes.value.find((n) => n.id === selectedNodeId.value) ?? null)

  let logSeed = 1
  function pushLog(level: RunLog['level'], text: string) {
    logs.value.push({ id: logSeed++, time: new Date().toLocaleTimeString('zh-CN', { hour12: false }), level, text })
    if (logs.value.length > 200) logs.value.splice(0, logs.value.length - 200)
  }
  function clearLogs() {
    logs.value = []
  }

  /* ---------- 工作流增删改查 ---------- */
  function newWorkflow(name = '未命名工作流') {
    const w: Workflow = {
      id: uid('wf'),
      name,
      description: '',
      nodes: [],
      edges: [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    workflows.value = [w, ...workflows.value]
    persist(workflows.value)
    currentId.value = w.id
    nodes.value = []
    edges.value = []
    selectedNodeId.value = ''
    dirty.value = false
    clearLogs()
    pushLog('info', `已新建工作流「${name}」`)
    return w
  }

  function saveWorkflow() {
    if (!currentId.value) return
    const w = workflows.value.find((x) => x.id === currentId.value)
    if (!w) return
    w.nodes = clone(nodes.value) as unknown as Workflow['nodes']
    w.edges = clone(edges.value) as unknown as Workflow['edges']
    w.updated_at = new Date().toISOString()
    persist(workflows.value)
    dirty.value = false
    pushLog('ok', `已保存工作流「${w.name}」`)
  }

  function loadWorkflow(id: string) {
    const w = workflows.value.find((x) => x.id === id)
    if (!w) return
    currentId.value = id
    nodes.value = clone(w.nodes) as unknown as WFNode[]
    edges.value = clone(w.edges) as unknown as WFEdge[]
    selectedNodeId.value = ''
    dirty.value = false
    clearLogs()
    pushLog('info', `已加载工作流「${w.name}」`)
  }

  function deleteWorkflow(id: string) {
    workflows.value = workflows.value.filter((w) => w.id !== id)
    persist(workflows.value)
    if (currentId.value === id) {
      currentId.value = ''
      nodes.value = []
      edges.value = []
    }
  }

  /* ---------- 撤销 / 重做 ---------- */
  function pushUndo() {
    undoStack.value.push({ nodes: clone(nodes.value), edges: clone(edges.value) })
    if (undoStack.value.length > MAX_UNDO) undoStack.value.shift()
    redoStack.value = []
  }

  function undo() {
    const s = undoStack.value.pop()
    if (!s) return
    redoStack.value.push({ nodes: clone(nodes.value), edges: clone(edges.value) })
    nodes.value = s.nodes
    edges.value = s.edges
    dirty.value = true
    pushLog('info', '已撤销')
  }

  function redo() {
    const s = redoStack.value.pop()
    if (!s) return
    undoStack.value.push({ nodes: clone(nodes.value), edges: clone(edges.value) })
    nodes.value = s.nodes
    edges.value = s.edges
    dirty.value = true
    pushLog('info', '已重做')
  }

  /* ---------- 节点 / 边操作 ---------- */
  function addNode(type: WorkflowNodeType, position?: { x: number; y: number }) {
    pushUndo()
    const theme = nodeTheme(type)
    const cap = NODE_CAPABILITIES[type]
    const node = makeNode(
      type,
      position ?? { x: 120 + Math.random() * 80, y: 120 + Math.random() * 80 },
      {
        label: theme.label,
        status: 'waiting',
        note: cap.executable ? undefined : cap.note,
        params: {},
      },
    )
    nodes.value = [...nodes.value, node]
    selectedNodeId.value = node.id
    dirty.value = true
    pushLog('info', `添加节点「${theme.label}」${cap.executable ? '' : '（编排占位）'}`)
    return node
  }

  function onNodesChange(changes: NodeChange[]) {
    const structural = changes.some(
      (c) => c.type === 'add' || c.type === 'remove' || (c.type === 'position' && c.dragging === false),
    )
    if (structural) pushUndo()
    nodes.value = applyNodeChanges(changes, nodes.value as unknown as GraphNode[]) as unknown as WFNode[]
    if (structural) dirty.value = true
  }

  function onEdgesChange(changes: EdgeChange[]) {
    const structural = changes.some((c) => c.type === 'add' || c.type === 'remove')
    if (structural) pushUndo()
    edges.value = applyEdgeChanges(changes, edges.value as unknown as GraphEdge[]) as unknown as WFEdge[]
    if (structural) dirty.value = true
  }

  function onConnect(connection: Connection) {
    pushUndo()
    edges.value = addEdge({ ...connection, id: uid('e') }, edges.value as unknown as GraphEdge[]) as unknown as WFEdge[]
    dirty.value = true
    pushLog('info', `连接 ${connection.source} → ${connection.target}`)
  }

  function removeSelectedNodes() {
    const ids = new Set(nodes.value.filter((n) => n.selected).map((n) => n.id))
    if (!ids.size) return
    pushUndo()
    nodes.value = nodes.value.filter((n) => !ids.has(n.id))
    edges.value = edges.value.filter((e) => !ids.has(e.source) && !ids.has(e.target))
    dirty.value = true
    pushLog('info', `删除 ${ids.size} 个节点`)
  }

  function duplicateSelected() {
    const sel = nodes.value.filter((n) => n.selected)
    if (!sel.length) return
    pushUndo()
    const created: WFNode[] = sel.map((n) => ({
      ...clone(n),
      id: uid(n.type ?? 'node'),
      position: { x: n.position.x + 40, y: n.position.y + 40 },
      selected: false,
      data: { ...clone(n.data), status: 'waiting' as NodeRunStatus },
    }))
    nodes.value = [...nodes.value, ...created]
    dirty.value = true
    pushLog('info', `复制 ${created.length} 个节点`)
  }

  function selectAll() {
    nodes.value = nodes.value.map((n) => ({ ...n, selected: true }))
  }

  /* ---------- 自动布局（BFS 分层） ---------- */
  function autoLayout(recordUndo = true) {
    if (!nodes.value.length) return
    if (recordUndo) pushUndo()
    const layerOf = new Map<string, number>()
    const visited = new Set<string>()
    const starts = nodes.value.filter((n) => !edges.value.some((e) => e.target === n.id))
    const queue: string[] = starts.length ? starts.map((n) => n.id) : [nodes.value[0].id]
    queue.forEach((id, i) => {
      layerOf.set(id, i)
      visited.add(id)
    })
    while (queue.length) {
      const id = queue.shift()!
      const layer = layerOf.get(id) ?? 0
      for (const e of edges.value) {
        if (e.source === id && !visited.has(e.target)) {
          visited.add(e.target)
          layerOf.set(e.target, layer + 1)
          queue.push(e.target)
        }
      }
    }
    for (const n of nodes.value) {
      if (!visited.has(n.id)) {
        layerOf.set(n.id, Math.max(0, ...layerOf.values()) + 1)
        visited.add(n.id)
      }
    }
    const byLayer = new Map<number, string[]>()
    for (const [id, layer] of layerOf) {
      const arr = byLayer.get(layer) ?? []
      arr.push(id)
      byLayer.set(layer, arr)
    }
    const GAP_X = 260
    const GAP_Y = 120
    const layers = [...byLayer.entries()].sort((a, b) => a[0] - b[0])
    const pos = new Map<string, { x: number; y: number }>()
    layers.forEach(([layer, ids], li) => {
      ids.forEach((id, ri) => {
        pos.set(id, { x: li * GAP_X, y: ri * GAP_Y })
      })
    })
    nodes.value = nodes.value.map((n) => ({ ...n, position: pos.get(n.id) ?? n.position }))
    dirty.value = true
    pushLog('info', '已自动布局')
  }

  /* ---------- Agent 规划：自然语言 → 节点图 ---------- */
  function planWorkflow(brief: string) {
    if (!brief.trim()) return
    pushUndo()
    const hasImage = /图|海报|封面|主视觉|写真|照片|形象|素材|设计|banner|品牌/i.test(brief)
    const hasVideo = /视频|短片|分镜|镜头|动画|MV|宣传|广告|营销|品牌/i.test(brief)
    const hasDoc = /文案|文档|脚本|简报|大纲|合同|方案|策划|宣传/i.test(brief)
    const needs = [
      hasImage ? 'image_gen' : null,
      hasVideo ? 'video_gen' : null,
      hasDoc ? 'doc_gen' : null,
    ].filter(Boolean) as WorkflowNodeType[]
    if (!needs.length) {
      pushLog('warn', '没识别出明确的创作类型，默认按「图像生成」规划')
      needs.push('image_gen')
    }

    const newNodes: WFNode[] = []
    const newEdges: WFEdge[] = []
    const startId = uid('start')
    const inputId = uid('input')
    const promptId = uid('prompt')
    const outputId = uid('output')

    newNodes.push(
      makeNode('start', { x: 0, y: 0 }, { label: '开始', status: 'waiting' }, startId),
      makeNode('input', { x: 0, y: 0 }, { label: '输入', status: 'waiting', params: { brief } }, inputId),
      makeNode('prompt', { x: 0, y: 0 }, { label: '提示词', status: 'waiting', params: { brief } }, promptId),
    )
    newEdges.push(makeEdge(startId, inputId))
    newEdges.push(makeEdge(inputId, promptId))

    let prev = promptId
    for (const type of needs) {
      const id = uid(type)
      newNodes.push(makeNode(type, { x: 0, y: 0 }, { label: nodeTheme(type).label, status: 'waiting', params: { prompt: brief } }, id))
      newEdges.push(makeEdge(prev, id))
      prev = id
    }
    newNodes.push(makeNode('output', { x: 0, y: 0 }, { label: '输出', status: 'waiting' }, outputId))
    newEdges.push(makeEdge(prev, outputId))

    nodes.value = newNodes
    edges.value = newEdges
    selectedNodeId.value = ''
    dirty.value = true
    autoLayout(false)
    pushLog('ok', `Agent 规划完成：识别出 ${needs.map((t) => nodeTheme(t).label).join('、')}`)
  }

  /* ---------- 执行（只对可执行节点真实提交 job） ---------- */
  function setNodeStatus(id: string, status: NodeRunStatus, extra?: { error?: string; output?: unknown }) {
    const n = nodes.value.find((x) => x.id === id)
    if (!n) return
    n.data.status = status
    if (extra?.error !== undefined) n.data.error = extra.error
    if (extra?.output !== undefined) n.data.output = extra.output
  }

  function resetRunState() {
    nodes.value = nodes.value.map((n) => ({
      ...n,
      data: { ...n.data, status: 'waiting' as NodeRunStatus, error: undefined, output: undefined },
    }))
  }

  return {
    workflows, currentId, current, nodes, edges, selectedNodeId, selectedNode, running, logs, dirty,
    undoStack, redoStack,
    pushLog, clearLogs,
    newWorkflow, saveWorkflow, loadWorkflow, deleteWorkflow,
    undo, redo, addNode, onNodesChange, onEdgesChange, onConnect,
    removeSelectedNodes, duplicateSelected, selectAll, autoLayout, planWorkflow,
    setNodeStatus, resetRunState,
  }
})
