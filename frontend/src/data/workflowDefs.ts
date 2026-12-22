import type { Component } from 'vue'
import {
  Bot,
  Brain,
  CircleCheck,
  FileInput,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  Play,
  Video as VideoIcon,
} from 'lucide-vue-next'
import type { WorkflowNodeType } from '@/types/workflow'

/** 节点主题色（深色工作流编辑器风格，不同节点独立配色） */
export interface NodeTheme {
  type: WorkflowNodeType
  label: string
  english: string
  description: string
  icon: Component
  /** 图标/文字强调色 */
  accentText: string
  /** 节点描边色（选中时更亮） */
  accentBorder: string
  /** 节点头部/图标底背景 */
  accentBg: string
  /** 端口 handle 背景色 */
  port: string
  /** 输入端口数 / 输出端口数 */
  inputs: number
  outputs: number
}

export const NODE_THEMES: Record<WorkflowNodeType, NodeTheme> = {
  start: {
    type: 'start',
    label: '开始',
    english: 'Start',
    description: '工作流起点，从这里开始执行',
    icon: Play,
    accentText: 'text-ok',
    accentBorder: 'border-ok/60',
    accentBg: 'bg-ok/15',
    port: 'bg-ok',
    inputs: 0,
    outputs: 1,
  },
  input: {
    type: 'input',
    label: '输入',
    english: 'Input',
    description: '定义工作流输入（需求描述 / 参考素材）',
    icon: FileInput,
    accentText: 'text-aqua',
    accentBorder: 'border-aqua/60',
    accentBg: 'bg-aqua/15',
    port: 'bg-aqua',
    inputs: 0,
    outputs: 1,
  },
  prompt: {
    type: 'prompt',
    label: '提示词',
    english: 'Prompt',
    description: '编写 / 整理提示词，输出给生成节点',
    icon: MessageSquare,
    accentText: 'text-aqua',
    accentBorder: 'border-aqua/60',
    accentBg: 'bg-aqua/15',
    port: 'bg-aqua',
    inputs: 1,
    outputs: 1,
  },
  llm: {
    type: 'llm',
    label: 'LLM',
    english: 'LLM',
    description: '大语言模型处理（当前后端未接，仅编排占位）',
    icon: Brain,
    accentText: 'text-brand-soft',
    accentBorder: 'border-brand/60',
    accentBg: 'bg-brand/15',
    port: 'bg-brand',
    inputs: 1,
    outputs: 1,
  },
  agent: {
    type: 'agent',
    label: 'Agent',
    english: 'Agent',
    description: '智能规划节点（仅前端拆分，不产生产物）',
    icon: Bot,
    accentText: 'text-fuchsia-300',
    accentBorder: 'border-fuchsia-400/60',
    accentBg: 'bg-fuchsia-500/15',
    port: 'bg-fuchsia-400',
    inputs: 1,
    outputs: 1,
  },
  image_gen: {
    type: 'image_gen',
    label: '图像生成',
    english: 'Image Generation',
    description: '调用图像模型生成图片（真实后端接口）',
    icon: ImageIcon,
    accentText: 'text-brand-soft',
    accentBorder: 'border-brand/60',
    accentBg: 'bg-brand/15',
    port: 'bg-brand',
    inputs: 1,
    outputs: 1,
  },
  video_gen: {
    type: 'video_gen',
    label: '视频生成',
    english: 'Video Generation',
    description: '调用视频模型生成视频（真实后端接口）',
    icon: VideoIcon,
    accentText: 'text-aqua',
    accentBorder: 'border-aqua/60',
    accentBg: 'bg-aqua/15',
    port: 'bg-aqua',
    inputs: 1,
    outputs: 1,
  },
  doc_gen: {
    type: 'doc_gen',
    label: '文档生成',
    english: 'Document Generation',
    description: '调用文档模型生成 Markdown（真实后端接口）',
    icon: FileText,
    accentText: 'text-ok',
    accentBorder: 'border-ok/60',
    accentBg: 'bg-ok/15',
    port: 'bg-ok',
    inputs: 1,
    outputs: 1,
  },
  output: {
    type: 'output',
    label: '输出',
    english: 'Output',
    description: '汇总并输出最终成果',
    icon: CircleCheck,
    accentText: 'text-warn',
    accentBorder: 'border-warn/60',
    accentBg: 'bg-warn/15',
    port: 'bg-warn',
    inputs: 1,
    outputs: 0,
  },
}

/** 节点类型展示顺序（左侧节点面板） */
export const NODE_PALETTE: WorkflowNodeType[] = [
  'start',
  'input',
  'prompt',
  'llm',
  'agent',
  'image_gen',
  'video_gen',
  'doc_gen',
  'output',
]

export function nodeTheme(type: WorkflowNodeType): NodeTheme {
  return NODE_THEMES[type] ?? NODE_THEMES.prompt
}
