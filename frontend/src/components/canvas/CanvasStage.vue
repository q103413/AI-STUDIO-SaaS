<script setup lang="ts">
import Konva from 'konva'
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useCanvasStore } from '@/stores/canvas'
import { uid, type CanvasItem } from '@/data/canvasDefs'

const emit = defineEmits<{
  (e: 'edit-text', id: string): void
  (e: 'image-dropped', files: File[]): void
}>()

const store = useCanvasStore()
const containerRef = ref<HTMLDivElement | null>(null)

let stage: Konva.Stage | null = null
let gridLayer: Konva.Layer | null = null
let itemsLayer: Konva.Layer | null = null
let overlayLayer: Konva.Layer | null = null
let transformer: Konva.Transformer | null = null
let maskRect: Konva.Rect | null = null

const imageCache = new Map<string, HTMLImageElement>()
const nodeMap = new Map<string, Konva.Node>()
let resizeObserver: ResizeObserver | null = null
let spaceDown = false
let panning = false
let drawStart: { x: number; y: number; scale: number } | null = null

/* ---------- 工具函数 ---------- */
function loadImage(src: string): HTMLImageElement {
  if (imageCache.has(src)) return imageCache.get(src)!
  const img = new Image()
  img.onload=()=>itemsLayer?.batchDraw()
  img.src = src
  imageCache.set(src, img)
  return img
}

function buildNode(item: CanvasItem): Konva.Shape | null {
  const common = {
    id: item.id,
    x: item.x,
    y: item.y,
    rotation: item.rotation,
    scaleX: item.scaleX,
    scaleY: item.scaleY,
    opacity: item.opacity,
    visible: item.visible,
    draggable: store.tool === 'select' && !item.locked,
  }
  if (item.kind === 'image' && item.src) {
    const img = loadImage(item.src)
    const node = new Konva.Image({
      ...common,
      image: img,
      width: item.width ?? 100,
      height: item.height ?? 100,
      name: 'item',
    })
    return node
  }
  if (item.kind === 'text') {
    return new Konva.Text({
      ...common,
      text: item.text ?? '',
      fontSize: item.fontSize ?? 28,
      fill: item.fill ?? '#f8fafc',
      fontStyle: item.fontStyle ?? 'normal',
      name: 'item',
      perfectDrawEnabled: false,
    })
  }
  if (item.kind === 'rect') {
    return new Konva.Rect({
      ...common,
      width: item.w ?? 100,
      height: item.h ?? 100,
      fill: item.fill ?? '#8b5cf6',
      stroke: item.stroke ?? 'rgba(255,255,255,0.25)',
      strokeWidth: 1,
      name: 'item',
    })
  }
  return null
}

function rebuild() {
  if (!itemsLayer) return
  itemsLayer.destroyChildren()
  nodeMap.clear()
  for (const item of store.items) {
    const node = buildNode(item)
    if (node) {
      itemsLayer.add(node)
      nodeMap.set(item.id, node)
    }
  }
  itemsLayer.batchDraw()
  syncTransformer()
}

function syncTransformer() {
  if (!transformer) return
  const nodes = store.selectedIds.map((id) => nodeMap.get(id)).filter(Boolean) as Konva.Shape[]
  transformer.nodes(nodes)
  transformer.getLayer()?.batchDraw()
}

function bindEvents(node: Konva.Node, item: CanvasItem) {
  node.on('click', (e) => {
    if (store.tool !== 'select') return
    e.cancelBubble = true
    if (e.evt.shiftKey) {
      const set = new Set(store.selectedIds)
      if (set.has(item.id)) set.delete(item.id)
      else set.add(item.id)
      store.setSelected([...set])
    } else {
      store.setSelected([item.id])
    }
    syncTransformer()
  })
  node.on('dblclick', (e) => {
    if (item.kind === 'text') {
      e.cancelBubble = true
      emit('edit-text', item.id)
    }
  })
  node.on('dragend', () => {
    const n = node as Konva.Shape
    store.patchItem(item.id, { x: n.x(), y: n.y() })
  })
  node.on('transformend', () => {
    const n = node as Konva.Shape
    store.patchItem(item.id, {
      x: n.x(),
      y: n.y(),
      scaleX: n.scaleX(),
      scaleY: n.scaleY(),
      rotation: n.rotation(),
    })
  })
}

function initStage() {
  const el = containerRef.value
  if (!el) return
  const w = el.clientWidth || 1
  const h = el.clientHeight || 1

  stage = new Konva.Stage({ container: el, width: w, height: h })
  gridLayer = new Konva.Layer({ listening: false })
  itemsLayer = new Konva.Layer()
  overlayLayer = new Konva.Layer()

  // 网格背景（跟随 stage 缩放，画在 overlay 之下）
  stage.add(gridLayer)
  stage.add(itemsLayer)
  stage.add(overlayLayer)

  transformer = new Konva.Transformer({
    rotateEnabled: true,
    borderStroke: '#8b5cf6',
    borderStrokeWidth: 1.5,
    anchorSize: 9,
    anchorCornerRadius: 2,
    anchorStroke: '#8b5cf6',
    anchorFill: '#0d0e11',
    keepRatio: true,
    boundBoxFunc: (oldBox, newBox) => (newBox.width < 6 || newBox.height < 6 ? oldBox : newBox),
  })
  overlayLayer.add(transformer)

  drawGrid()

  /* 缩放 */
  stage.on('wheel', (e) => {
    e.evt.preventDefault()
    if (!stage) return
    const scaleBy = 1.06
    const oldScale = stage.scaleX()
    const pointer = stage.getPointerPosition()
    if (!pointer) return
    const mousePointTo = { x: (pointer.x - stage.x()) / oldScale, y: (pointer.y - stage.y()) / oldScale }
    const dir = e.evt.deltaY > 0 ? 1 / scaleBy : scaleBy
    const newScale = Math.min(4, Math.max(0.15, oldScale * dir))
    stage.scale({ x: newScale, y: newScale })
    stage.position({ x: pointer.x - mousePointTo.x * newScale, y: pointer.y - mousePointTo.y * newScale })
    store.zoom = newScale
    drawGrid()
    stage.batchDraw()
  })

  /* 空白区域交互：平移 / 取消选中 / 放置文本 / 画矩形 / 画选区 */
  stage.on('mousedown touchstart', (e) => {
    const clickedEmpty = e.target === stage
    if (store.tool === 'mask' || (clickedEmpty && ['rect','text'].includes(store.tool))) {
      const p = stage!.getPointerPosition()
      if (p) drawStart = { x: p.x, y: p.y, scale: stage!.scaleX() }
      return
    }
    if (clickedEmpty && store.tool === 'select') {
      if (e.evt.shiftKey) {
        // shift 点空白不取消多选
      } else {
        store.setSelected([])
        syncTransformer()
      }
    }
    if (store.tool === 'pan' || (clickedEmpty && spaceDown)) {
      panning = true
      stage!.draggable(true)
    }
  })

  stage.on('mousemove touchmove', () => {
    if (drawStart && stage) {
      const pos = stage.getPointerPosition()
      if (!pos) return
      drawShapePreview(pos)
    }
  })

  stage.on('mouseup touchend', () => {
    if (drawStart && stage) {
      const pos = stage.getPointerPosition()
      if (pos) finishDraw(pos)
      drawStart = null
    }
    if (panning) {
      panning = false
      stage?.draggable(false)
    }
  })

  rebuild()
}

function drawShapePreview(pos: { x: number; y: number }) {
  if (!drawStart || !stage || !overlayLayer) return
  const s = drawStart.scale ?? 1
  const start = { x: (drawStart.x - stage.x()) / s, y: (drawStart.y - stage.y()) / s }
  const cur = { x: (pos.x - stage.x()) / s, y: (pos.y - stage.y()) / s }
  const x = Math.min(start.x, cur.x)
  const y = Math.min(start.y, cur.y)
  const w = Math.abs(cur.x - start.x)
  const h = Math.abs(cur.y - start.y)

  if (store.tool === 'mask' || store.tool === 'rect') {
    if (!maskRect) {
      maskRect = new Konva.Rect({ listening:false, fill: 'rgba(139,92,246,0.12)', stroke: '#8b5cf6', strokeWidth: 1.5, dash: [6, 4] })
      overlayLayer?.add(maskRect)
    }
    maskRect.position({ x, y })
    maskRect.size({ width: w, height: h })
    maskRect.visible(true)
    overlayLayer?.batchDraw()
  }
}

function finishDraw(pos: { x: number; y: number }) {
  if (!drawStart || !stage) return
  const s = drawStart.scale ?? 1
  const start = { x: (drawStart.x - stage.x()) / s, y: (drawStart.y - stage.y()) / s }
  const cur = { x: (pos.x - stage.x()) / s, y: (pos.y - stage.y()) / s }
  const x = Math.min(start.x, cur.x)
  const y = Math.min(start.y, cur.y)
  const w = Math.abs(cur.x - start.x)
  const h = Math.abs(cur.y - start.y)

  if (maskRect) {
    maskRect.visible(false)
    overlayLayer?.batchDraw()
  }

  if (w < 3 || h < 3) {
    if (store.tool === 'text') {
      store.addItem(store.makeText(x, y))
      emit('edit-text', store.items[store.items.length - 1].id)
    }
    return
  }

  if (store.tool === 'rect') {
    store.addItem(store.makeRect(x, y, w, h, '#8b5cf6'))
  } else if (store.tool === 'mask') {
    store.setSelection({ x, y, width: w, height: h })
    store.setTool('select')
  }
}

function drawGrid() {
  if (!gridLayer || !stage) return
  gridLayer.destroyChildren()
  const w = stage.width()
  const h = stage.height()
  const s = stage.scaleX()
  const step = 40 * s
  gridLayer.add(
    new Konva.Rect({
      x: -stage.x(),
      y: -stage.y(),
      width: w,
      height: h,
      fill: 'rgba(13,14,17,0)',
      listening: false,
    }),
  )
  // 网格点阵（轻量）
  const dots: Konva.Circle[] = []
  const gx0 = (-stage.x() % step + step) % step
  const gy0 = (-stage.y() % step + step) % step
  for (let x = gx0; x <= w; x += step) {
    for (let y = gy0; y <= h; y += step) {
      dots.push(
        new Konva.Circle({
          x,
          y,
          radius: 1.2 / s,
          fill: 'rgba(148,163,184,0.25)',
          listening: false,
        }),
      )
    }
  }
  gridLayer.add(...dots)
  gridLayer.batchDraw()
}

function handleResize() {
  const el = containerRef.value
  if (!el || !stage) return
  stage.size({ width: el.clientWidth, height: el.clientHeight })
  drawGrid()
}

/* ---------- 拖入图片 ---------- */
function onDrop(e: DragEvent) {
  const files = Array.from(e.dataTransfer?.files ?? []).filter((f) => f.type.startsWith('image/'))
  if (files.length) emit('image-dropped', files)
}

/* ---------- 对外 API ---------- */
function addImageToCanvas(src: string, name: string, w: number, h: number) {
  if (!stage) return
  const cx = (stage.width() / 2 - stage.x()) / stage.scaleX()
  const cy = (stage.height() / 2 - stage.y()) / stage.scaleY()
  const layer=store.makeImage(src,name,w,h,0,0)
  const factor=Math.min(1.7,stage.width()*.83/(layer.width||1),stage.height()*.8/(layer.height||1))
  layer.width=Math.round((layer.width||1)*factor)
  layer.height=Math.round((layer.height||1)*factor)
  layer.x=cx-layer.width/2
  layer.y=cy-layer.height/2
  store.addItem(layer)
}

function zoomBy(factor: number) {
  if (!stage) return
  const oldScale = stage.scaleX()
  const newScale = Math.min(4, Math.max(0.15, oldScale * factor))
  const cx = stage.width() / 2
  const cy = stage.height() / 2
  const mousePointTo = { x: (cx - stage.x()) / oldScale, y: (cy - stage.y()) / oldScale }
  stage.scale({ x: newScale, y: newScale })
  stage.position({ x: cx - mousePointTo.x * newScale, y: cy - mousePointTo.y * newScale })
  store.zoom = newScale
  drawGrid()
  stage.batchDraw()
}

function resetView() {
  if (!stage) return
  stage.scale({ x: 1, y: 1 })
  stage.position({ x: 0, y: 0 })
  store.zoom = 1
  drawGrid()
  stage.batchDraw()
}

// Capture the artwork without the selection overlay, in logical canvas coordinates.
function sampleArt(area?: {x:number;y:number;width:number;height:number}) {
  if (!stage || !itemsLayer || !itemsLayer.getChildren().some(n=>n.visible())) return
  const zoom = stage.scaleX()
  const rect = area ? {x:area.x*zoom+stage.x(),y:area.y*zoom+stage.y(),width:area.width*zoom,height:area.height*zoom} : itemsLayer.getClientRect()
  if(!rect.width || !rect.height) return
  const pixelRatio=Math.min(2/zoom, 2400/Math.max(rect.width,rect.height))
  return {image:itemsLayer.toCanvas({...rect,pixelRatio}),x:(rect.x-stage.x())/zoom,y:(rect.y-stage.y())/zoom,width:rect.width/zoom,height:rect.height/zoom}
}

function exportPNG(): string | null {
  if (!stage) return null
  if(!itemsLayer||!itemsLayer.getChildren().some(n=>n.visible()))return null
  const bounds=itemsLayer.getClientRect()
  if(!bounds.width||!bounds.height)return null
  return itemsLayer.toDataURL({...bounds,pixelRatio:Math.min(2,4096/Math.max(bounds.width,bounds.height)),mimeType:'image/png'})
}

/* ---------- 生命周期 ---------- */
onMounted(async () => {
  await nextTick()
  initStage()
  resizeObserver = new ResizeObserver(handleResize)
  if (containerRef.value) resizeObserver.observe(containerRef.value)
  // 兜底：部分环境（如某些嵌入式 webview）ResizeObserver 不派发，窗口 resize 也能触发自适应
  window.addEventListener('resize', handleResize)
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
})

function onKeyDown(e: KeyboardEvent) {
  if(document.querySelector('dialog[open]'))return
  if (e.code === 'Space' && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
    spaceDown = true
    e.preventDefault()
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
    e.preventDefault()
    store.undo()
  }
  if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
    e.preventDefault()
    store.redo()
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && store.selectedIds.length) {
    if (!(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
      e.preventDefault()
      store.removeItems(store.selectedIds)
    }
  }
}

function onKeyUp(e: KeyboardEvent) {
  if (e.code === 'Space') spaceDown = false
}

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('keyup', onKeyUp)
  stage?.destroy()
  stage = null
})

/* items 深度变更 → 重建节点（undo/redo/增删/排序/属性编辑） */
watch(
  () => store.items,
  () => {
    nextTick(() => rebuild())
  },
  { deep: true },
)

/* 工具切换 → 刷新 draggable 与选中 */
watch(
  () => store.tool,
  () => {
    if (store.tool !== 'select') store.setSelected([])
    rebuild()
  },
)

watch(()=>store.selection, sel=>{
  if(!maskRect)return
  if(sel)maskRect.setAttrs(sel)
  maskRect.visible(!!sel)
  overlayLayer?.batchDraw()
})

/* 选中变化 → 同步 Transformer */
watch(
  () => store.selectedIds,
  () => syncTransformer(),
  { deep: true },
)

defineExpose({
  addImageToCanvas,
  zoomBy,
  resetView,
  exportPNG, sampleArt,
  onDrop,
})
</script>

<template>
  <div
    ref="containerRef"
    class="relative w-full h-full overflow-hidden bg-ink-950 select-none"
    :style="{ cursor: store.tool === 'pan' || spaceDown ? 'grab' : store.tool === 'text' ? 'text' : 'default' }"
    @dragover.prevent
    @drop.prevent="onDrop"
  >
    <!-- 中心原点标记（跟随 stage 平移缩放） -->
    <div class="absolute inset-0 pointer-events-none">
      <div class="text-[10px] text-faint absolute bottom-3 left-3 tabular-nums">
        {{ Math.round(store.zoom * 100) }}%
      </div>
    </div>
  </div>
</template>
