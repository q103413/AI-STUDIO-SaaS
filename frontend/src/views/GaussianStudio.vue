<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Info,
  Layers,
  Maximize2,
  Minimize2,
  Orbit,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RotateCcw,
  Settings2,
  Sparkles,
  Star,
  Trash2,
  Upload,
} from 'lucide-vue-next'
import { storeToRefs } from 'pinia'
import TopBar from '@/components/TopBar.vue'
import GaussianViewer from '@/components/gaussian/GaussianViewer.vue'
import { useUiStore } from '@/stores/ui'
import { useGaussianStore } from '@/stores/gaussian'
import {
  QUALITY_LABEL,
  VIEW_PRESETS,
  fmtBytes,
  formatLabel,
  type GaussianSettings,
} from '@/data/gaussianDefs'

const ui = useUiStore()
const store = useGaussianStore()
const { scenes, activeScene, activeSceneId, settings, loading, error, splatCount, webgl2 } = storeToRefs(store)

const viewerRef = ref<InstanceType<typeof GaussianViewer> | null>(null)
const leftOpen = ref(true)
const rightOpen = ref(true)
const fullscreen = ref(false)
const dragOver = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)

const qualityOptions = (['high', 'medium', 'low'] as GaussianSettings['quality'][]).map((q) => ({
  key: q,
  label: QUALITY_LABEL[q],
}))

const favoriteCount = computed(() => scenes.value.filter((s) => s.favorite).length)

function autoCollapse() {
  if (window.innerWidth < 1024) {
    leftOpen.value = false
    rightOpen.value = false
  }
}

function onFsChange() {
  fullscreen.value = !!document.fullscreenElement
}

onMounted(() => {
  autoCollapse()
  window.addEventListener('resize', autoCollapse)
  document.addEventListener('fullscreenchange', onFsChange)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize', autoCollapse)
  document.removeEventListener('fullscreenchange', onFsChange)
})

function onUploadClick() {
  fileInput.value?.click()
}

function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  if (f) {
    const err = store.addUploaded(f)
    if (err) ui.err('无法载入场景', err)
  }
  input.value = ''
}

function onDrop(e: DragEvent) {
  dragOver.value = false
  const f = e.dataTransfer?.files?.[0]
  if (f) {
    const err = store.addUploaded(f)
    if (err) ui.err('无法载入场景', err)
  }
}

function removeScene(id: string) {
  store.removeScene(id)
}

function toggleFullscreen() {
  const el = document.getElementById('gaussian-stage')
  if (!el) return
  if (!document.fullscreenElement) {
    el.requestFullscreen?.().catch(() => ui.info('当前环境不支持全屏'))
  } else {
    document.exitFullscreen?.()
  }
}

function resetView() {
  viewerRef.value?.resetView(settings.value.preset)
}

function setPreset(key: string) {
  viewerRef.value?.resetView(key)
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
      <!-- 左侧：场景列表 -->
      <aside
        class="absolute lg:static z-30 flex flex-col shrink-0 bg-ink-900/95 lg:bg-ink-900 border-r border-line/70 transition-all duration-200"
        :class="leftOpen ? 'w-[248px]' : 'w-0'"
      >
        <div class="h-12 px-3 flex items-center justify-between border-b border-line/70 shrink-0">
          <span class="text-[12px] font-medium text-txt flex items-center gap-1.5">
            <Layers class="w-3.5 h-3.5 text-brand-soft" />3DGS 场景
          </span>
          <button class="btn-icon" title="收起" @click="leftOpen = false"><PanelLeftClose class="w-4 h-4" /></button>
        </div>

        <div class="shrink-0 p-2.5 pb-2">
          <button class="btn-primary w-full h-9 text-[12px] gap-1.5" @click="onUploadClick">
            <Upload class="w-3.5 h-3.5" />上传 .ply / .splat
          </button>
          <input ref="fileInput" type="file" accept=".ply,.splat,.ksplat" class="hidden" @change="onFileChange" />
          <p class="text-[10px] text-faint mt-1.5 text-center">单文件 ≤ 200 MB，仅本地预览</p>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto px-2.5 pb-2.5 space-y-2">
          <button
            v-for="s in scenes"
            :key="s.id"
            class="w-full text-left rounded-xl border p-2.5 transition group relative"
            :class="activeSceneId === s.id ? 'border-brand/50 bg-brand/10' : 'border-line/70 bg-ink-850/50 hover:border-line2 hover:bg-ink-850'"
            @click="store.selectScene(s.id)"
          >
            <div class="flex items-start gap-2.5">
              <!-- 占位缩略图（3DGS 需要离屏渲染，这里用图标占位，不伪造截图） -->
              <span
                class="w-10 h-10 shrink-0 rounded-lg grid place-items-center text-lg"
                :class="s.source === 'demo' ? 'bg-gradient-to-br from-indigo-500/30 to-cyan-500/20 text-cyan-300' : 'bg-gradient-to-br from-violet-500/30 to-fuchsia-500/20 text-violet-300'"
              >
                {{ s.source === 'demo' ? '✦' : '◆' }}
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-[12.5px] font-medium text-txt truncate pr-5" :title="s.name">{{ s.name }}</p>
                <p class="text-[10px] text-faint mt-0.5">
                  {{ formatLabel(s.format) }} · {{ fmtBytes(s.size) }}
                  <template v-if="s.splatCount"> · {{ s.splatCount.toLocaleString() }} splats</template>
                </p>
              </div>
            </div>
            <span
              class="absolute top-2 right-2 text-[11px]"
              :class="s.source === 'demo' ? 'text-cyan-300/80' : 'text-violet-300/80'"
            >
              {{ s.source === 'demo' ? '演示' : '上传' }}
            </span>
            <div class="mt-1.5 flex items-center gap-1" @click.stop>
              <button
                class="btn-ghost h-6 px-1.5 text-[10.5px] gap-1"
                :class="s.favorite ? 'text-amber-300' : 'text-muted'"
                :title="s.favorite ? '取消收藏' : '收藏'"
                @click="store.toggleFavorite(s.id)"
              >
                <Star class="w-3 h-3" :fill="s.favorite ? 'currentColor' : 'none'" />{{ s.favorite ? '已收藏' : '收藏' }}
              </button>
              <button
                v-if="s.source === 'upload'"
                class="btn-ghost h-6 px-1.5 text-[10.5px] text-rose-300/80 gap-1 ml-auto"
                title="移除场景"
                @click="removeScene(s.id)"
              >
                <Trash2 class="w-3 h-3" />移除
              </button>
            </div>
          </button>
        </div>

        <div v-if="favoriteCount" class="shrink-0 border-t border-line/70 px-3 py-2 text-[10.5px] text-faint">
          ⭐ 已收藏 {{ favoriteCount }} 个场景
        </div>
      </aside>

      <!-- 左栏展开按钮 -->
      <button
        v-if="!leftOpen"
        class="absolute left-3 top-3 z-30 btn-ghost h-9 px-2.5 gap-1.5"
        title="展开场景列表"
        @click="openSidebar(true)"
      >
        <PanelLeftOpen class="w-4 h-4" />场景
      </button>

      <!-- 中间：3DGS 画布 -->
      <main
        id="gaussian-stage"
        class="flex-1 relative min-w-0 bg-black"
        @dragover.prevent="dragOver = true"
        @dragleave.prevent="dragOver = false"
        @drop.prevent="onDrop"
      >
        <GaussianViewer ref="viewerRef" class="absolute inset-0" />

        <!-- 顶部浮动工具条 -->
        <div class="absolute top-3 left-3 right-3 z-20 flex items-center gap-2 pointer-events-none">
          <div class="pointer-events-auto flex items-center gap-2">
            <button class="btn-ghost h-9 px-2.5 text-[12px] gap-1.5" title="重置视角" @click="resetView">
              <RotateCcw class="w-3.5 h-3.5" />重置视角
            </button>
          </div>
          <div class="ml-auto pointer-events-auto flex items-center gap-2">
            <button class="btn-ghost h-9 px-2.5" :title="fullscreen ? '退出全屏' : '全屏' " @click="toggleFullscreen">
              <Minimize2 v-if="fullscreen" class="w-4 h-4" />
              <Maximize2 v-else class="w-4 h-4" />
            </button>
          </div>
        </div>

        <!-- WebGL2 能力提示 -->
        <div
          v-if="!webgl2 && !loading"
          class="absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-200 backdrop-blur-sm"
        >
          当前浏览器不支持 WebGL2，3DGS 渲染可能不可用
        </div>

        <!-- 拖拽提示 -->
        <div
          v-if="dragOver"
          class="absolute inset-0 z-20 bg-brand/10 border-2 border-dashed border-brand/60 grid place-items-center pointer-events-none"
        >
          <div class="text-center">
            <Upload class="w-8 h-8 text-brand-soft mx-auto mb-2" />
            <p class="text-[13px] text-txt">松开以载入 3DGS 场景（.ply / .splat / .ksplat）</p>
          </div>
        </div>

        <!-- 底部提示 -->
        <div v-if="!error" class="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div class="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/50 border border-white/10 text-[11px] text-muted backdrop-blur-sm">
            <span>🖱️ 左键旋转</span><span>·</span><span>滚轮缩放</span><span>·</span><span>右键平移</span>
            <template v-if="splatCount"><span class="hidden sm:inline">·</span><span class="hidden sm:inline tabular-nums">{{ splatCount.toLocaleString() }} splats</span></template>
          </div>
        </div>
      </main>

      <!-- 右侧：参数面板 -->
      <aside
        class="absolute right-0 lg:static z-30 flex flex-col shrink-0 bg-ink-900/95 lg:bg-ink-900 border-l border-line/70 transition-all duration-200"
        :class="rightOpen ? 'w-[260px]' : 'w-0'"
      >
        <div class="h-12 px-3 flex items-center justify-between border-b border-line/70 shrink-0">
          <span class="text-[12px] font-medium text-txt flex items-center gap-1.5">
            <Settings2 class="w-3.5 h-3.5 text-aqua" />场景与渲染
          </span>
          <button class="btn-icon" title="收起" @click="rightOpen = false"><PanelRightClose class="w-4 h-4" /></button>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto p-3 space-y-4">
          <!-- 场景信息 -->
          <section>
            <p class="flex items-center gap-1.5 text-[11px] text-muted mb-2"><Info class="w-3.5 h-3.5" />场景信息</p>
            <div v-if="activeScene" class="rounded-lg border border-line/70 bg-ink-850/50 p-2.5 space-y-1 text-[11px]">
              <p class="text-txt truncate" :title="activeScene.name">{{ activeScene.name }}</p>
              <div class="flex justify-between text-muted"><span>来源</span><span>{{ activeScene.source === 'demo' ? '内置演示' : '用户上传' }}</span></div>
              <div class="flex justify-between text-muted"><span>格式</span><span class="tabular-nums">{{ formatLabel(activeScene.format) }}</span></div>
              <div class="flex justify-between text-muted"><span>大小</span><span class="tabular-nums">{{ fmtBytes(activeScene.size) }}</span></div>
              <div class="flex justify-between text-muted">
                <span>高斯点</span>
                <span class="tabular-nums">{{ splatCount ? splatCount.toLocaleString() : (loading ? '加载中…' : '—') }}</span>
              </div>
            </div>
            <p v-else class="text-[11px] text-faint">选择场景后显示信息</p>
          </section>

          <!-- 视角预设 -->
          <section>
            <p class="flex items-center gap-1.5 text-[11px] text-muted mb-2"><Orbit class="w-3.5 h-3.5" />视角预设</p>
            <div class="grid grid-cols-2 gap-1.5">
              <button
                v-for="p in VIEW_PRESETS"
                :key="p.key"
                class="rounded-lg border px-2 py-1.5 text-left transition"
                :class="settings.preset === p.key ? 'border-brand/50 bg-brand/10' : 'border-line/70 hover:border-line2'"
                @click="setPreset(p.key)"
              >
                <span class="text-[11px] text-txt">{{ p.label }}</span>
              </button>
            </div>
          </section>

          <!-- 渲染设置 -->
          <section>
            <p class="flex items-center gap-1.5 text-[11px] text-muted mb-2"><Settings2 class="w-3.5 h-3.5" />渲染设置</p>

            <!-- 高斯点大小 -->
            <div class="mb-3">
              <div class="flex items-center justify-between mb-1.5">
                <span class="text-[11px] text-txt">高斯点大小</span>
                <span class="text-[10.5px] text-faint tabular-nums">{{ settings.splatScale.toFixed(2) }}×</span>
              </div>
              <input
                v-model.number="settings.splatScale"
                type="range"
                min="0.4"
                max="2"
                step="0.05"
                class="w-full accent-indigo-400"
              />
            </div>

            <!-- 渲染质量 -->
            <div class="mb-3">
              <span class="text-[11px] text-txt block mb-1.5">渲染质量</span>
              <div class="grid grid-cols-3 gap-1.5">
                <button
                  v-for="q in qualityOptions"
                  :key="q.key"
                  class="rounded-lg border px-1 py-1.5 text-center transition"
                  :class="settings.quality === q.key ? 'border-brand/50 bg-brand/10' : 'border-line/70 hover:border-line2'"
                  @click="store.updateSettings({ quality: q.key })"
                >
                  <span class="text-[10.5px] text-txt">{{ q.label }}</span>
                </button>
              </div>
            </div>

            <!-- 自动旋转 -->
            <button
              class="w-full flex items-center justify-between rounded-lg border px-2.5 py-2 transition"
              :class="settings.autoRotate ? 'border-brand/50 bg-brand/10' : 'border-line/70 hover:border-line2'"
              @click="store.updateSettings({ autoRotate: !settings.autoRotate })"
            >
              <span class="flex items-center gap-1.5 text-[11.5px] text-txt"><Orbit class="w-3.5 h-3.5" />自动旋转</span>
              <span class="chip text-[10px]" :class="settings.autoRotate ? 'bg-brand/20 text-brand-soft' : 'bg-ink-800 text-muted'">{{ settings.autoRotate ? '开' : '关' }}</span>
            </button>
          </section>

          <!-- 说明 -->
          <section>
            <p class="flex items-center gap-1.5 text-[11px] text-muted mb-2"><Sparkles class="w-3.5 h-3.5" />关于</p>
            <div class="rounded-lg border border-line/70 bg-ink-850/50 p-2.5 text-[10.5px] leading-relaxed text-faint">
              3D Gaussian Splatting 真实渲染（Three.js 渲染器）。内置星环和星云为程序化演示场景；上传的 .ply/.splat 仅本地解析，不上传服务器。
            </div>
          </section>
        </div>
      </aside>

      <!-- 右栏展开按钮 -->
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
