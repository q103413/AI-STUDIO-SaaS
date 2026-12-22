<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Bot,
  Clock,
  FileAudio,
  FileVideo,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  Send,
  Sparkles,
  Trash2,
  WifiOff,
  X,
} from 'lucide-vue-next'
import TopBar from '@/components/TopBar.vue'
import MarkdownView from '@/components/astra/MarkdownView.vue'
import { useAstraStore, type AstraAttachment } from '@/stores/astra'
import { ASTRA_CAPABILITIES, ASTRA_MODEL_PARAMS } from '@/data/astraDefs'
import { useUiStore } from '@/stores/ui'

const store = useAstraStore()
const ui = useUiStore()

const input = ref('')
const attachments = ref<AstraAttachment[]>([])
const sending = ref(false)
const scrollRef = ref<HTMLDivElement | null>(null)

const imgInput = ref<HTMLInputElement | null>(null)
const audioInput = ref<HTMLInputElement | null>(null)
const videoInput = ref<HTMLInputElement | null>(null)

const totalMessages = computed(() => store.chats.reduce((n, c) => n + c.messages.length, 0))

onMounted(() => {
  if (!store.activeChatId) store.newChat()
})

function scrollBottom() {
  requestAnimationFrame(() => {
    scrollRef.value?.scrollTo({ top: scrollRef.value.scrollHeight })
  })
}

function readFileAs(f: File, kind: AstraAttachment['kind']) {
  const reader = new FileReader()
  reader.onload = () => {
    attachments.value.push({ kind, name: f.name, dataUrl: reader.result as string, size: f.size })
  }
  reader.readAsDataURL(f)
}

function onFileChange(e: Event, kind: AstraAttachment['kind']) {
  const input = e.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  for (const f of files) readFileAs(f, kind)
  input.value = ''
}

function removeAttachment(idx: number) {
  attachments.value.splice(idx, 1)
}

function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

function send() {
  const text = input.value.trim()
  if (!text && !attachments.value.length) return
  sending.value = true
  store.sendMessage(text, [...attachments.value])
  input.value = ''
  attachments.value = []
  sending.value = false
  scrollBottom()
}

function newChat() {
  store.newChat()
  input.value = ''
  attachments.value = []
}

function onSendBlocked() {
  ui.info('未接入', '后端尚未配置 gpt-6.3-astra，发送将返回静态演示（非真实响应）')
}
</script>

<template>
  <div class="h-screen w-full flex flex-col overflow-hidden bg-ink-950">
    <TopBar />

    <div class="flex-1 flex min-h-0">
      <!-- 左栏：会话历史 + 使用情况 -->
      <aside class="w-[240px] shrink-0 border-r border-line/70 bg-ink-900 flex flex-col">
        <div class="p-2.5">
          <button class="btn-primary w-full h-9 text-[12.5px] gap-1.5" @click="newChat">
            <Plus class="w-4 h-4" />新会话
          </button>
        </div>
        <div class="flex-1 min-h-0 overflow-y-auto px-2 pb-2 space-y-1">
          <button
            v-for="c in store.chats"
            :key="c.id"
            class="group w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-left transition"
            :class="store.activeChatId === c.id ? 'bg-brand/15 border border-brand/40' : 'border border-transparent hover:bg-ink-850'"
            @click="store.selectChat(c.id)"
          >
            <MessageSquare class="w-3.5 h-3.5 shrink-0 text-muted" />
            <span class="flex-1 min-w-0 text-[12px] text-txt truncate">{{ c.title }}</span>
            <button class="btn-icon !w-5 !h-5 shrink-0 opacity-0 group-hover:opacity-100" title="删除会话" @click.stop="store.deleteChat(c.id)">
              <Trash2 class="w-3 h-3" />
            </button>
          </button>
          <p v-if="!store.chats.length" class="text-[11px] text-faint text-center py-6">暂无会话</p>
        </div>
        <div class="shrink-0 border-t border-line/70 p-3 space-y-1.5">
          <div class="flex items-center justify-between text-[11px]">
            <span class="text-faint">使用情况</span>
          </div>
          <div class="grid grid-cols-2 gap-1.5">
            <div class="rounded-lg bg-ink-850/60 px-2 py-1.5">
              <p class="text-[15px] font-semibold text-txt tabular-nums">{{ store.chats.length }}</p>
              <p class="text-[10px] text-faint">会话</p>
            </div>
            <div class="rounded-lg bg-ink-850/60 px-2 py-1.5">
              <p class="text-[15px] font-semibold text-txt tabular-nums">{{ totalMessages }}</p>
              <p class="text-[10px] text-faint">消息</p>
            </div>
          </div>
        </div>
      </aside>

      <!-- 中栏：介绍 + Playground -->
      <main class="flex-1 flex flex-col min-w-0">
        <!-- Astra 头部 -->
        <div class="shrink-0 px-4 py-3 border-b border-line/70 bg-ink-900/60">
          <div class="flex items-center gap-2.5">
            <div class="w-9 h-9 rounded-xl bg-gradient-to-br from-brand to-aqua grid place-items-center">
              <Sparkles class="w-4.5 h-4.5 text-white" />
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <h1 class="text-[15px] font-bold text-txt">Astra Intelligence Studio</h1>
                <span class="chip text-[10px] bg-warn/15 text-warn border border-warn/30 gap-1">
                  <WifiOff class="w-3 h-3" />未接入
                </span>
              </div>
              <p class="text-[11px] text-faint truncate">
                GPT-6.3 Astra · 推理与多模态理解模型 · 模型 ID <code class="text-brand-soft">gpt-6.3-astra</code>
              </p>
            </div>
            <div class="ml-auto hidden md:flex items-center gap-3 text-[10.5px] text-faint">
              <span>理解与分析模型，不生成图片 / 视频</span>
            </div>
          </div>
        </div>

        <!-- 消息区 -->
        <div ref="scrollRef" class="flex-1 min-h-0 overflow-y-auto px-4 py-4">
          <!-- 空态 -->
          <div v-if="!store.messages.length" class="max-w-2xl mx-auto pt-6 space-y-4">
            <div class="text-center">
              <p class="text-[14px] font-semibold text-txt">向 GPT-6.3 Astra 提问或上传多模态内容</p>
              <p class="text-[12px] text-faint mt-1">当前为未接入演示态：发送会返回静态示例，展示 Markdown 与代码高亮，不会伪装真实响应。</p>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div v-for="cap in ASTRA_CAPABILITIES" :key="cap.id" class="rounded-xl border border-line/70 bg-ink-900 p-2.5">
                <p class="text-[16px]">{{ cap.icon }}</p>
                <p class="text-[11px] font-medium text-txt mt-1">{{ cap.zh }}</p>
                <p class="text-[10px] text-faint mt-0.5 leading-snug">{{ cap.desc }}</p>
              </div>
            </div>
          </div>

          <!-- 消息列表 -->
          <div v-else class="max-w-3xl mx-auto space-y-4">
            <div v-for="m in store.messages" :key="m.id" class="flex gap-2.5">
              <!-- 用户 -->
              <template v-if="m.role === 'user'">
                <div class="flex-1 flex justify-end">
                  <div class="max-w-[85%] space-y-2">
                    <div v-if="m.attachments?.length" class="flex flex-wrap gap-2 justify-end">
                      <div v-for="(a, i) in m.attachments" :key="i" class="rounded-lg overflow-hidden border border-line/70 bg-ink-900">
                        <img v-if="a.kind === 'image'" :src="a.dataUrl" class="max-w-[180px] max-h-[120px] object-contain" alt="" />
                        <div v-else class="flex items-center gap-1.5 px-2 py-1.5 text-[11px] text-muted">
                          <FileAudio v-if="a.kind === 'audio'" class="w-3.5 h-3.5" />
                          <FileVideo v-else class="w-3.5 h-3.5" />
                          {{ a.name }}
                        </div>
                      </div>
                    </div>
                    <div v-if="m.content" class="inline-block rounded-2xl rounded-tr-sm bg-brand/85 text-white px-3.5 py-2.5 text-[13px] whitespace-pre-wrap">
                      {{ m.content }}
                    </div>
                  </div>
                </div>
              </template>
              <!-- Assistant -->
              <template v-else>
                <div class="w-7 h-7 rounded-lg bg-gradient-to-br from-brand to-aqua grid place-items-center shrink-0 mt-0.5">
                  <Sparkles class="w-3.5 h-3.5 text-white" />
                </div>
                <div class="flex-1 min-w-0 rounded-2xl rounded-tl-sm border border-line/70 bg-ink-900 px-3.5 py-3">
                  <MarkdownView :content="m.content" />
                </div>
              </template>
            </div>
          </div>
        </div>

        <!-- 输入区 -->
        <div class="shrink-0 border-t border-line/70 bg-ink-900/70 p-3">
          <div class="max-w-3xl mx-auto">
            <!-- 附件预览 -->
            <div v-if="attachments.length" class="flex flex-wrap gap-2 mb-2">
              <div v-for="(a, i) in attachments" :key="i" class="group relative rounded-lg overflow-hidden border border-line/70 bg-ink-900">
                <img v-if="a.kind === 'image'" :src="a.dataUrl" class="h-14 w-14 object-cover" alt="" />
                <div v-else class="flex items-center gap-1.5 h-14 px-2.5 text-[11px] text-muted">
                  <FileAudio v-if="a.kind === 'audio'" class="w-4 h-4" />
                  <FileVideo v-else class="w-4 h-4" />
                  <span class="max-w-[120px] truncate">{{ a.name }}</span>
                  <span class="text-faint">{{ fmtSize(a.size) }}</span>
                </div>
                <button class="absolute -top-0 -right-0 btn-icon !w-5 !h-5 rounded-none bg-black/60" title="移除" @click="removeAttachment(i)">
                  <X class="w-3 h-3" />
                </button>
              </div>
            </div>

            <div class="rounded-xl border border-line/80 bg-ink-900 focus-within:border-brand/50 transition">
              <textarea
                v-model="input"
                rows="2"
                class="w-full bg-transparent px-3.5 pt-3 text-[13px] text-txt placeholder:text-faint resize-none outline-none"
                placeholder="输入问题，或上传图片 / 音频 / 视频…（Enter 发送，Shift+Enter 换行）"
                @keydown.enter.exact.prevent="send"
              ></textarea>
              <div class="flex items-center gap-1 px-2 pb-2">
                <button class="btn-ghost h-7 px-2 text-[11px] gap-1" title="上传图片" @click="imgInput?.click()">
                  <ImageIcon class="w-3.5 h-3.5" />图片
                </button>
                <button class="btn-ghost h-7 px-2 text-[11px] gap-1" title="上传音频" @click="audioInput?.click()">
                  <FileAudio class="w-3.5 h-3.5" />音频
                </button>
                <button class="btn-ghost h-7 px-2 text-[11px] gap-1" title="上传视频" @click="videoInput?.click()">
                  <FileVideo class="w-3.5 h-3.5" />视频
                </button>
                <input ref="imgInput" type="file" accept="image/*" class="hidden" @change="onFileChange($event, 'image')" />
                <input ref="audioInput" type="file" accept="audio/*" class="hidden" @change="onFileChange($event, 'audio')" />
                <input ref="videoInput" type="file" accept="video/*" class="hidden" @change="onFileChange($event, 'video')" />
                <div class="ml-auto" />
                <button
                  class="btn-primary h-8 px-3.5 text-[12px] gap-1.5"
                  :disabled="!input.trim() && !attachments.length"
                  :class="{ 'opacity-40 pointer-events-none': !input.trim() && !attachments.length }"
                  title="发送（未接入态返回静态演示）"
                  @click="send"
                >
                  <Send class="w-3.5 h-3.5" />发送
                </button>
              </div>
            </div>
            <p class="text-[10px] text-faint mt-1.5 flex items-center gap-1">
              <WifiOff class="w-3 h-3" />未接入演示态 · 发送返回静态示例，非真实模型响应
            </p>
          </div>
        </div>
      </main>

      <!-- 右栏：能力 + 参数 -->
      <aside class="w-[280px] shrink-0 border-l border-line/70 bg-ink-900 overflow-y-auto">
        <div class="p-3 space-y-3">
          <section>
            <p class="text-[11px] font-medium text-faint mb-2">能力分类</p>
            <div class="space-y-1.5">
              <div v-for="cap in ASTRA_CAPABILITIES" :key="cap.id" class="flex items-start gap-2 rounded-lg border border-line/70 bg-ink-850/50 px-2.5 py-2">
                <span class="text-[15px] leading-none mt-0.5">{{ cap.icon }}</span>
                <div class="min-w-0">
                  <p class="text-[12px] font-medium text-txt">{{ cap.name }}</p>
                  <p class="text-[10px] text-faint leading-snug">{{ cap.desc }}</p>
                </div>
              </div>
            </div>
          </section>

          <section>
            <p class="text-[11px] font-medium text-faint mb-2">模型参数</p>
            <div class="rounded-xl border border-line/70 overflow-hidden">
              <div v-for="(p, i) in ASTRA_MODEL_PARAMS" :key="i" class="flex gap-2 px-2.5 py-2 text-[11px]" :class="i ? 'border-t border-line/70' : ''">
                <span class="text-faint shrink-0 w-[56px]">{{ p.label }}</span>
                <span class="text-txt min-w-0 break-words">{{ p.value }}</span>
              </div>
            </div>
          </section>

          <section class="rounded-xl border border-warn/30 bg-warn/5 p-2.5">
            <p class="text-[11.5px] font-medium text-warn flex items-center gap-1.5 mb-1">
              <WifiOff class="w-3.5 h-3.5" />API 接入状态
            </p>
            <p class="text-[10.5px] text-faint leading-relaxed">
              后端尚未配置 <code class="text-warn">gpt-6.3-astra</code> 的 API Key。当前为交互式 UI Demo：可体验文本与多模态上传、Markdown 结果与代码高亮，但不会伪装真实响应。接入后走统一后端 Provider，Key 不在前端暴露。
            </p>
          </section>
        </div>
      </aside>
    </div>
  </div>
</template>
