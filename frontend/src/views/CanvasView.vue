<script setup lang="ts">
import { computed, ref, onMounted, nextTick } from 'vue'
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
import {png,picture,cover} from '@/labs/suite/media'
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

const starters=[['/heroes/sky.webp','云海来信'],['/thumbs/guochao-1.jpg','节气海报'],['/thumbs/portrait-1.jpg','窗边人像']]
const welcome=ref(true)
async function insertImage(src:string,name:string){
 try{
  const img=new Image()
  img.src=src
  await img.decode()
  stageRef.value?.addImageToCanvas(src,name,img.naturalWidth,img.naturalHeight)
 }catch{ui.err('图片加载失败')}
}
onMounted(async()=>{
 await nextTick()
 if(ui.canvasImport){
  const src=ui.canvasImport
  ui.canvasImport=''
  await insertImage(src,'作品库图片')
 }
})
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
  if (!url) return ui.info('先添加可见的图层再导出')
  const a = document.createElement('a')
  a.href = url
  a.download = `ai-canvas-${Date.now()}.png`
  a.click()
  ui.ok('已导出 PNG')
}

const selectionEffect=ref('复古胶片')
const applying=ref(false)
async function editLayer(expand=false) {
  if(!expand&&!store.selection)return
  try{
    applying.value=true
    const art=stageRef.value?.sampleArt(expand?undefined:store.selection!)
    if(!art)return ui.info('请先在画布中添加图片或图层')
    const {image}=art
    let {x,y,width,height}=art
    const out=document.createElement('canvas')
    const horizontal=['left','right'].includes(store.outpaintDirection)
    const left=store.outpaintDirection==='left',top=store.outpaintDirection==='top'
    out.width=Math.max(1,Math.round(image.width*(expand&&horizontal?.35:1)))
    out.height=Math.max(1,Math.round(image.height*(expand&&!horizontal?.35:1)))
    const c=out.getContext('2d')!
    const label=expand?'镜像扩展':selectionEffect.value
    if(expand){
      const dx=left?0:image.width-out.width,dy=top?0:image.height-out.height
      c.translate(horizontal?out.width:0,horizontal?0:out.height)
      c.scale(horizontal?-1:1,horizontal?1:-1)
      c.drawImage(image,dx,dy,out.width,out.height,0,0,out.width,out.height)
      if(horizontal){x+=left?-width*.35:width;width*=.35}
      else{y+=top?-height*.35:height;height*=.35}
    }else if(label==='参考图替换'){
      if(!refImages.value.length)return ui.info('请在参考图区上传图片')
      cover(c,await picture(refImages.value[0].src))
    }else{
      c.filter=label==='复古胶片'?'sepia(.8) saturate(1.4)':label==='局部虚化'?'blur(8px)':'grayscale(1)'
      c.drawImage(image,0,0)
    }
    const src=URL.createObjectURL(await png(out))
    store.addItem({...store.makeImage(src,label,out.width,out.height,x,y),width,height})
    clearSelection()
    store.setTool('select')
    ui.ok('已添加'+label+'图层','本地处理，可用撤销恢复')
  }catch(e){ui.err('编辑失败',String(e))}finally{applying.value=false}
}

function clearSelection() {
  store.setSelection(null)
}
const drawer = ref<'left'|'right'|''>('')
</script>

<template>
  <div class="h-screen w-full flex flex-col overflow-hidden bg-ink-950">
    <TopBar />

    <div class="dock-tools"><button type="button" :aria-expanded="drawer==='right'" @click="drawer=drawer==='right'?'':'right'">图层与编辑 {{drawer==='right'?'×':'＋'}}</button></div>
    <div class="panel-dock flex-1 flex min-h-0 keep-left" :data-drawer="drawer" @keydown.esc="drawer=''">
    <button v-if="drawer" aria-label="关闭面板" class="dock-cover" @click="drawer=''" />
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
        <div class="h-11 px-3 flex items-center overflow-x-auto whitespace-nowrap gap-1.5 border-b border-line/70 bg-ink-900/70 shrink-0">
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
          <button class="btn-primary h-8 px-3 text-[12px] gap-1.5 sticky right-0 shrink-0" title="导出 PNG" @click="exportPng">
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

        <section v-if="!store.items.length&&welcome&&store.tool==='select'" class="canvas-starters">
          <button class="dismiss" @click="welcome=false" aria-label="关闭示例"><X :size="17"/></button>
          <h2>从一张图开始</h2>
          <p>拖入图片，或从示例开始叠加文字与图形</p>
          <div><button v-for="[src,label] in starters" :key="src" @click="insertImage(src,label)"><img :src="src" alt="">{{label}}</button></div>
          <button class="btn-primary" @click="fileInput?.click()"><Upload :size="16"/>导入本机图片</button>
          <button class="btn-ghost ml-2" @click="welcome=false">空白画布</button>
        </section>
        <!-- 底部提示 -->
        <div class="h-8 px-3 flex items-center overflow-x-auto whitespace-nowrap gap-3 text-[11px] text-faint border-t border-line/70 bg-ink-900/70 shrink-0">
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
            <span class="text-[12px] font-medium text-txt">画面编辑</span>
            <span class="ml-auto chip text-[10px] bg-warn/15 text-warn border border-warn/30">本地处理</span>
          </div>

          <div class="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
            <!-- 局部选区 / Inpainting -->
            <section v-if="hasSelection" class="rounded-xl border border-brand/30 bg-brand/5 p-2.5 space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-[11.5px] font-medium text-txt">局部选区</span>
                <button class="btn-icon !w-6 !h-6" title="清除选区" @click="clearSelection"><X class="w-3.5 h-3.5" /></button>
              </div>
              <p class="text-[10px] text-muted">
                选区 {{ Math.round(store.selection!.x) }}, {{ Math.round(store.selection!.y) }} · {{ Math.round(store.selection!.width) }} × {{ Math.round(store.selection!.height) }}
              </p>
              <select v-model="selectionEffect" class="input-base w-full text-xs" aria-label="局部演示效果">
                <option v-for="v in ['复古胶片','黑白','局部虚化','参考图替换']" :key="v">{{v}}</option>
              </select>
              <button :disabled="applying" class="btn-primary w-full h-8 text-[12px] gap-1.5" @click="editLayer()">
                <Sparkles class="w-3.5 h-3.5" />局部填充 · 本地演示
              </button>
            </section>

            <!-- 无选区时提示 -->
            <section v-else class="rounded-xl border border-line/70 bg-ink-850/50 p-2.5">
              <p class="text-[11px] text-faint leading-relaxed">
                用左侧「选区」工具拖出局部区域，即可在此使用滤镜或第一张参考图替换选区。
              </p>
            </section>

            <!-- Outpainting -->
            <section class="rounded-xl border border-line/70 bg-ink-850/50 p-2.5 space-y-2">
              <span class="text-[11.5px] font-medium text-txt">扩展画布</span>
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
              <p class="text-[11px] text-muted">沿画面边缘镜像延伸 35%，单独添加图层，不调用模型。</p>
              <button :disabled="applying" class="btn-primary w-full h-8 text-[12px] gap-1.5" @click="editLayer(true)">
                <Expand class="w-3.5 h-3.5" />镜像扩图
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

<style scoped>
.canvas-starters{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);padding:35px 26px;width:min(95%,640px);max-height:75%;overflow:auto;background:#13131e;border:1px solid #ffffff15;border-radius:24px;box-shadow:0 20px 72px #0005;text-align:center}
.canvas-starters h2{font-size:24px;font-weight:650}
.canvas-starters p{font-size:13px;color:#acadc0;margin-top:8px}
.canvas-starters div{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:24px 0;font-size:13px}
.canvas-starters img{width:100%;aspect-ratio:1.28;object-fit:cover;border-radius:12px;margin-bottom:9px}
.canvas-starters div button:hover{color:#cbbaff;transform:translateY(-2px)}
.dismiss{position:absolute;right:18px;top:18px}
main>div:first-child button{flex:none}
@media(max-width:600px){.canvas-starters{padding:32px 12px}.canvas-starters h2{font-size:20px}.canvas-starters button{font-size:12px}}
</style>
