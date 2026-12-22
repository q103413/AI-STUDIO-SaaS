<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  Download,
  Expand,
  Hand,
  Layers,
  MousePointer2,
  Redo2,
  RotateCcw,
  Scan,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-vue-next'
import TopBar from '@/components/TopBar.vue'
import CanvasStage from '@/components/canvas/CanvasStage.vue'
import LayerPanel from '@/components/canvas/LayerPanel.vue'
import { useCanvasStore } from '@/stores/canvas'
import { useUiStore } from '@/stores/ui'
import { CANVAS_TOOLS, OUTPAINT_DIRECTIONS, SHAPE_COLORS, TEXT_COLORS, type CanvasTool } from '@/data/canvasDefs'

const store = useCanvasStore()
const ui = useUiStore()
const stageRef = ref<InstanceType<typeof CanvasStage> | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const refInput = ref<HTMLInputElement | null>(null)
const textEditOpen = ref(false)
const textEditValue = ref('')
const textEditId = ref('')

const refImages = ref<{ id: string; src: string; name: string; w: number; h: number }[]>([])

const toolIcon = (id: CanvasTool) => {
  const map: Record<CanvasTool, typeof MousePointer2> = {
    select: MousePointer2,
    pan: Hand,
    text: Type,
    rect: Square,
    mask: Scan,
    outpaint: Expand,
  }
  return map[id]
}

const canUndo = computed(() => store.undoStack.length > 0)
const canRedo = computed(() => store.redoStack.length > 0)
const hasSelection = computed(() => !!store.selection)

function onEditText(id: string) {
  const it = store.items.find((x) => x.id === id)
  if (!it) return
  textEditId.value = id
  textEditValue.value = it.text ?? ''
  textEditOpen.value = true
}

function commitText() {
  store.patchItem(textEditId.value, { text: textEditValue.value || '文本' })
  textEditOpen.value = false
}

function onImageDropped(files: File[]) {
  for (const f of files) {
    const reader = new FileReader()
    reader.onload = () => {
      const src = reader.result as string
      const img = new Image()
      img.onload = () => stageRef.value?.addImageToCanvas(src, f.name, img.naturalWidth, img.naturalHeight)
      img.src = src
    }
    reader.readAsDataURL(f)
  }
}

function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? []).filter((f) => f.type.startsWith('image/'))
  if (files.length) onImageDropped(files)
  input.value = ''
}

function onRefChange(e: Event) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? []).filter((f) => f.type.startsWith('image/'))
  for (const f of files) {
    const reader = new FileReader()
    reader.onload = () => {
      const src = reader.result as string
      const img = new Image()
      img.onload = () => refImages.value.push({ id: `ref-${Date.now()}`, src, name: f.name, w: img.naturalWidth, h: img.naturalHeight })
      img.src = src
    }
    reader.readAsDataURL(f)
  }
  input.value = ''
}

function addRefToCanvas(r: { src: string; name: string; w: number; h: number }) {
  stageRef.value?.addImageToCanvas(r.src, r.name, r.w, r.h)
}

function exportPng() {
  const url = stageRef.value?.exportPNG()
  if (!url) return
  const a = document.createElement('a')
  a.href = url
  a.download = `ai-canvas-${Date.now()}.png`
  a.click()
  ui.ok('已导出 PNG')
}

function aiEditBlocked() {
  ui.info('AI 编辑尚未接入', '后端暂无图像编辑接口，当前为前端交互演示')
}

function clearSelection() {
  store.setSelection(null)
}
</script>

<template>
  <div class="h-screen w-full flex flex-col overflow-hidden bg-ink-950">
    <TopBar />

    <div class="flex-1 flex min-h-0">
      <!-- 左侧工具栏 -->
      <aside class="w-[52px] shrink-0 border-r border-line/70 bg-ink-900 flex flex-col items-center py-3 gap-1.5">
        <button
          v-for="t in CANVAS_TOOLS"
          :key="t.id"
          class="btn-ghost !w-10 !h-10 rounded-lg flex-col gap-0.5"
          :class="store.tool === t.id ? '!bg-brand/15 !border !border-brand/40 !text-brand-soft' : ''"
          :title="`${t.name}：${t.hint}`"
          @click="store.setTool(t.id)"
        >
          <component :is="toolIcon(t.id)" class="w-4 h-4" />
          <span class="text-[9px] leading-none">{{ t.name }}</span>
        </button>
      </aside>

      <!-- 中间画布 -->
      <main class="flex-1 flex flex-col min-w-0 relative">
        <!-- 顶部工具条 -->
        <div class="h-11 px-3 flex items-center gap-1.5 border-b border-line/70 bg-ink-900/70 shrink-0">
          <button class="btn-ghost h-8 px-2.5" title="撤销 (Ctrl+Z)" :disabled="!canUndo" :class="{ 'opacity-40 pointer-events-none': !canUndo }" @click="store.undo()">
            <Undo2 class="w-4 h-4" />
          </button>
          <button class="btn-ghost h-8 px-2.5" title="重做 (Ctrl+Y)" :disabled="!canRedo" :class="{ 'opacity-40 pointer-events-none': !canRedo }" @click="store.redo()">
            <Redo2 class="w-4 h-4" />
          </button>
          <div class="h-6 w-px bg-line/70 mx-1" />
          <button class="btn-ghost h-8 px-2.5" title="缩小" @click="stageRef?.zoomBy(1 / 1.2)">
            <ZoomOut class="w-4 h-4" />
          </button>
          <span class="text-[11px] text-muted tabular-nums w-11 text-center">{{ Math.round(store.zoom * 100) }}%</span>
          <button class="btn-ghost h-8 px-2.5" title="放大" @click="stageRef?.zoomBy(1.2)">
            <ZoomIn class="w-4 h-4" />
          </button>
          <button class="btn-ghost h-8 px-2.5" title="重置视角" @click="stageRef?.resetView()">
            <RotateCcw class="w-4 h-4" />
          </button>
          <div class="h-6 w-px bg-line/70 mx-1" />
          <button class="btn-ghost h-8 px-2.5 text-[12px] gap-1.5" title="上传图片到画布" @click="fileInput?.click()">
            <Upload class="w-4 h-4" />图片
          </button>
          <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onFileChange" />
          <button class="btn-ghost h-8 px-2.5 text-[12px] gap-1.5" title="清空画布" @click="store.clearAll()">
            <Trash2 class="w-4 h-4" />清空
          </button>
          <div class="ml-auto" />
          <button class="btn-primary h-8 px-3 text-[12px] gap-1.5" title="导出 PNG" @click="exportPng">
            <Download class="w-4 h-4" />导出 PNG
          </button>
        </div>

        <!-- 画布 -->
        <CanvasStage
          ref="stageRef"
          class="flex-1"
          @edit-text="onEditText"
          @image-dropped="onImageDropped"
        />

        <!-- 底部提示 -->
        <div class="h-8 px-3 flex items-center gap-3 text-[11px] text-faint border-t border-line/70 bg-ink-900/70 shrink-0">
          <span>滚轮缩放</span>
          <span>·</span>
          <span>空格 + 拖拽平移</span>
          <span>·</span>
          <span>Shift 多选</span>
          <span>·</span>
          <span>Delete 删除</span>
          <span class="ml-auto" v-if="hasSelection">
            选区 {{ Math.round(store.selection!.width) }} × {{ Math.round(store.selection!.height) }}
          </span>
        </div>
      </main>

      <!-- 右侧面板 -->
      <aside class="w-[280px] shrink-0 border-l border-line/70 bg-ink-900 flex flex-col">
        <!-- 图层面板 -->
        <div class="h-[42%] min-h-0 border-b border-line/70">
          <LayerPanel />
        </div>

        <!-- AI 编辑 / 提示词 -->
        <div class="flex-1 min-h-0 flex flex-col">
          <div class="h-10 px-3 flex items-center gap-1.5 border-b border-line/70 shrink-0">
            <Wand2 class="w-3.5 h-3.5 text-brand-soft" />
            <span class="text-[12px] font-medium text-txt">AI 编辑</span>
            <span class="ml-auto chip text-[10px] bg-warn/15 text-warn border border-warn/30">未接入</span>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
            <!-- 局部选区 / Inpainting -->
            <section v-if="hasSelection" class="rounded-xl border border-brand/30 bg-brand/5 p-2.5 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-[11.5px] font-medium text-txt">局部选区（Inpainting）</span>
                <button class="btn-icon !w-6 !h-6" title="清除选区" @click="clearSelection"><X class="w-3.5 h-3.5" /></button>
              </div>
              <p class="text-[10px] text-muted">
                选区 {{ Math.round(store.selection!.x) }}, {{ Math.round(store.selection!.y) }} · {{ Math.round(store.selection!.width) }} × {{ Math.round(store.selection!.height) }}
              </p>
              <textarea
                v-model="store.prompt"
                rows="2"
                class="input-base w-full text-[12px] resize-none"
                placeholder="描述要在选区内生成的内容…"
              ></textarea>
              <button class="btn-primary w-full h-8 text-[12px] gap-1.5" @click="aiEditBlocked">
                <Sparkles class="w-3.5 h-3.5" />AI 填充（未接入）
              </button>
            </section>

            <!-- 无选区时提示 -->
            <section v-else class="rounded-xl border border-line/70 bg-ink-850/50 p-2.5">
              <p class="text-[11px] text-faint leading-relaxed">
                用左侧「选区」工具拖出局部区域，即可在此体验 Inpainting 交互（AI 后端未接入，仅前端演示）。
              </p>
            </section>

            <!-- Outpainting -->
            <section class="rounded-xl border border-line/70 bg-ink-850/50 p-2.5 space-y-2">
              <span class="text-[11.5px] font-medium text-txt">扩展画布（Outpainting）</span>
              <div class="grid grid-cols-4 gap-1.5">
                <button
                  v-for="d in OUTPAINT_DIRECTIONS"
                  :key="d.id"
                  class="h-8 rounded-lg border text-[10.5px] transition"
                  :class="store.outpaintDirection === d.id ? 'border-brand/50 bg-brand/10 text-brand-soft' : 'border-line/70 text-muted hover:border-line2'"
                  @click="store.outpaintDirection = d.id"
                >
                  {{ d.label }}
                </button>
              </div>
              <textarea
                v-model="store.prompt"
                rows="2"
                class="input-base w-full text-[12px] resize-none"
                placeholder="描述扩展方向外要生成的内容…"
              ></textarea>
              <button class="btn-primary w-full h-8 text-[12px] gap-1.5" @click="aiEditBlocked">
                <Expand class="w-3.5 h-3.5" />AI 扩图（未接入）
              </button>
            </section>

            <!-- 参考图管理 -->
            <section class="rounded-xl border border-line/70 bg-ink-850/50 p-2.5 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-[11.5px] font-medium text-txt">参考图</span>
                <button class="btn-ghost h-7 px-2 text-[11px] gap-1" @click="refInput?.click()">
                  <Upload class="w-3 h-3" />上传
                </button>
                <input ref="refInput" type="file" accept="image/*" multiple class="hidden" @change="onRefChange" />
              </div>
              <p v-if="!refImages.length" class="text-[10px] text-faint">上传参考图，点击缩略图加入画布</p>
              <div v-else class="grid grid-cols-3 gap-1.5">
                <button
                  v-for="r in refImages"
                  :key="r.id"
                  class="aspect-square rounded-lg overflow-hidden border border-line/70 hover:border-brand/50 transition group relative"
                  :title="`点击加入画布：${r.name}`"
                  @click="addRefToCanvas(r)"
                >
                  <img :src="r.src" class="w-full h-full object-cover" alt="" draggable="false" />
                </button>
              </div>
            </section>
          </div>
        </div>
      </aside>
    </div>

    <!-- 文本编辑弹层 -->
    <Teleport to="body">
      <div v-if="textEditOpen" class="fixed inset-0 z-[95] bg-black/60 grid place-items-center" @click.self="commitText">
        <div class="w-[380px] rounded-xl border border-line2 bg-ink-900 p-4 space-y-3 animate-pop">
          <p class="text-[13px] font-medium text-txt">编辑文本</p>
          <textarea v-model="textEditValue" rows="3" class="input-base w-full text-[14px] resize-none" @keydown.esc="commitText"></textarea>
          <div class="flex justify-end gap-2">
            <button class="btn-ghost h-8 px-3 text-[12px]" @click="textEditOpen = false">取消</button>
            <button class="btn-primary h-8 px-3 text-[12px]" @click="commitText">确定</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
