<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  Blend,
  PanelsTopLeft,
  Image,
  Film,
  PenLine,
  Workflow,
  Box,
  Scan,
  Orbit,
  Clapperboard,
  Palette,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Compass,
  SlidersHorizontal,
  FolderOpen,
  House,
} from 'lucide-vue-next';
import { api } from '@/api';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import { useWorkbenchStore } from '@/stores/workbench';
import type { Job, TaskType, AIModel } from '@/types';
import type { ExampleItem } from '@/data/scenarios';
import PosterLab from '@/components/home/PosterLab.vue';
import CreativeLaunch from '@/components/home/CreativeLaunch.vue';
import ModelCenter from '@/components/home/ModelCenter.vue';
import FeaturedStudios from '@/components/home/FeaturedStudios.vue';
import Inspiration from '@/components/home/Inspiration.vue';
import HomeStats from '@/components/home/HomeStats.vue';

import RecentWorks from '@/components/home/RecentWorks.vue';
import TopBar from '@/components/TopBar.vue';

const poster = ref<InstanceType<typeof PosterLab>>();
const auth = useAuthStore();
const ui = useUiStore();
const store = useWorkbenchStore();

const launch = ref<InstanceType<typeof CreativeLaunch>>();
const expanded = ref(false);
const models = ref<AIModel[]>([]);
const pending = ref(false);
async function loadModels() {
  pending.value = true;
  try {
    models.value = await api.models();
  } catch (e) {
    ui.err('读取模型失败', (e as Error).message);
  } finally {
    pending.value = false;
  }
}
const allJobs = ref<Job[]>([]);
const loading = ref(true);
const succeededJobs = computed(() => allJobs.value.filter((j) => j.status === 'succeeded'));
const stats = computed(() => ({
  total: succeededJobs.value.length,
  images: succeededJobs.value.filter((j) => j.task_type === 'image').length,
  videos: succeededJobs.value.filter((j) => j.task_type === 'video').length,
  docs: succeededJobs.value.filter((j) => j.task_type === 'doc').length,
}));

onMounted(async () => {
  void loadModels();
  if (ui.sharedIdea) {
    ideas.value?.preview(ui.sharedIdea);
    ui.sharedIdea = '';
  }
  try {
    allJobs.value = await api.jobs({ limit: 60 });
  } catch {
    allJobs.value = [];
  } finally {
    loading.value = false;
  }
});

type HomeEntry = {
  mode?: 'free' | 'agent';
  sceneId?: string;
  taskFilter?: 'all' | TaskType;
  applyTemplate?: boolean;
  exampleId?: string;
  prompt?: string;
};

function goWorkbench(entry?: HomeEntry) {
  store.pendingEntry = entry ?? null;
  ui.goWorkbench();
}

function goSection(id: string) {
  document.getElementById(id)?.scrollIntoView({
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  });
}
function startCreate() {
  store.pendingEntry = null;
  ui.goWorkbench();
}

const ideas = ref<InstanceType<typeof Inspiration>>();
const entries = [
  ['image', '图片创作', Image, '#ac93ff'],
  ['video', '视频生成', Film, '#66c3ff'],
  ['doc', '文案写作', PenLine, '#69e3c2'],
  ['modelstudio', '3D 模型', Box, '#82a6ff'],
  ['board', '灵感拼贴', PanelsTopLeft, '#b5ed91'],
  ['canvas', '无限画布', Palette, '#ff9cae'],
  ['agent', '工作流', Workflow, '#ffbd79'],
  ['director', '导演台', Clapperboard, '#e69afa'],
  ['motion', '光影实验室', Blend, '#ffa478'],
  ['gaussian', '3D 世界', Orbit, '#61dbeb'],
  ['astra', 'Astra', Sparkles, '#bea6ff'],
  ['multimodal', '多模态', Scan, '#f1ae8b'],
] as const;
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
    | 'gaussian'
    | 'motion'
    | 'board',
) {
  if (type === 'motion' || type === 'board') {
    ui.view = type;
    return;
  }
  // Agent Studio 已升级为独立的可视化工作流编辑器
  if (type === 'agent') {
    ui.goAgent();
    return;
  }
  // 3D 模型工坊是独立的 Three.js 展示工具
  if (type === 'modelstudio') {
    ui.goModelStudio();
    return;
  }
  // AI 画布是独立的 Konva 无限画布
  if (type === 'canvas') {
    ui.goCanvas();
    return;
  }
  // Astra 是 GPT-6.3 Astra 多模态理解体验页
  if (type === 'astra') {
    ui.goAstra();
    return;
  }
  // 多模态实验室是图片/视频/音频理解体验中心
  if (type === 'multimodal') {
    ui.goMultimodal();
    return;
  }
  // AI Director 是专业 AI 导演工作站
  if (type === 'director') {
    ui.goDirector();
    return;
  }
  // 3D 世界工坊是 Gaussian Splatting 场景查看器
  if (type === 'gaussian') {
    ui.goGaussian();
    return;
  }
  const map: Record<string, HomeEntry> = {
    image: { sceneId: 'ecom', taskFilter: 'image', applyTemplate: true },
    video: { sceneId: 'comic', taskFilter: 'video', exampleId: 'comic-2' },
    doc: { sceneId: 'writing', taskFilter: 'doc', applyTemplate: true },
  };
  goWorkbench(map[type]);
}

function applyExample(item: ExampleItem, prompt: string) {
  goWorkbench({ sceneId: item.scenarioId, exampleId: item.id, prompt });
}
</script>
<template>
  <div class="hub">
    <TopBar />
    <PosterLab ref="poster" />
    <main id="start-create">
      <CreativeLaunch
        ref="launch"
        :models="models"
        :pending="pending"
        @retry="loadModels"
        @created="allJobs = [$event, ...allJobs.filter((j) => j.id !== $event.id)].slice(0, 60)"
        @board="ui.openBoard"
        @choose="ideas?.preview($event)"
      />
      <nav aria-label="创作工具" :class="{ expanded }">
        <button
          v-for="[id, label, icon, color] in entries"
          :key="id"
          :aria-label="label"
          :style="{ '--accent': color }"
          @click="enterStudio(id)"
        >
          <span
            ><component :is="icon" :size="23" :stroke-width="1.75" /><b
              v-if="id === 'modelstudio' || id === 'motion'"
              >NEW</b
            ></span
          >{{ label }}
        </button>
      </nav>
      <div class="quick">
        <button @click="expanded = !expanded" :aria-expanded="expanded">
          {{ expanded ? '收起工具' : '全部工具'
          }}<component :is="expanded ? ChevronUp : ChevronDown" :size="14" />
        </button>
        <button @click="poster?.show()"><Sparkles :size="14" />海报工坊</button>
        <button @click="ui.goWorkbench()">工作台</button>
      </div>
      <FeaturedStudios />
      <ModelCenter
        :models="models"
        :pending="pending"
        @retry="loadModels"
        @pick="launch?.useModel($event)"
        @look="(name, id) => launch?.useLook(name, id)"
      />
      <RecentWorks
        v-if="succeededJobs.length"
        :jobs="allJobs"
        :loading="loading"
        @continue="startCreate"
        @restore="launch?.restore($event)"
      />
      <Inspiration ref="ideas" @use="applyExample" @compose="(e, p) => launch?.useTemplate(e, p)" />
    </main>
    <div class="mobile-nav">
      <button @click="goSection('start-create')"><House />创作</button>
      <button @click="goSection('models-hub')"><SlidersHorizontal />模型</button>
      <button @click="goSection('inspiration')"><Compass />发现</button>
      <button @click="ui.view = 'gallery'"><FolderOpen />作品库</button>
    </div>

    <!-- 数据展示 -->
    <HomeStats
      v-if="!auth.visiting"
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
.mobile-nav,
.quick {
  display: none;
}
#start-create {
  scroll-margin-top: 70px;
}
.hub {
  min-height: 100dvh;
  background: #0c0c13;
  padding-bottom: 60px;
}
.hub :deep(.studio-top) {
  position: sticky;
  top: 0;
  padding: 0 4%;
  height: 70px;
}
main {
  width: 92%;
  max-width: 1560px;
  margin: auto;
  padding: 20px 0;
}
nav button {
  display: flex;
  align-items: center;
}
nav {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 8px;
  padding: 24px 0 23px;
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
  width: 49px;
  height: 49px;
  color: var(--accent);
  border: 1px solid color-mix(in srgb, var(--accent) 19%, transparent);
  border-radius: 17px;
  display: grid;
  place-items: center;
  transition: 0.2s;
}
nav button span {
  position: relative;
}
nav b {
  font-size: 9px;
  position: absolute;
  right: -12px;
  top: -6px;
  border-radius: 5px;
  padding: 1px 4px;
  background: var(--accent);
  color: #0d0a13;
  font-weight: 800;
  letter-spacing: 0.04em;
}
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
@media (min-width: 1001px) {
  nav button:nth-child(4),
  nav button:nth-child(7),
  nav button:nth-child(11) {
    position: relative;
  }
  nav button:nth-child(4):before,
  nav button:nth-child(7):before,
  nav button:nth-child(11):before {
    content: '';
    position: absolute;
    left: -4px;
    top: 13px;
    width: 1px;
    height: 36px;
    background: #ffffff16;
  }
}
@media (max-width: 700px) {
  .mobile-nav {
    position: fixed;
    bottom: 0;
    left: 0;
    right: 0;
    z-index: 10;
    display: flex;
    justify-content: space-around;
    align-items: center;
    backdrop-filter: blur(19px);
    background: #10101af5;
    border-top: 1px solid #ffffff18;
    padding: 7px 0 calc(7px + env(safe-area-inset-bottom));
  }
  .mobile-nav button {
    font-size: 11px;
    display: grid;
    gap: 4px;
    justify-items: center;
    color: #c3bfd7;
    min-width: 55px;
  }
  .mobile-nav button:hover,
  .mobile-nav button:focus-visible {
    color: #b694ff;
  }
  .mobile-nav svg {
    width: 19px;
    height: 19px;
  }
  .hub {
    padding-bottom: calc(66px + env(safe-area-inset-bottom));
  }
  nav:not(.expanded) button:nth-child(n + 5) {
    display: none;
  }
  nav {
    border: 0;
  }
  .quick {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 19px;
    border-bottom: 1px solid #ffffff12;
    padding-bottom: 15px;
  }
  .quick button {
    display: flex;
    align-items: center;
    gap: 5px;
    color: #c7b6ff;
    font-size: 12px;
  }
  .hub :deep(.studio-top) {
    height: 58px;
  }
  nav button {
    font-size: 12px;
    gap: 7px;
  }
  nav button span {
    width: 42px;
    height: 42px;
    border-radius: 13px;
  }
  main {
    padding-top: 14px;
  }
  nav {
    padding: 18px 0;
    grid-template-columns: repeat(4, 1fr);
  }
}
</style>
