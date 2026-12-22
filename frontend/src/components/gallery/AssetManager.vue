<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  CheckSquare,
  FileText,
  Film,
  ImagePlus,
  Layers,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-vue-next'
import type { Asset, Project } from '@/types'

const props = defineProps<{ assets: Asset[]; projects: Project[]; loading: boolean }>()
const emit = defineEmits<{
  (e: 'upload', files: File[], tag: string): void
  (e: 'delete', ids: string[]): void
  (e: 'tag', id: string, tag: string): void
  (e: 'preview', asset: Asset): void
}>()

const TAGS = [
  { value: 'ref', label: '参考' },
  { value: 'output', label: '输出' },
  { value: '角色', label: '角色' },
  { value: '场景', label: '场景' },
  { value: '风格', label: '风格' },
  { value: '素材', label: '素材' },
]

const tagFilter = ref('')
const q = ref('')
const selected = ref<Set<string>>(new Set())
const fileInput = ref<HTMLInputElement | null>(null)
const uploadTag = ref('ref')
const showTagPicker = ref(false)

const tagLabel = (v: string) => TAGS.find((t) => t.value === v)?.label ?? v

const filtered = computed(() => {
  let arr = props.assets
  if (tagFilter.value) arr = arr.filter((a) => a.tag === tagFilter.value)
  const kw = q.value.trim().toLowerCase()
  if (kw) {
    arr = arr.filter((a) => `${a.asset_type} ${a.tag} ${a.url} ${docName(a)}`.toLowerCase().includes(kw))
  }
  return arr
})

const projectTitle = (id?: string) => props.projects.find((p) => p.id === id)?.title ?? '—'

function isDoc(a: Asset) {
  return a.asset_type === 'doc' || /\.(md|txt|docx?)$/i.test(a.url)
}
function isVideo(a: Asset) {
  return a.asset_type === 'video' || /\.(mp4|webm|mov)$/i.test(a.url)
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
  if (input.files?.length) emit('upload', Array.from(input.files), uploadTag.value)
  input.value = ''
}

function toggle(id: string) {
  const s = new Set(selected.value)
  if (s.has(id)) s.delete(id)
  else s.add(id)
  selected.value = s
}

function toggleAll() {
  if (selected.value.size === filtered.value.length) selected.value = new Set()
  else selected.value = new Set(filtered.value.map((a) => a.id))
}

function batchDelete() {
  if (!selected.value.size) return
  emit('delete', [...selected.value])
  selected.value = new Set()
}

function setTag(id: string, tag: string) {
  emit('tag', id, tag)
}
</script>

<template>
  <div class="flex-1 min-h-0 flex flex-col">
    <!-- 工具栏 -->
    <div class="px-4 md:px-6 py-3 border-b border-line/70 flex items-center gap-2 flex-wrap shrink-0">
      <div class="relative">
        <button class="btn-primary h-9 px-3 text-[12px] gap-1.5" @click="pick">
          <Upload class="w-3.5 h-3.5" />上传素材
        </button>
        <input ref="fileInput" type="file" multiple class="hidden" @change="onChange" />
      </div>

      <!-- 上传分类选择 -->
      <div class="relative">
        <button class="btn-ghost h-9 px-2.5 text-[12px] gap-1" title="上传分类" @click="showTagPicker = !showTagPicker">
          <Layers class="w-3.5 h-3.5" />分类：{{ tagLabel(uploadTag) }}
        </button>
        <div
          v-if="showTagPicker"
          class="absolute top-10 left-0 z-30 w-[160px] rounded-xl border border-line2 bg-ink-900 shadow-xl p-1.5 grid grid-cols-2 gap-1"
        >
          <button
            v-for="t in TAGS"
            :key="t.value"
            class="h-8 rounded-lg text-[11px] transition"
            :class="uploadTag === t.value ? 'bg-brand/20 text-brand-soft border border-brand/40' : 'text-muted hover:bg-ink-800 border border-transparent'"
            @click="uploadTag = t.value; showTagPicker = false"
          >
            {{ t.label }}
          </button>
        </div>
      </div>

      <!-- 筛选 chips -->
      <div class="flex items-center gap-1 flex-wrap">
        <button
          class="h-8 px-2.5 rounded-lg text-[11.5px] transition border"
          :class="tagFilter === '' ? 'bg-brand/15 text-brand-soft border-brand/40' : 'text-muted border-line/70 hover:text-txt'"
          @click="tagFilter = ''"
        >
          全部 {{ assets.length }}
        </button>
        <button
          v-for="t in TAGS"
          :key="t.value"
          class="h-8 px-2.5 rounded-lg text-[11.5px] transition border"
          :class="tagFilter === t.value ? 'bg-brand/15 text-brand-soft border-brand/40' : 'text-muted border-line/70 hover:text-txt'"
          @click="tagFilter = t.value"
        >
          {{ t.label }} {{ assets.filter((a) => a.tag === t.value).length }}
        </button>
      </div>

      <div class="ml-auto flex items-center gap-2">
        <button class="btn-ghost h-8 px-2.5 text-[11.5px] gap-1" @click="toggleAll">
          <CheckSquare class="w-3.5 h-3.5" />全选
        </button>
        <button
          v-if="selected.size"
          class="flex items-center gap-1 h-8 px-2.5 rounded-lg bg-bad/15 border border-bad/40 text-bad text-[11.5px] hover:bg-bad/25 transition"
          @click="batchDelete"
        >
          <Trash2 class="w-3.5 h-3.5" />删除 {{ selected.size }}
        </button>
        <label class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line/80 bg-ink-850/70 focus-within:border-brand/50 w-[180px]">
          <Search class="w-3.5 h-3.5 text-faint shrink-0" />
          <input v-model="q" placeholder="搜素材 / 类型 / 标签" class="w-full bg-transparent outline-none text-[11.5px] text-txt placeholder:text-faint" />
          <button v-if="q" class="text-faint hover:text-txt" @click="q = ''"><X class="w-3 h-3" /></button>
        </label>
      </div>
    </div>

    <!-- 网格 -->
    <div class="flex-1 min-h-0 overflow-y-auto p-4 md:p-6">
      <div v-if="loading" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        <div v-for="i in 10" :key="i" class="aspect-square rounded-xl skeleton" />
      </div>

      <div v-else-if="filtered.length" class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        <div
          v-for="a in filtered"
          :key="a.id"
          class="group relative rounded-xl overflow-hidden border bg-ink-900 transition"
          :class="selected.has(a.id) ? 'border-brand ring-2 ring-brand/40' : 'border-line/70 hover:border-line2'"
          @click="toggle(a.id)"
        >
          <!-- 文档 -->
          <div
            v-if="isDoc(a)"
            class="w-full aspect-square flex flex-col items-center justify-center gap-1 px-2 text-center bg-gradient-to-br from-ok/10 via-ink-800 to-ink-850"
          >
            <FileText class="w-7 h-7 text-ok/80" />
            <span class="text-[10px] text-muted leading-tight line-clamp-2 break-all">{{ docName(a) }}</span>
          </div>
          <!-- 视频 -->
          <div v-else-if="isVideo(a)" class="relative w-full aspect-square bg-ink-800 grid place-items-center">
            <video :src="a.url" :poster="a.thumb_url" class="absolute inset-0 w-full h-full object-cover" muted playsinline preload="metadata" />
            <Film class="relative w-7 h-7 text-white/80" />
          </div>
          <img v-else :src="a.thumb_url || a.url" class="w-full aspect-square object-cover" loading="lazy" alt="" />

          <!-- 选中勾 -->
          <span
            class="absolute top-2 left-2 w-5 h-5 rounded-md border grid place-items-center transition"
            :class="selected.has(a.id) ? 'bg-brand border-brand text-white' : 'bg-black/50 border-white/30 opacity-0 group-hover:opacity-100'"
          >
            <CheckSquare v-if="selected.has(a.id)" class="w-3 h-3" />
          </span>

          <!-- 角标 -->
          <span class="absolute top-2 right-2 text-[9.5px] px-1.5 py-0.5 rounded bg-black/65 text-white/85">
            {{ tagLabel(a.tag) }}
          </span>

          <!-- hover：改分类 -->
          <div class="absolute bottom-0 inset-x-0 bg-black/70 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition flex items-center gap-1 px-2 py-1.5 overflow-x-auto">
            <button
              v-for="t in TAGS"
              :key="t.value"
              class="shrink-0 text-[9.5px] px-1.5 py-0.5 rounded transition"
              :class="a.tag === t.value ? 'bg-brand/40 text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'"
              @click.stop="setTag(a.id, t.value)"
            >
              {{ t.label }}
            </button>
          </div>
        </div>
      </div>

      <div v-else class="h-full min-h-[240px] flex flex-col items-center justify-center gap-2 text-faint">
        <ImagePlus class="w-8 h-8" />
        <p class="text-[12px]">{{ q || tagFilter ? '没有匹配的素材' : '还没有素材，上传第一张参考图或角色图吧' }}</p>
      </div>
    </div>

    <!-- 底部统计 -->
    <div class="px-4 md:px-6 py-2 border-t border-line/70 flex items-center justify-between text-[10.5px] text-faint shrink-0">
      <span>共 {{ assets.length }} 个素材 · 筛选出 {{ filtered.length }}</span>
      <span v-if="selected.size">已选 {{ selected.size }} 个</span>
      <span v-else>点击素材可批量选择</span>
    </div>
  </div>
</template>
