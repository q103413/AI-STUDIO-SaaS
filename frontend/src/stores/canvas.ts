import { defineStore } from 'pinia'
import { ref } from 'vue'
import { uid, type CanvasItem, type CanvasSelection, type CanvasTool, type OutpaintDirection } from '@/data/canvasDefs'

const MAX_UNDO = 60

export const useCanvasStore = defineStore('canvas', () => {
  const items = ref<CanvasItem[]>([])
  const selectedIds = ref<string[]>([])
  const tool = ref<CanvasTool>('select')
  const selection = ref<CanvasSelection | null>(null)
  const zoom = ref(1)
  const aiConnected = ref(false) // 后端无 AI 编辑接口，固定未接入
  const prompt = ref('')
  const outpaintDirection = ref<OutpaintDirection>('right')
  const maskVisible = ref(true)

  const undoStack = ref<string[]>([])
  const redoStack = ref<string[]>([])

  function snapshot(): string {
    return JSON.stringify(items.value)
  }

  function pushUndo() {
    undoStack.value.push(snapshot())
    if (undoStack.value.length > MAX_UNDO) undoStack.value.shift()
    redoStack.value = []
  }

  function undo() {
    const s = undoStack.value.pop()
    if (s == null) return
    redoStack.value.push(snapshot())
    items.value = JSON.parse(s) as CanvasItem[]
    selectedIds.value = selectedIds.value.filter((id) => items.value.some((it) => it.id === id))
  }

  function redo() {
    const s = redoStack.value.pop()
    if (s == null) return
    undoStack.value.push(snapshot())
    items.value = JSON.parse(s) as CanvasItem[]
    selectedIds.value = selectedIds.value.filter((id) => items.value.some((it) => it.id === id))
  }

  function setTool(t: CanvasTool) {
    tool.value = t
    if (t !== 'select') selectedIds.value = []
  }

  function setSelected(ids: string[]) {
    selectedIds.value = ids
  }

  function addItem(item: CanvasItem) {
    pushUndo()
    items.value.push(item)
    selectedIds.value = [item.id]
  }

  function removeItems(ids: string[]) {
    if (!ids.length) return
    pushUndo()
    items.value = items.value.filter((it) => !ids.includes(it.id))
    selectedIds.value = []
  }

  /** 更新单个元素（拖拽/变换回写，不产生撤销点） */
  function patchItem(id: string, patch: Partial<CanvasItem>) {
    const it = items.value.find((x) => x.id === id)
    if (it) Object.assign(it, patch)
  }

  /** 排序：上移 / 下移 / 置顶 / 置底（产生撤销点） */
  function reorder(id: string, dir: 'up' | 'down' | 'top' | 'bottom') {
    const idx = items.value.findIndex((x) => x.id === id)
    if (idx < 0) return
    pushUndo()
    const arr = [...items.value]
    const [it] = arr.splice(idx, 1)
    if (dir === 'top') arr.push(it)
    else if (dir === 'bottom') arr.unshift(it)
    else if (dir === 'up') arr.splice(Math.min(idx + 1, arr.length), 0, it)
    else arr.splice(Math.max(idx - 1, 0), 0, it)
    items.value = arr
  }

  function toggleVisible(id: string) {
    const it = items.value.find((x) => x.id === id)
    if (it) it.visible = !it.visible
  }

  function toggleLock(id: string) {
    const it = items.value.find((x) => x.id === id)
    if (it) it.locked = !it.locked
  }

  function setSelection(sel: CanvasSelection | null) {
    selection.value = sel
  }

  function clearAll() {
    pushUndo()
    items.value = []
    selectedIds.value = []
    selection.value = null
  }

  function makeText(x: number, y: number): CanvasItem {
    return {
      id: uid('txt'),
      kind: 'text',
      name: '文本',
      x,
      y,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      text: '双击编辑文本',
      fontSize: 28,
      fill: '#f8fafc',
      fontStyle: 'normal',
    }
  }

  function makeImage(src: string, name: string, w: number, h: number, x: number, y: number): CanvasItem {
    const max = 480
    const ratio = Math.min(1, max / Math.max(w, h))
    return {
      id: uid('img'),
      kind: 'image',
      name,
      x,
      y,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      src,
      width: Math.round(w * ratio),
      height: Math.round(h * ratio),
    }
  }

  function makeRect(x: number, y: number, w: number, h: number, fill: string): CanvasItem {
    return {
      id: uid('rect'),
      kind: 'rect',
      name: '矩形',
      x,
      y,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      visible: true,
      locked: false,
      w,
      h,
      fill,
      stroke: 'rgba(255,255,255,0.25)',
    }
  }

  return {
    items,
    selectedIds,
    tool,
    selection,
    zoom,
    aiConnected,
    prompt,
    outpaintDirection,
    maskVisible,
    undoStack,
    redoStack,
    pushUndo,
    undo,
    redo,
    setTool,
    setSelected,
    addItem,
    removeItems,
    patchItem,
    reorder,
    toggleVisible,
    toggleLock,
    setSelection,
    clearAll,
    makeText,
    makeImage,
    makeRect,
  }
})
