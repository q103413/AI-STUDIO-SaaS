<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  Blend, PanelsTopLeft, Image, Film, PenLine, Workflow, Box, Scan, Orbit, Clapperboard, Palette, Sparkles, Wand2,
} from 'lucide-vue-next'
import { api } from '@/api'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { useWorkbenchStore } from '@/stores/workbench'
import type { Job, TaskType } from '@/types'
import type { ExampleItem } from '@/data/scenarios'
import PosterLab from '@/components/home/PosterLab.vue'
import Showreel from '@/components/home/Showreel.vue'
import Inspiration from '@/components/home/Inspiration.vue'
import HomeStats from '@/components/home/HomeStats.vue'

import RecentWorks from '@/components/home/RecentWorks.vue'
import TopBar from '@/components/TopBar.vue'

const poster = ref<InstanceType<typeof PosterLab>>()
const auth = useAuthStore()
const ui = useUiStore()
const store = useWorkbenchStore()

const allJobs = ref<Job[]>([])
const loading = ref(true)
const succeededJobs = computed(() => allJobs.value.filter((j) => j.status === 'succeeded'))
const stats = computed(() => ({
  total: succeededJobs.value.length,
  images: succeededJobs.value.filter((j) => j.task_type === 'image').length,
  videos: succeededJobs.value.filter((j) => j.task_type === 'video').length,
  docs: succeededJobs.value.filter((j) => j.task_type === 'doc').length,
}))

onMounted(async () => {
  try {
    allJobs.value = await api.jobs({ limit: 60 })
  } catch {
    allJobs.value = []
  } finally {
    loading.value = false
  }
})

type HomeEntry = {
  mode?: 'free' | 'agent'
  sceneId?: string
  taskFilter?: 'all' | TaskType
  applyTemplate?: boolean
  exampleId?: string
  prompt?: string
}

function goWorkbench(entry?: HomeEntry) {
  store.pendingEntry = entry ?? null
  ui.goWorkbench()
}

function startCreate() {
  store.pendingEntry = null
  ui.goWorkbench()
}

const ideas = ref<InstanceType<typeof Inspiration>>()
const entries = [
  ['image', '图片创作', Image, '#ac93ff'],
  ['video', '视频生成', Film, '#66c3ff'],
  ['doc', '文案写作', PenLine, '#69e3c2'],
  ['motion','光影实验室',Blend,'#ffa478'],
  ['board','灵感拼贴',PanelsTopLeft,'#b5ed91'],
  ['canvas', '无限画布', Palette, '#ff9cae'],
  ['agent', '工作流', Workflow, '#ffbd79'],
  ['director', '导演台', Clapperboard, '#e69afa'],
  ['modelstudio', '3D 模型', Box, '#82a6ff'],
  ['gaussian', '3D 世界', Orbit, '#61dbeb'],
  ['astra', 'Astra', Sparkles, '#bea6ff'],
  ['multimodal', '多模态', Scan, '#f1ae8b'],
] as const
function enterStudio(
  type:
    | 'image'
    | 'video'
    | 'doc'
    | 'agent'
    | 'modelstudio'
    | 'canvas'
    | 'astra'
    | 'multimodal'
    | 'director'
    | 'gaussian' | 'motion' | 'board',
) {
  if(type==='motion'||type==='board'){ui.view=type;return}
  // Agent Studio 已升级为独立的可视化工作流编辑器
  if (type === 'agent') {
    ui.goAgent()
    return
  }
  // 3D 模型工坊是独立的 Three.js 展示工具
  if (type === 'modelstudio') {
    ui.goModelStudio()
    return
  }
  // AI 画布是独立的 Konva 无限画布
  if (type === 'canvas') {
    ui.goCanvas()
    return
  }
  // Astra 是 GPT-6.3 Astra 多模态理解体验页
  if (type === 'astra') {
    ui.goAstra()
    return
  }
  // 多模态实验室是图片/视频/音频理解体验中心
  if (type === 'multimodal') {
    ui.goMultimodal()
    return
  }
  // AI Director 是专业 AI 导演工作站
  if (type === 'director') {
    ui.goDirector()
    return
  }
  // 3D 世界工坊是 Gaussian Splatting 场景查看器
  if (type === 'gaussian') {
    ui.goGaussian()
    return
  }
  const map: Record<string, HomeEntry> = {
    image: { sceneId: 'ecom', taskFilter: 'image', applyTemplate: true },
    video: { sceneId: 'comic', taskFilter: 'video', exampleId: 'comic-2' },
    doc: { sceneId: 'writing', taskFilter: 'doc', applyTemplate: true },
  }
  goWorkbench(map[type])
}

function applyExample(item: ExampleItem, prompt: string) {
  goWorkbench({ sceneId: item.scenarioId, exampleId: item.id, prompt })
}

</script>
<template>
  <div class="hub">
    <TopBar />
    <PosterLab ref="poster" />
    <main>
      <Showreel @board="ui.openBoard" @choose="ideas?.preview($event)" />
      <nav aria-label="创作工具">
        <button
          v-for="[id, label, icon, color] in entries"
          :key="id"
          :aria-label="label"
          :style="{ '--accent': color }"
          @click="enterStudio(id)"
        >
          <span><component :is="icon" :size="23" :stroke-width="1.75" /><b v-if="id==='motion'||id==='board'">NEW</b></span>{{ label }}
        </button>
      </nav>
      <button
        class="sm:hidden text-brand-soft flex justify-center gap-2 text-sm pt-5 w-full"
        @click="poster?.show()"
      >
        <Sparkles :size="18" />设计海报
      </button>
      <Inspiration ref="ideas" @use="applyExample" />
    </main>
    <RecentWorks v-if="allJobs.length" :jobs="allJobs" :loading="loading" @continue="startCreate" />
    <!-- 数据展示 -->
    <HomeStats v-if="!auth.visiting"
      :total="stats.total"
      :images="stats.images"
      :videos="stats.videos"
      :docs="stats.docs"
      :balance="auth.balance"
      :jobs="allJobs"
      :loading="loading"
    />

  </div>
</template>
<style scoped>
.hub{min-height:100dvh;background:#0c0c13;padding-bottom:60px}
.hub :deep(.studio-top){position:sticky;top:0;padding:0 4%;height:70px}
main{width:92%;max-width:1560px;margin:auto;padding:24px 0}
nav button{display:flex;align-items:center}
nav {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 8px;
  padding: 26px 0;
  border-bottom: 1px solid #ffffff12;
}
nav button {
  flex-direction: column;
  gap: 10px;
  color: #d7d6e3;
  font-size: 13px;
  font-weight: 500;
  transition: 0.2s;
}
nav button span {
  background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 18%, #11111a), #15151f);
  width: 52px;
  height: 52px;
  color: var(--accent);
  border: 1px solid color-mix(in srgb, var(--accent) 19%, transparent);
  border-radius: 17px;
  display: grid;
  place-items: center;
  transition: 0.2s;
}
nav button span{position:relative}
nav b{font-size:9px;position:absolute;right:-12px;top:-6px;border-radius:5px;padding:1px 4px;background:var(--accent);color:#0d0a13;font-weight:800;letter-spacing:.04em}
nav button:hover span {
  transform: translateY(-4px);
  border-color: var(--accent);
  box-shadow: 0 6px 20px color-mix(in srgb, var(--accent) 14%, transparent);
}
nav button:hover {
  color: white;
}
@media (max-width: 1000px) {
  nav {
    grid-template-columns: repeat(6, 1fr);
    row-gap: 18px;
  }
}
@media(max-width:640px){
  .hub :deep(.studio-top){height:58px}
  nav button{font-size:12px;gap:7px}
  nav button span{width:42px;height:42px;border-radius:13px}
  main{padding-top:14px}
  nav{padding:18px 0;grid-template-columns:repeat(4,1fr)}
}
</style>
