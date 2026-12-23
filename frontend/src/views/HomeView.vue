<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { Compass, SlidersHorizontal, FolderOpen, House } from 'lucide-vue-next';
import { api } from '@/api';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import { useWorkbenchStore } from '@/stores/workbench';
import type { Job, AIModel } from '@/types';
import type { ExampleItem } from '@/data/scenarios';
import CreativeLaunch from '@/components/home/CreativeLaunch.vue';
import ModelCenter from '@/components/home/ModelCenter.vue';
import LaunchRow from '@/labs/suite/LaunchRow.vue';
import FeaturedStudios from '@/components/home/FeaturedStudios.vue';
import Inspiration from '@/components/home/Inspiration.vue';
import HomeStats from '@/components/home/HomeStats.vue';

import RecentWorks from '@/components/home/RecentWorks.vue';
import TopBar from '@/components/TopBar.vue';

const auth = useAuthStore();
const ui = useUiStore();
const store = useWorkbenchStore();

const launch = ref<InstanceType<typeof CreativeLaunch>>();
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
function applyExample(item: ExampleItem, prompt: string) {
  store.pendingEntry = { sceneId: item.scenarioId, exampleId: item.id, prompt };
  ui.goWorkbench();
}
</script>
<template>
  <div class="hub">
    <TopBar />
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
      <LaunchRow />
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
.mobile-nav {
  display: none;
}
.hub {
  min-height: 100dvh;
  background: #0c0c13;
  padding-bottom: 60px;
}
.hub :deep(.studio-top) {
  position: sticky;
  top: 0;
  padding: 0 max(4%, calc((100% - 1560px) / 2));
}
main {
  width: 92%;
  max-width: 1560px;
  margin: auto;
  padding: 20px 0;
}
.hub :deep(#models-hub),
.hub :deep(#inspiration),
.hub :deep(.reel),
#start-create {
  scroll-margin-top: 178px;
}
@media (max-width: 1000px) {
  .hub :deep(.studio-top) {
    position: relative;
  }
  .hub :deep(#models-hub),
  .hub :deep(#inspiration),
  .hub :deep(.reel) {
    scroll-margin-top: 12px;
  }
  #start-create {
    scroll-margin-top: 0;
  }
  main {
    padding-top: 14px;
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

  main {
    padding-top: 12px;
  }
}
</style>
