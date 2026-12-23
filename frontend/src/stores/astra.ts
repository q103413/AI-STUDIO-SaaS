import {visiting} from '@/api/experience'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { buildDemoResponse } from '@/data/astraDefs'

export interface AstraAttachment {
  kind: 'image' | 'audio' | 'video'
  name: string
  dataUrl: string
  size: number
}

export interface AstraMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  attachments?: AstraAttachment[]
  ts: number
}

export interface AstraChat {
  id: string
  title: string
  messages: AstraMessage[]
  createdAt: number
  updatedAt: number
}

const storageKey = () => (visiting.value ? "guest-" : "") + 'ai-studio-astra-chats'

function uid(): string {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

function load(): AstraChat[] {
  try {
    const raw = localStorage.getItem(storageKey())
    if (!raw) return []
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

export const useAstraStore = defineStore('astra', () => {
  const chats = ref<AstraChat[]>(load())
  const activeChatId = ref<string | null>(null)

  // 后端是否已接入 gpt-6.3-astra：本轮固定未接入（无 Key），接入后由 API 状态驱动
  const connected = ref(false)

  const activeChat = computed(() => chats.value.find((c) => c.id === activeChatId.value) ?? null)
  const messages = computed(() => activeChat.value?.messages ?? [])

  function persist() {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(chats.value))
    } catch {
      /* localStorage 满时静默 */
    }
  }

  function newChat(): string {
    const id = uid()
    chats.value.unshift({
      id,
      title: '新会话',
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
    activeChatId.value = id
    persist()
    return id
  }

  function selectChat(id: string) {
    activeChatId.value = id
  }

  function deleteChat(id: string) {
    chats.value = chats.value.filter((c) => c.id !== id)
    if (activeChatId.value === id) {
      activeChatId.value = chats.value[0]?.id ?? null
    }
    persist()
  }

  function clearActive() {
    const chat = activeChat.value
    if (!chat) return
    chat.messages = []
    chat.updatedAt = Date.now()
    persist()
  }

  /**
   * 发送消息。未接入时返回静态 Demo 响应（buildDemoResponse 明确标注非真实输出）；
   * 已接入时改为调用后端统一 Provider（流式），不在此伪造。
   */
  function sendMessage(content: string, attachments: AstraAttachment[]): AstraMessage {
    const chat = activeChat.value
    if (!chat) newChat()
    const target = activeChat.value!
    const userMsg: AstraMessage = {
      id: uid(),
      role: 'user',
      content,
      attachments: attachments.length ? attachments : undefined,
      ts: Date.now(),
    }
    target.messages.push(userMsg)
    if (target.title === '新会话') {
      target.title = content.trim().slice(0, 24) || '多模态会话'
    }
    target.updatedAt = Date.now()

    const reply: AstraMessage = {
      id: uid(),
      role: 'assistant',
      content: buildDemoResponse(content),
      ts: Date.now(),
    }
    target.messages.push(reply)
    target.updatedAt = Date.now()
    persist()
    return reply
  }

  return {
    chats,
    activeChatId,
    activeChat,
    messages,
    connected,
    newChat,
    selectChat,
    deleteChat,
    clearActive,
    sendMessage,
  }
})
