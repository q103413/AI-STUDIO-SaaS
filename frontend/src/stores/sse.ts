import {visiting} from '@/api/experience'
import { defineStore } from 'pinia'
import { ref } from 'vue'
import { api, getToken } from '@/api'
import type { Asset, Job } from '@/types'
import { useUiStore } from '@/stores/ui'

type Handler = (event: string, payload: unknown) => void

export const useSseStore = defineStore('sse', () => {
  const connected = ref(false)
  const retries = ref(0)
  const lastEventAt = ref<number>(0)
  let source: EventSource | null = null
  let handler: Handler | null = null
  let timer: number | null = null

  function connect(getProjectId: () => string, onEvent: Handler) {
    if(visiting.value)return
    handler = onEvent
    open(getProjectId)
  }

  function open(getProjectId: () => string) {
    close()
    const pid = getProjectId()
    const token = getToken()
    const q = new URLSearchParams()
    if (pid) q.set('project_id', pid)
    if (token) q.set('token', token)
    const url = `/api/events${q.toString() ? `?${q.toString()}` : ''}`
    source = new EventSource(url)

    source.addEventListener('ready', () => {
      connected.value = true
      retries.value = 0
    })
    source.addEventListener('job.created', (e) => dispatch('job.created', e))
    source.addEventListener('job.updated', (e) => dispatch('job.updated', e))
    source.addEventListener('asset.created', (e) => dispatch('asset.created', e))
    source.addEventListener('points.updated', (e) => dispatch('points.updated', e))

    source.onerror = () => {
      connected.value = false
      close()
      // 指数退避重连（最多 10s）
      const wait = Math.min(1000 * Math.pow(2, retries.value), 10000)
      retries.value += 1
      timer = window.setTimeout(() => open(getProjectId), wait)
    }
  }

  function dispatch(event: string, e: MessageEvent) {
    lastEventAt.value = Date.now()
    if (!handler) return
    try {
      handler(event, JSON.parse(e.data))
    } catch {
      /* 忽略解析失败的脏事件 */
    }
  }

  function close() {
    connected.value=false
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    if (source) {
      source.close()
      source = null
    }
  }

  return { connected, retries, lastEventAt, connect, close }
})

/** 任务与资产在 SSE 事件里的局部更新逻辑，供工作台复用 */
export function applyJobEvent(jobs: Job[], job: Job): Job[] {
  const idx = jobs.findIndex((j) => j.id === job.id)
  if (idx === -1) return [job, ...jobs]
  const next = jobs.slice()
  next[idx] = job
  return next
}

export function ensureAsset(assets: Asset[], asset: Asset): Asset[] {
  if (assets.some((a) => a.id === asset.id)) return assets
  return [asset, ...assets]
}

export function notify(title: string, msg?: string) {
  useUiStore().ok(title, msg)
}
