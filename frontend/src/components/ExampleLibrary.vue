<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  FileText,
  Image as ImageIcon,
  Play,
  Search,
  Shuffle,
  Sparkles,
  Star,
  Video,
  Wand2,
  X,
} from 'lucide-vue-next'
import { EXAMPLES, KIND_LABEL, SCENARIOS, buildTagGroups, type ExampleItem } from '@/data/scenarios'
import type { TaskType } from '@/types'
import { useMeStore } from '@/stores/me'

const props = withDefaults(defineProps<{ open: boolean; scene?: string }>(), { scene: '' })
const emit = defineEmits<{
  (e: 'update:open', v: boolean): void
  (e: 'apply', item: ExampleItem): void
}>()

const me = useMeStore()

const groups = buildTagGroups()
const active = ref<Record<string, string[]>>({ scene: [], kind: [], style: [], ratio: [] })
const keyword = ref('')

/** 收藏（存在本机浏览器） */
const FAV_KEY = 'ai-studio-fav-examples'
const favs = ref<string[]>(loadFavs())
const onlyFav = ref(false)

function loadFavs(): string[] {
  try {
    const raw = localStorage.getItem(FAV_KEY)
    const arr = raw ? JSON.parse(raw) : []
    return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

function isFav(id: string) {
  return favs.value.includes(id)
}

function toggleFav(id: string) {
  favs.value = isFav(id) ? favs.value.filter((x) => x !== id) : [...favs.value, id]
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(favs.value))
  } catch {
    /* 隐私模式下可能写入失败，忽略 */
  }
  if (onlyFav.value && isFav(id) === false && favs.value.length === 0) onlyFav.value = false
  if (!isFav(id)) return
  me.recordFav()
}

/** 打开时把外部传进来的场景 id 落到「场景」组上 */
watch(
  () => [props.open, props.scene] as const,
  ([open, scene]) => {
    if (!open) return
    const s = SCENARIOS.find((x) => x.id === scene)
    active.value = { scene: s ? [s.name] : [], kind: [], style: [], ratio: [] }
    keyword.value = ''
    onlyFav.value = false
    favs.value = loadFavs()
  },
  { immediate: true },
)

function onKey(e: KeyboardEvent) {
  if (props.open && e.key === 'Escape') emit('update:open', false)
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

const KIND_ICON: Record<TaskType, unknown> = { image: ImageIcon, video: Video, doc: FileText }
const KIND_CLS: Record<TaskType, string> = {
  image: 'text-brand-soft border-brand/30 bg-brand/15',
  video: 'text-aqua border-aqua/30 bg-aqua/15',
  doc: 'text-ok border-ok/30 bg-ok/15',
}

function matchTag(group: string, e: ExampleItem, tag: string) {
  if (group === 'scene') return e.scenarioName === tag
  if (group === 'kind') return KIND_LABEL[e.kind] === tag
  if (group === 'style') return e.template.style === tag
  if (group === 'ratio') return e.template.ratio === tag
  return e.tags.includes(tag)
}

/** 场景 / 类型 单选（再点一次取消），风格 / 比例 可多选叠加 */
const SINGLE = new Set(['scene', 'kind'])

function toggle(group: string, tag: string) {
  const cur = active.value[group] ?? []
  if (SINGLE.has(group)) {
    active.value[group] = cur.includes(tag) ? [] : [tag]
    return
  }
  active.value[group] = cur.includes(tag) ? cur.filter((t) => t !== tag) : [...cur, tag]
}

function clearGroup(group: string) {
  active.value[group] = []
}

const activeCount = computed(() =>
  Object.values(active.value).reduce((n, list) => n + list.length, 0),
)

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return EXAMPLES.filter((e) => {
    if (onlyFav.value && !favs.value.includes(e.id)) return false
    for (const g of groups) {
      const sel = active.value[g.key] ?? []
      if (sel.length && !sel.some((t) => matchTag(g.key, e, t))) return false
    }
    if (!kw) return true
    const hay = [e.template.title, e.template.prompt, e.template.note ?? '', ...e.tags]
      .join(' ')
      .toLowerCase()
    return hay.includes(kw)
  })
})

function reset() {
  active.value = { scene: [], kind: [], style: [], ratio: [] }
  keyword.value = ''
  onlyFav.value = false
}

function use(e: ExampleItem) {
  emit('apply', e)
}

/** 手气不错：从当前筛选结果里随机套用一个 */
function lucky() {
  const pool = filtered.value.length ? filtered.value : EXAMPLES
  const pick = pool[Math.floor(Math.random() * pool.length)]
  if (pick) use(pick)
}
</script>

<template>
  <Teleport to="body">
    <div v-if="props.open" class="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in" @click="emit('update:open', false)" />

      <div
        class="relative w-full max-w-[1060px] h-[86vh] max-h-[88vh] flex flex-col rounded-2xl border border-line2/70 bg-ink-900 shadow-[0_48px_140px_-40px_rgba(0,0,0,.95)] animate-pop overflow-hidden"
      >
        <!-- 头部 -->
        <div class="flex items-center gap-3 px-5 py-3.5 border-b border-line/70 shrink-0">
          <span class="w-8 h-8 rounded-xl bg-brand/15 border border-brand/30 grid place-items-center shrink-0">
            <Sparkles class="w-4 h-4 text-brand-soft" />
          </span>
          <div class="leading-tight min-w-0">
            <p class="text-[14.5px] font-medium">示例库</p>
            <p class="text-[11px] text-faint">
              {{ EXAMPLES.length }} 个可套用示例 · 按标签挑一个，模型 / 比例 / 提示词自动配好
            </p>
          </div>

          <div class="ml-auto flex items-center gap-2">
            <button
              class="h-8 px-2.5 rounded-lg border text-[12px] flex items-center gap-1.5 transition-colors"
              :class="
                onlyFav
                  ? 'border-warn/60 bg-warn/15 text-warn'
                  : 'border-line bg-ink-850/80 text-muted hover:text-warn hover:border-warn/40'
              "
              :title="onlyFav ? '点击看全部示例' : '只看我收藏的示例'"
              @click="onlyFav = !onlyFav"
            >
              <Star class="w-3.5 h-3.5" :fill="onlyFav ? 'currentColor' : 'none'" />
              收藏
              <span class="text-[11px] tabular-nums opacity-80">{{ favs.length }}</span>
            </button>
            <button
              class="h-8 px-2.5 rounded-lg border border-aqua/35 bg-aqua/10 text-aqua text-[12px] hover:bg-aqua/20 transition-colors flex items-center gap-1.5"
              title="从当前筛选结果里随机挑一个套用"
              @click="lucky"
            >
              <Shuffle class="w-3.5 h-3.5" />手气不错
            </button>
            <label class="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line bg-ink-850/80 w-[170px]">
              <Search class="w-3.5 h-3.5 text-faint shrink-0" />
              <input
                v-model="keyword"
                placeholder="搜标题 / 标签"
                class="w-full bg-transparent outline-none text-[12px] placeholder:text-faint"
              />
            </label>
            <button class="btn-icon" title="关闭（Esc）" @click="emit('update:open', false)">
              <X class="w-4 h-4" />
            </button>
          </div>
        </div>

        <!-- 标签筛选 -->
        <div class="px-5 py-3 border-b border-line/70 bg-ink-850/40 shrink-0 flex flex-col gap-2">
          <div v-for="g in groups" :key="g.key" class="flex items-start gap-2">
            <span class="w-[34px] shrink-0 text-[10.5px] text-faint leading-6">{{ g.label }}</span>
            <div class="flex flex-wrap gap-1.5">
              <button
                class="h-6 px-2 rounded-md text-[11px] border transition-colors"
                :class="
                  (active[g.key] ?? []).length === 0
                    ? 'border-brand/50 bg-brand/15 text-brand-soft'
                    : 'border-line/80 text-faint hover:text-muted hover:border-line2'
                "
                @click="clearGroup(g.key)"
              >
                全部
              </button>
              <button
                v-for="t in g.tags"
                :key="t"
                class="h-6 px-2 rounded-md text-[11px] border transition-colors"
                :class="
                  (active[g.key] ?? []).includes(t)
                    ? 'border-brand/60 bg-brand/20 text-txt'
                    : 'border-line/80 text-muted hover:text-txt hover:border-brand/40'
                "
                @click="toggle(g.key, t)"
              >
                {{ t }}
              </button>
            </div>
          </div>
        </div>

        <!-- 结果网格 -->
        <div class="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          <div v-if="filtered.length" class="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
            <div
              v-for="e in filtered"
              :key="e.id"
              role="button"
              tabindex="0"
              class="group relative text-left cursor-pointer rounded-xl border border-line/80 bg-ink-800/60 overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/60 hover:shadow-[0_16px_40px_-22px_rgba(124,92,255,.95)] focus:outline-none focus:border-brand/70"
              @click="use(e)"
              @keydown.enter="use(e)"
            >
              <!-- 预览：图像/视频用真实图，文档用 HTML 小样卡 -->
              <div class="relative aspect-[4/3] overflow-hidden">
                <img
                  v-if="e.thumb"
                  :src="e.thumb"
                  :alt="e.template.title"
                  class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
                <div
                  v-else
                  class="w-full h-full bg-ink-750 px-3 py-2.5 flex flex-col gap-1.5"
                >
                  <div class="flex items-center gap-1.5">
                    <span class="w-5 h-5 rounded grid place-items-center bg-ok/15 border border-ok/25">
                      <FileText class="w-3 h-3 text-ok" />
                    </span>
                    <span class="text-[9.5px] text-ok">文档示例</span>
                    <span class="ml-auto text-[8.5px] text-faint border border-line2/70 rounded px-1">MD</span>
                  </div>
                  <p class="text-[11px] font-medium leading-snug line-clamp-1">{{ e.template.title }}</p>
                  <div class="space-y-1">
                    <div class="h-1.5 rounded-full bg-line2/70" />
                    <div class="h-1.5 rounded-full bg-line2/60 w-[86%]" />
                    <div class="h-1.5 rounded-full bg-line2/50 w-[92%]" />
                    <div class="h-1.5 rounded-full bg-line2/40 w-[64%]" />
                    <div class="h-1.5 rounded-full bg-line2/30 w-[78%]" />
                    <div class="h-1.5 rounded-full bg-line2/25 w-[52%]" />
                  </div>
                  <div class="mt-auto rounded-md border border-line2/60 p-1.5">
                    <div class="grid grid-cols-3 gap-1">
                      <div v-for="i in 6" :key="i" class="h-1.5 rounded-sm bg-line2/45" />
                    </div>
                  </div>
                </div>

                <span class="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-ink-900/95 to-transparent pointer-events-none" />

                <span class="absolute top-2 left-2 chip" :class="KIND_CLS[e.kind]">
                  <component :is="KIND_ICON[e.kind]" class="w-3 h-3" />
                  {{ KIND_LABEL[e.kind] }}
                </span>
                <span
                  v-if="e.template.ratio"
                  class="absolute bottom-2 left-2 text-[9.5px] text-txt/80 bg-black/50 border border-white/10 rounded px-1.5 h-[18px] leading-[16px]"
                >
                  {{ e.template.ratio }}
                </span>

                <!-- 收藏 -->
                <button
                  class="absolute top-2 right-2 z-10 w-6 h-6 rounded-full grid place-items-center border transition-all"
                  :class="
                    isFav(e.id)
                      ? 'bg-warn/20 border-warn/60 text-warn'
                      : 'bg-black/45 border-white/15 text-white/70 hover:text-warn hover:border-warn/50'
                  "
                  :title="isFav(e.id) ? '取消收藏' : '收藏这个示例'"
                  @click.stop="toggleFav(e.id)"
                >
                  <Star class="w-3.5 h-3.5" :fill="isFav(e.id) ? 'currentColor' : 'none'" />
                </button>
                <span
                  v-if="e.kind === 'video'"
                  class="absolute inset-0 grid place-items-center pointer-events-none"
                >
                  <span class="w-9 h-9 rounded-full bg-black/45 border border-white/25 grid place-items-center">
                    <Play class="w-3.5 h-3.5 text-white translate-x-[1px]" />
                  </span>
                </span>
                <span
                  class="absolute bottom-2 right-2 text-[10px] text-brand-soft flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                >
                  <Wand2 class="w-3 h-3" />一键套用
                </span>
              </div>

              <div class="px-2.5 py-2">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="text-[11px] shrink-0">{{ e.scenarioEmoji }}</span>
                  <span class="text-[12px] font-medium truncate">{{ e.template.title }}</span>
                </div>
                <div class="mt-1 flex flex-wrap gap-x-1.5 gap-y-0.5">
                  <span v-for="t in e.template.tags ?? []" :key="t" class="text-[9.5px] text-faint">#{{ t }}</span>
                </div>
              </div>
            </div>
          </div>

          <div v-else class="h-full min-h-[240px] flex flex-col items-center justify-center gap-2 text-center">
            <p class="text-[13px] text-muted">没有匹配的示例</p>
            <button class="btn-ghost h-7 px-3 text-[11.5px]" @click="reset">清空筛选</button>
          </div>
        </div>

        <!-- 底部 -->
        <div class="px-5 py-2.5 border-t border-line/70 flex items-center gap-3 text-[10.5px] text-faint shrink-0">
          <span>共 {{ filtered.length }} / {{ EXAMPLES.length }} 个示例</span>
          <span v-if="onlyFav" class="text-warn">只看收藏（{{ favs.length }}）</span>
          <span v-if="activeCount" class="text-brand-soft">{{ activeCount }} 个标签生效中</span>
          <button
            v-if="activeCount || onlyFav || keyword"
            class="ml-auto underline decoration-dotted hover:text-muted"
            @click="reset"
          >
            清空筛选
          </button>
          <span v-else class="ml-auto">点卡片右上角 ☆ 可收藏 · 套用后自动切模型，未配 Key 时回落本地模拟引擎</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>
