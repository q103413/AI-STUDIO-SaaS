<script setup lang="ts">
import {visiting} from '@/api/experience'
import {copyText} from '@/copyText'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  Clock,
  FileText,
  Grid2X2,
  Image as ImageIcon,
  Layers,
  Search,
  Star,
  Video as VideoIcon,
  X,
} from 'lucide-vue-next'
import CompareStudio from '@/components/gallery/CompareStudio.vue'
import TopBar from '@/components/TopBar.vue'
import GalleryCard from '@/components/gallery/GalleryCard.vue'
import GalleryDetail from '@/components/gallery/GalleryDetail.vue'
import Shelf from '@/labs/Shelf.vue'
import AssetManager from '@/components/gallery/AssetManager.vue'
import { useWorkbenchStore } from '@/stores/workbench'
import { useSseStore } from '@/stores/sse'
import { useUiStore } from '@/stores/ui'
import { useMeStore } from '@/stores/me'
import { api } from '@/api'
import type { Asset, Job, TaskType } from '@/types'

const wb = useWorkbenchStore()
const sse = useSseStore()
const ui = useUiStore()
const me = useMeStore()

const FAV_KEY = ((visiting.value?'guest-':'')+'ai-studio-fav-jobs')

const compare=ref<InstanceType<typeof CompareStudio>>()
const catalog=['/heroes/sky.webp','/heroes/comic.jpg','/thumbs/portrait-1.jpg','/thumbs/guochao-1.jpg','/thumbs/pet-2.jpg','/thumbs/music-1.jpg']
const tab = ref<'works' | 'assets'|'shelf'>(ui.openShelf?'shelf':'works')
ui.openShelf=false
const typeFilter = ref<'all' | TaskType | 'fav' | 'recent'>('all')
const q = ref('')
const modelFilter = ref('')
const detailJob = ref<Job | null>(null)
const allJobs = ref<Job[]>([])
const allAssets = ref<Asset[]>([])
const favIds = ref<Set<string>>(new Set(loadFavs()))
const loading = ref(true)

function loadFavs(): string[] {
  try {
    const raw = localStorage.getItem(FAV_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}
function persistFavs() {
  localStorage.setItem(FAV_KEY, JSON.stringify([...favIds.value]))
}

const TABS: { key: 'all' | TaskType | 'fav' | 'recent'; label: string; icon: unknown }[] = [
  { key: 'all', label: '全部', icon: Grid2X2 },
  { key: 'image', label: '图片', icon: ImageIcon },
  { key: 'video', label: '视频', icon: VideoIcon },
  { key: 'doc', label: '文档', icon: FileText },
  { key: 'fav', label: '收藏', icon: Star },
  { key: 'recent', label: '最近生成', icon: Clock },
]

const models = computed(() => {
  const set = new Map<string, string>()
  for (const j of allJobs.value) {
    if (!set.has(j.model_id)) set.set(j.model_id, j.model_name || j.model_id)
  }
  return [...set.entries()]
})

const filteredJobs = computed(() => {
  let arr = allJobs.value
  if (typeFilter.value === 'fav') arr = arr.filter((j) => favIds.value.has(j.id))
  else if (typeFilter.value === 'recent') arr = [...arr].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
  else if (typeFilter.value !== 'all') arr = arr.filter((j) => j.task_type === typeFilter.value)

  if (modelFilter.value) arr = arr.filter((j) => j.model_id === modelFilter.value)

  const kw = q.value.trim().toLowerCase()
  if (kw) arr = arr.filter((j) => `${j.prompt} ${j.model_name ?? ''} ${j.provider} ${j.id}`.toLowerCase().includes(kw))
  return arr
})

const stats = computed(() => {
  const c = { image: 0, video: 0, doc: 0 }
  for (const j of allJobs.value) {
    if (j.status === 'succeeded' && j.task_type in c) c[j.task_type as keyof typeof c] += 1
  }
  return c
})

function toggleFav(id: string) {
  if (favIds.value.has(id)) favIds.value.delete(id)
  else favIds.value.add(id)
  favIds.value = new Set(favIds.value)
  persistFavs()
}

function openDetail(job: Job) {
  detailJob.value = job
}

async function download(url: string) {
  try {
    const res = await fetch(url)
    const blob = await res.blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    const ext=({'image/jpeg':'jpg','video/webm':'webm','text/markdown':'md'} as Record<string,string>)[blob.type.split(';')[0]]
    a.download = url.startsWith('blob:') && ext ? 'AI-Studio-'+Date.now()+'.'+ext : url.split('/').pop()?.split('?')[0] || 'asset'
    a.click()
    URL.revokeObjectURL(a.href)
    ui.ok('已开始下载')
  } catch {
    window.open(url, '_blank')
  }
}

async function onCopyText(text: string) {
  try {
    await copyText(text)
    ui.ok('已复制')
  } catch {
    ui.err('复制失败')
  }
}

function rework(job: Job) {
  detailJob.value = null
  wb.pendingEntry = { taskFilter: job.task_type, rework:{ title: '再次创作', kind: job.task_type, prompt: job.prompt, params: tryParse(job.params_json), modelIds: [job.model_id] }}
  ui.goWorkbench()
}

function tryParse(s?: string): Record<string, unknown> {
  try {
    return s ? JSON.parse(s) : {}
  } catch {
    return {}
  }
}

async function retryJob(id: string) {
  try {
    await wb.retry(id)
    await loadData()
    ui.ok('已重新提交')
  } catch (e) {
    ui.err('重试失败', (e as Error).message)
  }
}

async function deleteAssets(ids: string[]) {
  try {
    for (const id of ids) await wb.removeAsset(id)
    allAssets.value = allAssets.value.filter((a) => !ids.includes(a.id))
    ui.ok(`已删除 ${ids.length} 个资产`)
  } catch (e) {
    ui.err('删除失败', (e as Error).message)
  }
}

async function uploadAssets(files: File[], tag: string) {
  try {
    for (const f of files) {
      const asset = await wb.upload(f, tag)
      allAssets.value = [asset, ...allAssets.value]
    }
    ui.ok(`已上传 ${files.length} 个素材`)
  } catch (e) {
    ui.err('上传失败', (e as Error).message)
  }
}

async function setAssetTag(id: string, tag: string) {
  // 后端 tag 为单值，无单独改接口；用删除+重传的方式成本高，这里通过重新上传同 URL 不可行。
  // 直接调用上传接口不适用已有 URL，故前端仅做提示：tag 由上传时确定。
  ui.info('分类在上传时确定，当前后端不支持修改已有素材分类')
}

function previewAsset(asset: Asset) {
  window.open(asset.url, '_blank')
}

async function loadData() {
  loading.value = true
  try {
    const [jobs, assets] = await Promise.all([api.jobs({ limit: 200 }), api.assets()])
    allJobs.value = jobs
    allAssets.value = assets
  } catch (e) {
    ui.err('加载失败', (e as Error).message)
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  wb.reset()
  me.load()
  try {
    await wb.bootstrap()
    sse.connect(
      () => wb.currentProjectId,
      (evt, payload) => {
        wb.applySSE(evt, payload)
        if (evt === 'job.created' || evt === 'job.updated') {
          const p = payload as Job
          const i = allJobs.value.findIndex((j) => j.id === p.id)
          if (i >= 0) allJobs.value[i] = p
          else allJobs.value = [p, ...allJobs.value]
        }
        if (evt === 'asset.created') {
          allAssets.value = [payload as Asset, ...allAssets.value]
        }
      },
    )
  } catch (e) {
    ui.err('初始化失败', (e as Error).message)
  }
  await loadData()
})
onBeforeUnmount(() => sse.close())
</script>

<template>
  <div class="h-screen w-full flex flex-col bg-ink-950 overflow-hidden">
    <TopBar />

    <div class="collection">
      <div><h1>作品库</h1><p>已载入 {{allJobs.length}} 条创作记录 · {{allAssets.length}} 份素材</p></div>
      <CompareStudio ref="compare" :jobs="allJobs" :assets="allAssets"/>
      <button class="btn-primary text-xs" @click="ui.goWorkbench()">＋ 新创作</button>
    </div>
    <!-- 主工具栏 -->
    <div class="px-4 md:px-6 py-3 border-b border-line/70 flex items-center gap-2 flex-wrap shrink-0 bg-ink-900/40">
      <!-- 作品 / 资产切换 -->
      <div class="flex items-center gap-1 p-1 rounded-xl bg-ink-850 border border-line/70">
        <button
          class="h-8 px-3 rounded-lg text-[12px] font-medium transition flex items-center gap-1.5"
          :class="tab === 'works' ? 'bg-brand-grad text-white shadow' : 'text-muted hover:text-txt'"
          @click="tab = 'works'"
        >
          <Grid2X2 class="w-3.5 h-3.5" />作品画廊
        </button>
        <button
          class="h-8 px-3 rounded-lg text-[12px] font-medium transition flex items-center gap-1.5"
          :class="tab === 'assets' ? 'bg-brand-grad text-white shadow' : 'text-muted hover:text-txt'"
          @click="tab = 'assets'"
        >
          <Layers class="w-3.5 h-3.5" />素材资产
        </button>
        <button class="h-8 px-3 rounded-lg text-[12px] font-medium" :class="tab==='shelf'?'bg-brand-grad text-white shadow':'text-muted hover:text-txt'" @click="tab='shelf'">本机作品</button>
      </div>

      <!-- 统计 -->
      <div class="hidden md:flex items-center gap-3 ml-2 text-[11px] text-faint shrink-0">
        <span>图片 <b class="text-txt">{{ stats.image }}</b></span>
        <span>视频 <b class="text-txt">{{ stats.video }}</b></span>
        <span>文档 <b class="text-txt">{{ stats.doc }}</b></span>
      </div>

      <div class="gallery-filters ml-auto flex items-center gap-2 flex-wrap">
        <template v-if="tab === 'works'">
          <div class="flex items-center gap-1 flex-wrap">
            <button
              v-for="t in TABS"
              :key="t.key"
              class="h-8 px-2.5 rounded-lg text-[11.5px] transition border flex items-center gap-1"
              :class="typeFilter === t.key ? 'bg-brand/15 text-brand-soft border-brand/40' : 'text-muted border-line/70 hover:text-txt'"
              @click="typeFilter = t.key"
            >
              <component :is="t.icon" class="w-3 h-3" />
              {{ t.label }}
            </button>
          </div>
          <select v-model="modelFilter" class="input-base h-8 px-2 text-[11.5px] w-[120px]">
            <option value="">全部模型</option>
            <option v-for="[id, name] in models" :key="id" :value="id">{{ name }}</option>
          </select>
          <label class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-line/80 bg-ink-850/70 focus-within:border-brand/50 w-[170px]">
            <Search class="w-3.5 h-3.5 text-faint shrink-0" />
            <input v-model="q" placeholder="搜提示词 / 模型 / ID" class="w-full bg-transparent outline-none text-[11.5px] text-txt placeholder:text-faint" />
            <button v-if="q" class="text-faint hover:text-txt" @click="q = ''"><X class="w-3 h-3" /></button>
          </label>
        </template>
      </div>
    </div>

    <!-- 作品：Masonry 画廊 -->
    <div v-if="tab === 'works'" class="flex-1 min-h-0 overflow-y-auto px-4 md:px-6 py-5">
      <div v-if="loading" class="columns-2 sm:columns-3 lg:columns-4 xl:columns-5 gap-4">
        <div v-for="i in 10" :key="i" class="mb-4 break-inside-avoid rounded-xl skeleton" :class="i % 3 === 0 ? 'aspect-[4/5]' : i % 3 === 1 ? 'aspect-square' : 'aspect-[4/3]'" />
      </div>

      <div v-else-if="filteredJobs.length" class="columns-2 sm:columns-3 lg:columns-4 xl:columns-5 gap-4">
        <GalleryCard
          v-for="job in filteredJobs"
          :key="job.id"
          :job="job"
          :fav="favIds.has(job.id)"
          @open="openDetail"
          @fav="toggleFav"
        />
      </div>

      <div v-else-if="!allJobs.length&&!q&&typeFilter==='all'" class="sample-wall">
        <h2>挑两张图，比较不同的画面</h2>
        <p>这些是示例图片。选择一张开始对比，或把喜欢的画面带入画布。</p>
        <div><button v-for="(img,i) in catalog" :key="img" @click="compare?.open(img)">
        <img :src="img" alt=""><span>示例 0{{i+1}}　·　开始对比 ↗</span></button></div>
      </div>
      <div v-else class="h-full min-h-[260px] flex flex-col items-center justify-center gap-2 text-faint">
        <Grid2X2 class="w-8 h-8" />
        <p class="text-[12px]">{{ q || typeFilter !== 'all' ? '没有匹配的作品' : '还没有作品，去工作台生成第一张图吧' }}</p>
      </div>
    </div>

    <!-- 资产 -->
    <Shelf v-else-if="tab==='shelf'"/>
    <AssetManager
      v-else
      :assets="allAssets"
      :projects="wb.projects"
      :loading="loading"
      @upload="uploadAssets"
      @delete="deleteAssets"
      @tag="setAssetTag"
      @preview="previewAsset"
    />

    <!-- 详情抽屉 -->
    <GalleryDetail
      :job="detailJob"
      :assets="allAssets"
      @close="detailJob = null"
      @fav="toggleFav"
      @retry="retryJob"
      @rework="rework"
      @delete-assets="deleteAssets"
      @download="download"
      @copy="onCopyText"
    />
  </div>
</template>

<style scoped>
.collection{display:flex;align-items:center;gap:12px;padding:22px 24px 12px;background:#101018}
.collection div{margin-right:auto}
.collection h1,.sample-wall h2{font-size:21px;font-weight:650}
.collection p,.sample-wall p{color:#aaa9bc;font-size:13px;margin-top:6px}
.gallery-filters{min-width:0}
.sample-wall{max-width:1190px;margin:25px auto}
.sample-wall div{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:22px 0}
.sample-wall button{position:relative;border-radius:16px;overflow:hidden;aspect-ratio:1.8}
.sample-wall img{width:100%;height:100%;object-fit:cover;transition:transform .3s}
.sample-wall button:hover img{transform:scale(1.05)}
.sample-wall span{position:absolute;inset:auto 0 0;text-align:left;padding:45px 16px 14px;background:linear-gradient(transparent,#060612d9);font-size:13px}
@media(max-width:720px){.sample-wall div{grid-template-columns:repeat(2,1fr);gap:9px}.sample-wall button{aspect-ratio:1}.collection{padding:12px;gap:6px}.collection p{display:none}.sample-wall h2{font-size:17px}.gallery-filters>div{flex-wrap:nowrap;overflow-x:auto;width:100%}.gallery-filters button{white-space:nowrap;flex:none}.gallery-filters label{flex:1}.gallery-filters{width:100%}.sample-wall span{font-size:11px;padding:32px 8px 8px}}
</style>
