<script setup lang="ts">
import { computed, ref } from 'vue'
import { FileText, ImagePlus, Layers, Maximize2, Search, Trash2, Upload, X } from 'lucide-vue-next'
import type { Asset } from '@/types'

const props = defineProps<{ assets: Asset[]; loading: boolean }>()
const emit = defineEmits<{
  (e: 'upload', files: File[]): void
  (e: 'delete', id: string): void
  (e: 'useRef', url: string): void
  (e: 'preview', asset: Asset): void
}>()

const tab = ref<'all' | 'output' | 'ref'>('all')
const fileInput = ref<HTMLInputElement | null>(null)
const dragging = ref(false)
const q = ref('')

const TABS: { key: 'all' | 'output' | 'ref'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'output', label: '生成结果' },
  { key: 'ref', label: '参考素材' },
]

const list = computed(() => {
  let arr = props.assets
  if (tab.value !== 'all') arr = arr.filter((a) => a.tag === tab.value)
  const kw = q.value.trim().toLowerCase()
  if (kw) {
    arr = arr.filter((a) => `${a.asset_type} ${a.tag} ${a.url} ${docName(a)}`.toLowerCase().includes(kw))
  }
  return arr
})

function isDoc(a: Asset) {
  return a.asset_type === 'doc' || /\.(md|txt|docx?)$/i.test(a.url)
}

function docName(a: Asset) {
  const p = a.url.split('?')[0].split('/')
  return p[p.length - 1] || '文档'
}

function pick() {
  fileInput.value?.click()
}

function onChange(e: Event) {
  const input = e.target as HTMLInputElement
  if (input.files?.length) emit('upload', Array.from(input.files))
  input.value = ''
}

function onDrop(e: DragEvent) {
  dragging.value = false
  if (e.dataTransfer?.files?.length) emit('upload', Array.from(e.dataTransfer.files))
}

function dragStart(e: DragEvent, a: Asset) {
  e.dataTransfer?.setData('text/plain', a.url)
  if (e.dataTransfer) e.dataTransfer.effectAllowed = 'copy'
}
</script>

<template>
  <div class="flex flex-col h-full min-h-0">
    <div class="px-3 py-2.5 border-b border-line/70">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-1.5">
          <Layers class="w-3.5 h-3.5 text-brand-soft" />
          <span class="text-[13px] font-medium">资产库</span>
        </div>
        <button class="btn-icon w-7 h-7" title="上传素材" @click="pick">
          <Upload class="w-3.5 h-3.5" />
        </button>
      </div>
      <p class="text-[10px] text-faint mt-0.5">拖拽素材到提示词框，即可作为参考图</p>

      <div class="flex gap-1 mt-2">
        <button
          v-for="t in TABS"
          :key="t.key"
          class="flex-1 h-6 rounded-md text-[11px] transition-colors"
          :class="tab === t.key ? 'bg-ink-700 text-txt' : 'text-faint hover:text-muted'"
          @click="tab = t.key"
        >
          {{ t.label }}
        </button>
      </div>

      <label
        class="mt-2 flex items-center gap-1.5 h-7 px-2 rounded-lg border border-line/80 bg-ink-850/70 focus-within:border-brand/50 transition-colors"
      >
        <Search class="w-3 h-3 text-faint shrink-0" />
        <input
          v-model="q"
          placeholder="搜素材名 / 类型"
          class="w-full bg-transparent outline-none text-[11px] text-txt placeholder:text-faint"
        />
        <button v-if="q" class="text-faint hover:text-txt" title="清空" @click="q = ''">
          <X class="w-3 h-3" />
        </button>
      </label>
    </div>

    <div
      class="flex-1 min-h-0 overflow-y-auto p-3"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
    >
      <div v-if="loading" class="grid grid-cols-2 gap-2">
        <div v-for="i in 4" :key="i" class="aspect-square rounded-xl skeleton" />
      </div>

      <div v-else-if="list.length" class="grid grid-cols-2 gap-2">
        <div
          v-for="a in list"
          :key="a.id"
          class="group relative rounded-xl overflow-hidden border border-line/80 bg-ink-800 cursor-grab active:cursor-grabbing animate-fade-up"
          draggable="true"
          @dragstart="dragStart($event, a)"
        >
          <!-- 文档资产 -->
          <div
            v-if="isDoc(a)"
            class="w-full aspect-square flex flex-col items-center justify-center gap-1 px-2 text-center bg-gradient-to-br from-ok/10 via-ink-800 to-ink-850"
          >
            <FileText class="w-6 h-6 text-ok/80" />
            <span class="text-[10px] text-muted leading-tight line-clamp-2 break-all">{{ docName(a) }}</span>
          </div>
          <img
            v-else
            :src="a.thumb_url || a.url"
            class="w-full aspect-square object-cover cursor-zoom-in"
            loading="lazy"
            alt=""
            title="点击预览大图"
            @click="emit('preview', a)"
          />
          <div class="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 transition flex flex-col items-center justify-center gap-1">
            <a
              v-if="isDoc(a)"
              :href="a.url"
              target="_blank"
              class="text-[10px] px-2 py-0.5 rounded bg-white/15 hover:bg-white/25"
            >
              打开文档
            </a>
            <template v-else>
              <button
                class="text-[10px] px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 flex items-center gap-1"
                @click="emit('preview', a)"
              >
                <Maximize2 class="w-3 h-3" />看大图
              </button>
              <button class="text-[10px] px-2 py-0.5 rounded bg-white/15 hover:bg-white/25" @click="emit('useRef', a.url)">
                设为参考
              </button>
            </template>
            <button class="text-[10px] px-2 py-0.5 rounded bg-black/40 hover:text-bad" title="删除" @click="emit('delete', a.id)">
              <Trash2 class="w-3 h-3" />
            </button>
          </div>
          <span class="absolute top-1 left-1 text-[9px] px-1 rounded bg-black/60 text-white/80">
            {{ isDoc(a) ? '文档' : a.tag === 'ref' ? '参考' : '结果' }}
          </span>
        </div>
      </div>

      <div
        v-else
        class="h-full min-h-[180px] rounded-xl border border-dashed flex flex-col items-center justify-center gap-1.5 transition-colors"
        :class="dragging ? 'border-brand bg-brand/10' : 'border-line2'"
      >
        <ImagePlus class="w-6 h-6 text-faint" />
        <p class="text-[11px] text-faint">{{ q ? '没有匹配的素材' : '还没有素材' }}</p>
        <button class="text-[11px] text-brand-soft hover:underline" @click="pick">上传角色 / 场景参考图</button>
      </div>
      <input ref="fileInput" type="file" accept="image/*" multiple class="hidden" @change="onChange" />
    </div>

    <div class="px-3 py-2 border-t border-line/70 flex items-center justify-between text-[10px] text-faint">
      <span>{{ list.length }} 个素材</span>
      <span>支持拖拽引用</span>
    </div>
  </div>
</template>
