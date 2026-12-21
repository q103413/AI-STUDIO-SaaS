import { ref } from 'vue'
import { defineStore } from 'pinia'
import type { SSEEvent } from '@/types'

// SSE 连接管理：自动重连，避免高频 setInterval 轮询
export const useSSEStore = defineStore('sse', () => {
  const connected = ref(false)
  const lastEvent = ref<SSEEvent | null>(null)

  let es: EventSource | null = null
  let retryTimer: number | null = null

  function connect(onEvent?: (e: SSEEvent) => void) {
    if (es) es.close()

    es = new EventSource('/api/events')

    es.onopen = () => {
      connected.value = true
    }

    // 后端通过自定义 event 字段分发，统一走 onmessage 捕获
    es.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data) as SSEEvent
        lastEvent.value = parsed
        onEvent?.(parsed)
      } catch {
        // 忽略无法解析的消息（如 ready 心跳的简单 data）
      }
    }

    es.onerror = () => {
      connected.value = false
      es?.close()
      // 断线自动重连（3 秒后）
      if (retryTimer) clearTimeout(retryTimer)
      retryTimer = window.setTimeout(() => connect(onEvent), 3000)
    }
  }

  function disconnect() {
    if (retryTimer) clearTimeout(retryTimer)
    es?.close()
    es = null
    connected.value = false
  }

  return { connected, lastEvent, connect, disconnect }
})
