<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { storeToRefs } from 'pinia'
import * as GS from '@mkkellogg/gaussian-splats-3d'
import { useGaussianStore } from '@/stores/gaussian'
import { QUALITY_PIXEL_RATIO, VIEW_PRESETS } from '@/data/gaussianDefs'

const store = useGaussianStore()
const { activeScene, settings, loading, progress, error } = storeToRefs(store)

const container = ref<HTMLElement | null>(null)
let viewer: GS.Viewer | null = null
let initToken = 0
let disposed = false

function detectWebGL2(): boolean {
  try {
    if (!('WebGL2RenderingContext' in window)) return false
    const c = document.createElement('canvas')
    return !!c.getContext('webgl2')
  } catch {
    return false
  }
}

async function destroyViewer() {
  const v = viewer
  viewer = null
  if (v) {
    try {
      await v.dispose()
    } catch {
      /* ignore */
    }
  }
  if (container.value) container.value.innerHTML = ''
}

function applySettings() {
  if (!viewer) return
  try {
    viewer.setSplatScale(settings.value.splatScale)
    if (viewer.renderer) {
      viewer.renderer.setPixelRatio(QUALITY_PIXEL_RATIO[settings.value.quality])
    }
    if (viewer.controls) {
      viewer.controls.autoRotate = settings.value.autoRotate
      viewer.controls.autoRotateSpeed = 0.6
    }
  } catch {
    /* ignore */
  }
}

async function loadScene() {
  const scene = activeScene.value
  if (!scene) return
  const token = ++initToken
  await destroyViewer()
  if (token !== initToken || disposed) return

  store.setLoading(true)
  store.setProgress(0)
  store.setError('')
  store.webgl2 = detectWebGL2()

  if (!container.value) {
    store.setLoading(false)
    return
  }

  const root = document.createElement('div')
  root.style.width = '100%'
  root.style.height = '100%'
  root.style.position = 'relative'
  root.style.overflow = 'hidden'
  container.value.appendChild(root)

  try {
    const preset = VIEW_PRESETS.find((p) => p.key === settings.value.preset) ?? VIEW_PRESETS[0]
    viewer = new GS.Viewer({
      rootElement: root,
      selfDrivenMode: true,
      useBuiltInControls: true,
      // 规避 SharedArrayBuffer COOP/COEP CORS（README 推荐两者同设 false）
      sharedMemoryForWorkers: false,
      gpuAcceleratedSort: false,
      antialiased: true,
      ignoreDevicePixelRatio: true,
      initialCameraPosition: preset.position,
      initialCameraLookAt: preset.lookAt,
      logLevel: 1, // 仅错误
    })
    await viewer.addSplatScene(scene.path, {
      showLoadingUI: false,
      // 压缩响应及本机 object URL 可能没有 Content-Length，使用完整文件解析。
      progressiveLoad: false,
      format: { splat: GS.SceneFormat.Splat, ply: GS.SceneFormat.Ply, ksplat: GS.SceneFormat.KSplat }[scene.format],
      // 库回调签名：onProgress(percentComplete 0-100, label, loaderStatus)
      onProgress: (p) => {
        if (token !== initToken) return
        store.setProgress(Math.min(1, Math.max(0, p / 100)))
      },
    })
    if (token !== initToken || disposed) return
    applySettings()
    viewer.start()
    store.setLoading(false)
  } catch (e) {
    if (token !== initToken || disposed) return
    store.setError(e instanceof Error ? e.message : String(e))
    store.setLoading(false)
  }
}

function resetView(presetKey: string) {
  const p = VIEW_PRESETS.find((x) => x.key === presetKey)
  if (!p || !viewer) return
  store.updateSettings({ preset: presetKey })
  if (viewer.camera) {
    viewer.camera.position.set(p.position[0], p.position[1], p.position[2])
    viewer.camera.up.set(0, 1, 0)
  }
  if (viewer.controls) {
    viewer.controls.target.set(p.lookAt[0], p.lookAt[1], p.lookAt[2])
    viewer.controls.update()
  }
}

watch(
  () => activeScene.value?.id,
  () => {
    loadScene()
  },
)
watch(() => settings.value.splatScale, () => applySettings())
watch(() => settings.value.quality, () => applySettings())
watch(() => settings.value.autoRotate, () => applySettings())

onMounted(() => {
  disposed = false
  loadScene()
})

onBeforeUnmount(() => {
  disposed = true
  destroyViewer()
})

defineExpose({ resetView })
</script>

<template>
  <div class="relative h-full w-full overflow-hidden bg-black">
    <div ref="container" class="absolute inset-0"></div>

    <!-- 加载覆盖层 -->
    <div
      v-if="loading"
      class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-black/70 text-slate-200 backdrop-blur-sm"
    >
      <div class="h-10 w-10 animate-spin rounded-full border-2 border-slate-600 border-t-indigo-400"></div>
      <div class="text-sm font-medium">正在加载场景…</div>
      <div class="h-1.5 w-48 overflow-hidden rounded-full bg-slate-700">
        <div
          class="h-full rounded-full bg-gradient-to-r from-indigo-400 to-cyan-400 transition-all"
          :style="{ width: `${Math.round(progress * 100)}%` }"
        ></div>
      </div>
      <div class="text-xs text-slate-400">{{ Math.round(progress * 100) }}%</div>
    </div>

    <!-- 错误覆盖层 -->
    <div
      v-if="error && !loading"
      class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80 px-6 text-center text-slate-200"
    >
      <div class="flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 text-rose-400">!</div>
      <div class="text-sm font-medium text-rose-300">场景加载失败</div>
      <div class="max-w-md text-xs leading-relaxed text-slate-400">{{ error }}</div>
      <div class="text-xs text-slate-500">请确认浏览器支持 WebGL2，或重新选择场景重试。</div>
    </div>

    <!-- 空状态 -->
    <div
      v-if="!activeScene && !loading && !error"
      class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 text-slate-400"
    >
      <div class="text-3xl">🧊</div>
      <div class="text-sm">暂无场景，请从左侧选择或上传</div>
    </div>
  </div>
</template>
