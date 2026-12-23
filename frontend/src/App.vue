<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue'
import { Sparkles } from 'lucide-vue-next'
import Workbench from '@/views/Workbench.vue'
import HomeView from '@/views/HomeView.vue'
import AuthView from '@/views/AuthView.vue'
import ToastHost from '@/components/ToastHost.vue'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { setUnauthorizedHandler } from '@/api'

// 重量级视图按需加载：Agent Studio（Vue Flow）、画廊（瀑布流）、管理后台、3D 模型工坊（Three.js）、AI 画布（Konva）、Astra 体验（marked/highlight.js）、AI 导演工作站、3D 世界工坊（Gaussian Splatting）
// 仅在首次进入对应视图时拉取 chunk，减小首屏 bundle。
import {labs} from '@/labs/suite/catalog'
const Suite = defineAsyncComponent(() => import('@/labs/suite/Suite.vue'))
const MotionView = defineAsyncComponent(() => import('@/labs/MotionView.vue'))
const BoardView = defineAsyncComponent(() => import('@/labs/BoardView.vue'))
const AdminView = defineAsyncComponent(() => import('@/views/AdminView.vue'))
const AgentStudio = defineAsyncComponent(() => import('@/views/AgentStudio.vue'))
const Gallery = defineAsyncComponent(() => import('@/views/Gallery.vue'))
const ModelStudio = defineAsyncComponent(() => import('@/views/ModelStudio.vue'))
const CanvasView = defineAsyncComponent(() => import('@/views/CanvasView.vue'))
const AstraView = defineAsyncComponent(() => import('@/views/AstraView.vue'))
const MultimodalView = defineAsyncComponent(() => import('@/views/MultimodalView.vue'))
const DirectorView = defineAsyncComponent(() => import('@/views/DirectorView.vue'))
const GaussianStudio = defineAsyncComponent(() => import('@/views/GaussianStudio.vue'))

const auth = useAuthStore()
const ui = useUiStore()
const bootError = ref('')

// 非管理员即使手动改 view 也回落到工作台
const showAdmin = computed(() => ui.view === 'admin' && auth.user?.role === 'admin')
const showHome = computed(() => ui.view === 'home')
const showAgent = computed(() => ui.view === 'agent')
const showGallery = computed(() => ui.view === 'gallery')
const showModelStudio = computed(() => ui.view === 'modelstudio')
const showCanvas = computed(() => ui.view === 'canvas')
const showAstra = computed(() => ui.view === 'astra')
const showMultimodal = computed(() => ui.view === 'multimodal')
const showDirector = computed(() => ui.view === 'director')
const showGaussian = computed(() => ui.view === 'gaussian')

onMounted(async () => {
  // 令牌失效（后端重启换了 secret / 过期）时统一回到登录页
  setUnauthorizedHandler(() => {
    auth.logout()
    ui.goWorkbench()
  })
  try {
    await auth.bootstrap()
  } catch (e) {
    bootError.value = (e as Error).message
    auth.ready = true
  }
  const [destination, recipe] = location.hash.slice(1).split('?')
  if (!auth.authed && destination !== 'login') auth.visit()
  if (destination === 'login') history.replaceState(null, '', location.pathname + location.search)
  if(['demo','motion','board','models','idea'].includes(destination)){
    if(destination==='idea')ui.sharedIdea=recipe||''
    if(destination==='motion')ui.motionRecipe=recipe||''
    history.replaceState(null, '', location.pathname + location.search)
    if(destination==='motion'||destination==='board')ui.view=destination
    if(destination==='models')ui.view='modelstudio'
  }
  openSuiteLink()
  window.addEventListener('hashchange',openSuiteLink)
  ui.loadSite()
})
onBeforeUnmount(()=>window.removeEventListener('hashchange',openSuiteLink))
function openSuiteLink(){
  const destination=location.hash.slice(1)
  const route=labs.find(x=>x.id===destination)
  if(route||destination==='tour'){
    history.replaceState(null,'',location.pathname+location.search)
    ui.openLab(route?.id??'tour')
  }
}
</script>

<template>
  <div v-if="!auth.ready" class="h-screen w-screen bg-ink-950 aurora grid place-items-center">
    <div class="flex flex-col items-center gap-3 text-center">
      <div class="w-12 h-12 rounded-2xl bg-brand-grad grid place-items-center animate-breathe shadow-glow">
        <Sparkles class="w-5 h-5 text-white" />
      </div>
      <p class="text-[12px] text-faint">正在恢复登录状态…</p>
    </div>
  </div>

  <AuthView v-else-if="!auth.authed" />
  <AdminView v-else-if="showAdmin" />
  <Suite v-else-if="ui.view==='suite'" />
  <MotionView v-else-if="ui.view==='motion'" />
  <BoardView v-else-if="ui.view==='board'" />
  <HomeView v-else-if="showHome" />
  <AgentStudio v-else-if="showAgent" />
  <Gallery v-else-if="showGallery" />
  <ModelStudio v-else-if="showModelStudio" />
  <CanvasView v-else-if="showCanvas" />
  <AstraView v-else-if="showAstra" />
  <MultimodalView v-else-if="showMultimodal" />
  <DirectorView v-else-if="showDirector" />
  <GaussianStudio v-else-if="showGaussian" />
  <Workbench v-else />

  <ToastHost />
</template>
