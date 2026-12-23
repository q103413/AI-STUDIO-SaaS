<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Box,
  Grid3x3,
  Info,
  Lightbulb,
  Maximize2,
  Minimize2,
  Package,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Upload,
  ImageIcon,
} from 'lucide-vue-next'
import TopBar from '@/components/TopBar.vue'
import ModelViewer from '@/components/modelstudio/ModelViewer.vue'
import { useUiStore } from '@/stores/ui'
import {
  ENV_PRESETS,
  LIGHT_PRESETS,
  MATERIAL_COLORS,
  PRODUCT_TEMPLATES,
  type BuiltModel,
  type EnvPreset,
} from '@/data/modelStudioDefs'

const ui = useUiStore()
const viewerRef = ref<InstanceType<typeof ModelViewer> | null>(null)

const selectedId = ref<string>('gadget')
const color = ref('#8b5cf6')
const lightId = ref('studio')
const envId = ref('dark')
const wireframe = ref(false)
const grid = ref(true)
const rotating=ref(false)
const leftOpen = ref(true)
const rightOpen = ref(true)
const fullscreen = ref(false)
const loading = ref(false)
const modelName = ref('智能手机')
const modelInfo = ref<BuiltModel['info'] | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const dragOver = ref(false)

const selectedTemplate = computed(() => PRODUCT_TEMPLATES.find((t) => t.id === selectedId.value))
const currentEnv = computed(() => ENV_PRESETS.find((e) => e.id === envId.value)!)

// 移动端默认收起侧栏
function autoCollapse() {
  if (window.innerWidth < 1024) {
    leftOpen.value = false
    rightOpen.value = false
  }
}

onMounted(() => {
  autoCollapse()
  window.addEventListener('resize', autoCollapse)
  document.addEventListener('fullscreenchange', onFsChange)
  // 默认载入第一个产品模板，避免进入后是空场景
  const t = PRODUCT_TEMPLATES.find((x) => x.id === selectedId.value)
  if (t) {
    color.value = t.defaultColor
    modelName.value = t.name
    viewerRef.value?.loadTemplate(t.build())
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', autoCollapse)
  document.removeEventListener('fullscreenchange', onFsChange)
})

function onFsChange() {
  fullscreen.value = !!document.fullscreenElement
}

function selectTemplate(id: string) {
  selectedId.value = id
  const t = PRODUCT_TEMPLATES.find((x) => x.id === id)
  if (!t) return
  color.value = t.defaultColor
  modelName.value = t.name
  viewerRef.value?.loadTemplate(t.build())
}

function onUploadClick() {
  fileInput.value?.click()
}

function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  if (f) {
    modelName.value = f.name
    viewerRef.value?.loadFile(f)
  }
  input.value = ''
}

function onDrop(e: DragEvent) {
  dragOver.value = false
  const f = e.dataTransfer?.files?.[0]
  if (f) {
    modelName.value = f.name
    viewerRef.value?.loadFile(f)
  }
}

function onColor(c: string) {
  color.value = c
  viewerRef.value?.setColor(c)
}

function onLight(id: string) {
  lightId.value = id
  viewerRef.value?.setLight(id)
}

function onEnv(e: EnvPreset) {
  envId.value = e.id
  viewerRef.value?.setEnv(e)
}

function toggleWireframe() {
  wireframe.value = !wireframe.value
  viewerRef.value?.setWireframe(wireframe.value)
}

function toggleGrid() {
  grid.value = !grid.value
  viewerRef.value?.setGrid(grid.value)
}

function resetView() {
  viewerRef.value?.resetView()
}

function toggleFullscreen() {
  const el = document.getElementById('modelstudio-stage')
  if (!el) return
  if (!document.fullscreenElement) {
    el.requestFullscreen?.().catch(() => ui.info('当前环境不支持全屏'))
  } else {
    document.exitFullscreen?.()
  }
}

function onModelLoaded(info: BuiltModel['info'], name: string) {
  modelInfo.value = info
  // 上传模型回传真实文件名；内置模板回传空串，保持模板名
  if (name) modelName.value = name
}
function openSidebar(left:boolean){
 if(window.innerWidth < 960) {leftOpen.value = left; rightOpen.value = !left}
 else if(left) leftOpen.value = true
 else rightOpen.value = true
}
</script>

<template>
  <div class="h-screen w-full flex flex-col overflow-hidden bg-ink-950">
    <TopBar />

    <div class="scene-dock flex-1 flex min-h-0 relative">
      <!-- 左侧：产品模板 -->
      <aside
        class="absolute lg:static z-30 flex flex-col shrink-0 bg-ink-900/95 lg:bg-ink-900 border-r border-line/70 transition-all duration-200"
        :class="leftOpen ? 'w-[240px]' : 'w-0'"
      >
        <div class="h-12 px-3 flex items-center justify-between border-b border-line/70 shrink-0">
          <span class="text-[12px] font-medium text-txt flex items-center gap-1.5">
            <Package class="w-3.5 h-3.5 text-brand-soft" />产品模板
          </span>
          <button class="btn-icon" title="收起" @click="leftOpen = false"><PanelLeftClose class="w-4 h-4" /></button>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
          <button
            v-for="t in PRODUCT_TEMPLATES"
            :key="t.id"
            class="w-full text-left rounded-xl border p-3 transition group"
            :class="selectedId === t.id ? 'border-brand/50 bg-brand/10' : 'border-line/70 bg-ink-850/50 hover:border-line2 hover:bg-ink-850'"
            @click="selectTemplate(t.id)"
          >
            <div class="flex items-center gap-2.5">
              <span class="text-xl leading-none">{{ t.icon }}</span>
              <div class="min-w-0">
                <p class="text-[12.5px] font-medium text-txt truncate">{{ t.name }}</p>
                <p class="text-[10px] text-faint">{{ t.category }}</p>
              </div>
            </div>
            <p class="text-[10.5px] text-muted mt-1.5 leading-relaxed">{{ t.description }}</p>
          </button>
        </div>
      </aside>

      <!-- 左栏展开按钮（收起态） -->
      <button
        v-if="!leftOpen"
        class="absolute left-3 top-3 z-30 btn-ghost h-9 px-2.5 gap-1.5"
        title="展开模板"
        @click="openSidebar(true)"
      >
        <PanelLeftOpen class="w-4 h-4" />模板
      </button>

      <!-- 中间：3D 画布 -->
      <main
        id="modelstudio-stage"
        class="flex-1 relative min-w-0"
        @dragover.prevent="dragOver = true"
        @dragleave.prevent="dragOver = false"
        @drop.prevent="onDrop"
      >
        <ModelViewer
          ref="viewerRef"
          class="absolute inset-0"
          @loading="loading = $event"
          @error="(m) => ui.err('模型加载失败', m)"
          @model-loaded="onModelLoaded"
        />

        <!-- 顶部浮动工具条 -->
        <div class="absolute top-3 left-3 right-3 z-20 flex items-center gap-2 pointer-events-none">
          <div class="pointer-events-auto flex items-center gap-2">
            <button class="btn-primary h-9 px-3 text-[12px] gap-1.5" @click="onUploadClick">
              <Upload class="w-3.5 h-3.5" />上传模型
            </button>
            <button class="btn-ghost h-9 px-3 text-xs" :aria-pressed="rotating" @click="rotating=!rotating; viewerRef?.turntable(rotating)">{{rotating?'停止旋转':'自动旋转'}}</button>
<button class="btn-ghost h-9 px-3 text-xs" @click="viewerRef?.capture()">导出 PNG</button>
<input ref="fileInput" type="file" accept=".glb,.gltf,.obj" class="hidden" @change="onFileChange" />
          </div>
          <div class="ml-auto pointer-events-auto flex items-center gap-2">
            <button class="btn-ghost h-9 px-2.5 text-[12px] gap-1.5" title="重置视角" @click="resetView">
              <RotateCcw class="w-3.5 h-3.5" />重置
            </button>
            <button class="btn-ghost h-9 px-2.5" :title="fullscreen ? '退出全屏' : '全屏'" @click="toggleFullscreen">
              <Minimize2 v-if="fullscreen" class="w-4 h-4" />
              <Maximize2 v-else class="w-4 h-4" />
            </button>
          </div>
        </div>

        <!-- 拖拽提示 -->
        <div
          v-if="dragOver"
          class="absolute inset-0 z-20 bg-brand/10 border-2 border-dashed border-brand/60 grid place-items-center pointer-events-none"
        >
          <div class="text-center">
            <Upload class="w-8 h-8 text-brand-soft mx-auto mb-2" />
            <p class="text-[13px] text-txt">松开以载入模型（.glb / .gltf / .obj）</p>
          </div>
        </div>

        <!-- 底部提示 -->
        <div class="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div class="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/50 border border-white/10 text-[11px] text-muted backdrop-blur-sm">
            <span>🖱️ 左键旋转</span><span>·</span><span>滚轮缩放</span><span>·</span><span>右键平移</span>
            <span class="hidden sm:inline" v-if="modelInfo">·</span>
            <span v-if="modelInfo" class="hidden sm:inline">{{ modelInfo.vertices.toLocaleString() }} 顶点</span>
          </div>
        </div>
      </main>

      <!-- 右侧：控制面板 -->
      <aside
        class="absolute right-0 lg:static z-30 flex flex-col shrink-0 bg-ink-900/95 lg:bg-ink-900 border-l border-line/70 transition-all duration-200"
        :class="rightOpen ? 'w-[260px]' : 'w-0'"
      >
        <div class="h-12 px-3 flex items-center justify-between border-b border-line/70 shrink-0">
          <span class="text-[12px] font-medium text-txt flex items-center gap-1.5">
            <Info class="w-3.5 h-3.5 text-aqua" />显示与材质
          </span>
          <button class="btn-icon" title="收起" @click="rightOpen = false"><PanelRightClose class="w-4 h-4" /></button>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
          <!-- 材质颜色 -->
          <section>
            <p class="flex items-center gap-1.5 text-[11px] text-muted mb-2">
              <Palette class="w-3.5 h-3.5" />材质颜色
            </p>
            <div class="grid grid-cols-6 gap-1.5">
              <button
                v-for="c in MATERIAL_COLORS"
                :key="c"
                class="aspect-square rounded-lg border transition hover:scale-105"
                :class="color === c ? 'border-brand ring-2 ring-brand/50' : 'border-white/10'"
                :style="{ background: c }"
                :title="c"
                @click="onColor(c)"
              />
            </div>
          </section>

          <!-- 光照 -->
          <section>
            <p class="flex items-center gap-1.5 text-[11px] text-muted mb-2">
              <Lightbulb class="w-3.5 h-3.5" />光照
            </p>
            <div class="space-y-1">
              <button
                v-for="l in LIGHT_PRESETS"
                :key="l.id"
                class="w-full text-left rounded-lg border px-2.5 py-1.5 transition"
                :class="lightId === l.id ? 'border-brand/50 bg-brand/10' : 'border-line/70 hover:border-line2'"
                @click="onLight(l.id)"
              >
                <span class="text-[11.5px] text-txt">{{ l.icon }} {{ l.name }}</span>
                <span class="block text-[10px] text-faint">{{ l.desc }}</span>
              </button>
            </div>
          </section>

          <!-- 环境背景 -->
          <section>
            <p class="flex items-center gap-1.5 text-[11px] text-muted mb-2">
              <ImageIcon class="w-3.5 h-3.5" />环境背景
            </p>
            <div class="grid grid-cols-2 gap-1.5">
              <button
                v-for="e in ENV_PRESETS"
                :key="e.id"
                class="rounded-lg border p-2 text-left transition"
                :class="envId === e.id ? 'border-brand/50 bg-brand/10' : 'border-line/70 hover:border-line2'"
                @click="onEnv(e)"
              >
                <span class="text-[11.5px] text-txt">{{ e.icon }} {{ e.name }}</span>
                <span class="block text-[10px] text-faint truncate">{{ e.desc }}</span>
              </button>
            </div>
          </section>

          <!-- 显示选项 -->
          <section>
            <p class="flex items-center gap-1.5 text-[11px] text-muted mb-2">
              <Grid3x3 class="w-3.5 h-3.5" />显示
            </p>
            <div class="space-y-1.5">
              <button
                class="w-full flex items-center justify-between rounded-lg border px-2.5 py-2 transition"
                :class="wireframe ? 'border-brand/50 bg-brand/10' : 'border-line/70 hover:border-line2'"
                @click="toggleWireframe"
              >
                <span class="flex items-center gap-1.5 text-[11.5px] text-txt"><Box class="w-3.5 h-3.5" />线框模式</span>
                <span class="chip text-[10px]" :class="wireframe ? 'bg-brand/20 text-brand-soft' : 'bg-ink-800 text-muted'">{{ wireframe ? '开' : '关' }}</span>
              </button>
              <button
                class="w-full flex items-center justify-between rounded-lg border px-2.5 py-2 transition"
                :class="grid ? 'border-brand/50 bg-brand/10' : 'border-line/70 hover:border-line2'"
                @click="toggleGrid"
              >
                <span class="flex items-center gap-1.5 text-[11.5px] text-txt"><Grid3x3 class="w-3.5 h-3.5" />网格辅助线</span>
                <span class="chip text-[10px]" :class="grid ? 'bg-brand/20 text-brand-soft' : 'bg-ink-800 text-muted'">{{ grid ? '开' : '关' }}</span>
              </button>
            </div>
          </section>

          <!-- 模型信息 -->
          <section>
            <p class="flex items-center gap-1.5 text-[11px] text-muted mb-2">
              <Info class="w-3.5 h-3.5" />模型信息
            </p>
            <div v-if="modelInfo" class="rounded-lg border border-line/70 bg-ink-850/50 p-2.5 space-y-1 text-[11px]">
              <p class="text-txt truncate" :title="modelName">{{ modelName }}</p>
              <div class="flex justify-between text-muted"><span>顶点</span><span class="tabular-nums">{{ modelInfo.vertices.toLocaleString() }}</span></div>
              <div class="flex justify-between text-muted"><span>三角面</span><span class="tabular-nums">{{ modelInfo.triangles.toLocaleString() }}</span></div>
              <div class="flex justify-between text-muted"><span>尺寸</span><span class="tabular-nums">{{ modelInfo.size.x }} × {{ modelInfo.size.y }} × {{ modelInfo.size.z }}</span></div>
            </div>
            <p v-else class="text-[11px] text-faint">载入模型后显示顶点 / 三角面 / 尺寸</p>
          </section>
        </div>
      </aside>

      <!-- 右栏展开按钮（收起态） -->
      <button
        v-if="!rightOpen"
        class="absolute right-3 top-3 z-30 btn-ghost h-9 px-2.5 gap-1.5"
        title="展开面板"
        @click="openSidebar(false)"
      >
        <PanelRightOpen class="w-4 h-4" />面板
      </button>
    </div>
  </div>
</template>
