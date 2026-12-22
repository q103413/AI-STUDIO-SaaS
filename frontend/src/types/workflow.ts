/**
 * Agent Studio 可视化工作流数据模型。
 *
 * 设计目标：为后续 Go 后端工作流引擎预留清晰的序列化边界 —— 前端用 Vue Flow 的
 * nodes/edges 直接渲染，保存时 `toObject()` 得到的 JSON 结构即可直接落库；后端
 * 未来只需按同样的 { id, type, position, data } / { id, source, target } 结构
 * 建表（workflows / workflow_nodes / workflow_edges）即可复用，无需改前端。
 */

/** 节点类型：与「后端支持能力」一一对应，不可随意增删 */
export type WorkflowNodeType =
  | 'start'
  | 'input'
  | 'prompt'
  | 'llm'
  | 'agent'
  | 'image_gen'
  | 'video_gen'
  | 'doc_gen'
  | 'output'

/** 节点运行状态（与任务状态机语义对齐，但独立于 job 状态） */
export type NodeRunStatus = 'waiting' | 'running' | 'success' | 'failed' | 'cancelled'

/** 节点能力边界：当前后端到底能不能真实执行这个节点 */
export interface NodeCapability {
  /** true = 有真实后端接口，false = 纯前端编排节点或占位 */
  executable: boolean
  /** 真实执行走的后端接口（仅 executable=true 时有值） */
  backend?: string
  /** 不支持的说明（executable=false 时必填，用于 UI 明确标注） */
  note?: string
}

/**
 * 后端能力边界表 —— 这是「不假装执行成功」的唯一事实来源。
 * image/video/doc 三个生成节点走真实 /api/jobs；llm/agent 当前后端没有独立接口，
 * 只能做前端编排占位，执行时明确标注「未接后端」，不得标记为 success。
 */
export const NODE_CAPABILITIES: Record<WorkflowNodeType, NodeCapability> = {
  start: { executable: false, note: '编排起点，前端逻辑节点' },
  input: { executable: false, note: '编排输入，前端逻辑节点' },
  prompt: { executable: false, note: '提示词节点，前端逻辑节点' },
  llm: { executable: false, note: '后端暂无独立 LLM 对话接口，仅编排占位' },
  agent: { executable: false, note: '规划节点，仅前端拆分，不产生产物' },
  image_gen: { executable: true, backend: 'POST /api/jobs（task_type=image）' },
  video_gen: { executable: true, backend: 'POST /api/jobs（task_type=video）' },
  doc_gen: { executable: true, backend: 'POST /api/jobs（task_type=doc）' },
  output: { executable: false, note: '编排输出，前端逻辑节点' },
}

/** 节点 data（Vue Flow node.data，必须带 index signature 以兼容 GraphNode 类型） */
export interface WorkflowNodeData {
  /** 节点显示名 */
  label: string
  /** 运行状态 */
  status: NodeRunStatus
  /** 失败/不支持时展示的原因 */
  error?: string
  /** 节点参数（生成节点存 ratio/duration/size 等） */
  params?: Record<string, unknown>
  /** 生成节点选中的模型 id */
  modelId?: string
  /** 执行备注（如 llm「未接后端」） */
  note?: string
  /** 执行产物（图片 URL / 视频 URL / 文档文本摘要） */
  output?: unknown
  [key: string]: unknown
}

/**
 * 工作流节点（前端渲染 + localStorage / 未来后端 workflows 表落库的统一 JSON 形态）。
 * 不直接使用 Vue Flow 的 GraphNode（其 class/events 字段递归引用自身，会让 TS 实例化过深），
 * 与 Vue Flow 交互处用 cast 衔接；结构上兼容 Node（id/type/position/data）。
 */
export interface WFNode {
  id: string
  type: WorkflowNodeType
  position: { x: number; y: number }
  data: WorkflowNodeData
  selected?: boolean
  [key: string]: unknown
}

export interface WFEdge {
  id: string
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
  selected?: boolean
  [key: string]: unknown
}

/** 工作流（localStorage 持久化；结构预留为后端 workflows 表） */
export interface Workflow {
  id: string
  name: string
  description?: string
  nodes: WFNode[]
  edges: WFEdge[]
  created_at: string
  updated_at: string
}

/** 工作流模板（首页「工作流模板」与新建入口复用） */
export interface WorkflowTemplate {
  id: string
  name: string
  description: string
  /** 生成节点图（不含坐标，由自动布局落位） */
  build: () => { nodes: WFNode[]; edges: WFEdge[] }
}

/** 执行日志行（底部执行面板） */
export interface RunLog {
  id: number
  time: string
  level: 'info' | 'ok' | 'warn' | 'err'
  text: string
}
