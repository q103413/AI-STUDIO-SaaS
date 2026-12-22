/**
 * AI Canvas 数据定义：画布元素类型、工具、选区与 AI 编辑指令。
 * 本模块只做真实的画布编辑与前端交互，AI 编辑后端尚未接入，统一走「未接入」态。
 */

export type CanvasTool = 'select' | 'pan' | 'text' | 'rect' | 'mask' | 'outpaint'

export type CanvasItemKind = 'image' | 'text' | 'rect' | 'line'

/** 画布元素（可序列化，供撤销/重做快照与保存） */
export interface CanvasItem {
  id: string
  kind: CanvasItemKind
  name: string
  x: number
  y: number
  rotation: number
  scaleX: number
  scaleY: number
  opacity: number
  visible: boolean
  locked: boolean
  /** image 专用 */
  src?: string
  width?: number
  height?: number
  /** text 专用 */
  text?: string
  fontSize?: number
  fill?: string
  fontStyle?: string
  /** rect 专用 */
  w?: number
  h?: number
  stroke?: string
  /** 局部选区（mask 工具产出） */
  mask?: { x: number; y: number; width: number; height: number }
}

/** 局部选区（用于 Inpainting / Mask 可视化） */
export interface CanvasSelection {
  x: number
  y: number
  width: number
  height: number
}

/** Outpainting 扩展方向 */
export type OutpaintDirection = 'left' | 'right' | 'top' | 'bottom'

export const CANVAS_TOOLS: { id: CanvasTool; name: string; hint: string }[] = [
  { id: 'select', name: '选择', hint: '点击选中，Shift 多选，拖动移动' },
  { id: 'pan', name: '平移', hint: '拖动画布平移视角' },
  { id: 'text', name: '文本', hint: '点击画布放置文本' },
  { id: 'rect', name: '矩形', hint: '拖出矩形色块 / 参考框' },
  { id: 'mask', name: '选区', hint: '拖出局部选区，用于 Inpainting / Mask' },
  { id: 'outpaint', name: '扩展', hint: '选择扩展方向后点击 AI 扩图（未接入）' },
]

export const TEXT_COLORS = ['#f8fafc', '#8b5cf6', '#6c8cff', '#22d3ee', '#34d399', '#f59e0b', '#ef4444', '#ec4899']

export const SHAPE_COLORS = ['#8b5cf6', '#6c8cff', '#22d3ee', '#34d399', '#f59e0b', '#ef4444', '#94a3b8', '#f8fafc']

/** Outpainting 方向定义 */
export const OUTPAINT_DIRECTIONS: { id: OutpaintDirection; label: string }[] = [
  { id: 'left', label: '向左扩展' },
  { id: 'right', label: '向右扩展' },
  { id: 'top', label: '向上扩展' },
  { id: 'bottom', label: '向下扩展' },
]

let seq = 0
export function uid(prefix = 'c'): string {
  seq += 1
  return `${prefix}-${Date.now().toString(36)}-${seq}`
}
