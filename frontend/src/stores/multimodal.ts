import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { DEMO_SUBTITLES, demoAnalysisFor, type DemoAnalysis, type MediaKind, type SubtitleCue } from '@/data/multimodalDefs'

export interface MediaFile {
  id: string
  kind: MediaKind
  name: string
  url: string // object URL 或 dataURL
  size: number
  addedAt: number
}

function uid(): string {
  return `m${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

export const useMultimodalStore = defineStore('multimodal', () => {
  const files = ref<MediaFile[]>([])
  const activeFileId = ref<string | null>(null)
  const subtitles = ref<SubtitleCue[]>([...DEMO_SUBTITLES])
  const analysis = ref<DemoAnalysis | null>(null)
  // 后端是否已接入多模态分析：本轮固定未接入
  const connected = ref(false)

  const activeFile = computed(() => files.value.find((f) => f.id === activeFileId.value) ?? null)

  function addFile(kind: MediaKind, name: string, url: string, size: number): string {
    const id = uid()
    files.value.unshift({ id, kind, name, url, size, addedAt: Date.now() })
    activeFileId.value = id
    // 未接入态：切换文件时加载对应类型的演示分析（明确标注）
    analysis.value = demoAnalysisFor(kind)
    if (kind !== 'video') subtitles.value = []
    else subtitles.value = [...DEMO_SUBTITLES]
    return id
  }

  function selectFile(id: string) {
    activeFileId.value = id
    const f = activeFile.value
    if (f) {
      analysis.value = demoAnalysisFor(f.kind)
      subtitles.value = f.kind === 'video' ? [...DEMO_SUBTITLES] : []
    }
  }

  function removeFile(id: string) {
    const f = files.value.find((x) => x.id === id)
    if (f?.url.startsWith('blob:')) URL.revokeObjectURL(f.url)
    files.value = files.value.filter((x) => x.id !== id)
    if (activeFileId.value === id) {
      activeFileId.value = files.value[0]?.id ?? null
      if (activeFileId.value) selectFile(activeFileId.value)
      else {
        analysis.value = null
        subtitles.value = []
      }
    }
  }

  function updateSubtitle(id: string, text: string) {
    const s = subtitles.value.find((x) => x.id === id)
    if (s) s.text = text
  }

  function addSubtitle(time: number) {
    subtitles.value.push({ id: uid(), start: time, end: time + 2, text: '新字幕' })
    subtitles.value.sort((a, b) => a.start - b.start)
  }

  function removeSubtitle(id: string) {
    subtitles.value = subtitles.value.filter((x) => x.id !== id)
  }

  return {
    files,
    activeFileId,
    activeFile,
    subtitles,
    analysis,
    connected,
    addFile,
    selectFile,
    removeFile,
    updateSubtitle,
    addSubtitle,
    removeSubtitle,
  }
})
