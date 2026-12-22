import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import {
  ACCEPTED_EXTENSIONS,
  DEMO_SCENES,
  UPLOAD_MAX_BYTES,
  estimateSplatCount,
  type GaussianFormat,
  type GaussianScene,
  type GaussianSettings,
} from '@/data/gaussianDefs'

const STORAGE_KEY = 'ai-studio-gaussian'

function uid(): string {
  return `sc_${Math.random().toString(36).slice(2, 9)}`
}

function detectFormat(name: string): GaussianFormat {
  const lower = name.toLowerCase()
  if (lower.endsWith('.ply')) return 'ply'
  if (lower.endsWith('.ksplat')) return 'ksplat'
  return 'splat'
}

export const useGaussianStore = defineStore('gaussian', () => {
  // 恢复收藏与设置
  let saved: { favorites?: string[]; settings?: Partial<GaussianSettings> } = {}
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')
  } catch {
    saved = {}
  }

  const scenes = ref<GaussianScene[]>(
    DEMO_SCENES.map((s) => ({
      ...s,
      favorite: saved.favorites?.includes(s.id) ?? false,
      splatCount: s.splatCount ?? estimateSplatCount(s.format, s.size),
    })),
  )
  const activeSceneId = ref(scenes.value[0]?.id ?? '')
  const settings = ref<GaussianSettings>({
    splatScale: saved.settings?.splatScale ?? 1,
    autoRotate: saved.settings?.autoRotate ?? false,
    quality: saved.settings?.quality ?? 'medium',
    preset: saved.settings?.preset ?? 'angle',
  })
  const loading = ref(false)
  const progress = ref(0)
  const error = ref('')
  const splatCount = ref(scenes.value[0]?.splatCount ?? 0)
  const webgl2 = ref(true)

  const activeScene = computed<GaussianScene | null>(() => scenes.value.find((s) => s.id === activeSceneId.value) ?? null)

  function persist() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          favorites: scenes.value.filter((s) => s.favorite).map((s) => s.id),
          settings: settings.value,
        }),
      )
    } catch {
      /* ignore */
    }
  }

  function selectScene(id: string) {
    const scene = scenes.value.find((s) => s.id === id)
    if (!scene) return
    activeSceneId.value = id
    error.value = ''
    splatCount.value = scene.splatCount ?? 0
  }

  /** 上传并加入场景列表（纯前端 blob，不上传服务器，刷新即失） */
  function addUploaded(file: File): string | null {
    if (file.size > UPLOAD_MAX_BYTES) {
      return `文件超过 ${Math.round(UPLOAD_MAX_BYTES / 1024 / 1024)} MB 上限`
    }
    const format = detectFormat(file.name)
    if (!ACCEPTED_EXTENSIONS.some((ext) => file.name.toLowerCase().endsWith(ext))) {
      return '仅支持 .ply / .splat / .ksplat 格式'
    }
    const url = URL.createObjectURL(file)
    const scene: GaussianScene = {
      id: uid(),
      name: file.name.replace(/\.[^.]+$/, ''),
      source: 'upload',
      path: url,
      format,
      size: file.size,
      favorite: false,
      addedAt: Date.now(),
      splatCount: estimateSplatCount(format, file.size),
    }
    scenes.value = [scene, ...scenes.value]
    activeSceneId.value = scene.id
    error.value = ''
    splatCount.value = scene.splatCount ?? 0
    return null
  }

  function removeScene(id: string) {
    const scene = scenes.value.find((s) => s.id === id)
    if (!scene) return
    if (scene.source === 'upload' && scene.path.startsWith('blob:')) {
      URL.revokeObjectURL(scene.path)
    }
    scenes.value = scenes.value.filter((s) => s.id !== id)
    if (activeSceneId.value === id) {
      activeSceneId.value = scenes.value[0]?.id ?? ''
    }
    persist()
  }

  function toggleFavorite(id: string) {
    const s = scenes.value.find((x) => x.id === id)
    if (!s) return
    s.favorite = !s.favorite
    persist()
  }

  function updateSettings(patch: Partial<GaussianSettings>) {
    settings.value = { ...settings.value, ...patch }
    persist()
  }

  function setLoading(v: boolean) {
    loading.value = v
  }
  function setProgress(v: number) {
    progress.value = v
  }
  function setError(msg: string) {
    error.value = msg
  }
  function setSplatCount(n: number) {
    splatCount.value = n
    const s = activeScene.value
    if (s) s.splatCount = n
  }

  return {
    scenes, activeSceneId, activeScene, settings, loading, progress, error, splatCount, webgl2,
    selectScene, addUploaded, removeScene, toggleFavorite, updateSettings,
    setLoading, setProgress, setError, setSplatCount,
  }
})
