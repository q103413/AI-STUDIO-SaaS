<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ChevronDown,
  Coins,
  LogOut,
  Sparkles,
  Trophy,
  UserRound,
  Wand2,
} from 'lucide-vue-next'
import { api } from '@/api'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { useWorkbenchStore } from '@/stores/workbench'
import { useMeStore } from '@/stores/me'
import type { Job, TaskType } from '@/types'
import type { ExampleItem } from '@/data/scenarios'
import HomeHero from '@/components/home/HomeHero.vue'
import StudioEntries from '@/components/home/StudioEntries.vue'
import HomeStats from '@/components/home/HomeStats.vue'
import TemplateCarousel from '@/components/home/TemplateCarousel.vue'
import RecentWorks from '@/components/home/RecentWorks.vue'
import PointsPanel from '@/components/PointsPanel.vue'
import Achievements from '@/components/Achievements.vue'

const auth = useAuthStore()
const ui = useUiStore()
const store = useWorkbenchStore()
const me = useMeStore()

const allJobs = ref<Job[]>([])
const loading = ref(true)
const menuOpen = ref(false)
const menuEl = ref<HTMLElement | null>(null)
const menuPanel = ref<HTMLElement | null>(null)
const menuStyle = ref<Record<string, string>>({})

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
}

function goWorkbench(entry?: HomeEntry) {
  store.pendingEntry = entry ?? null
  ui.goWorkbench()
}

function startCreate() {
  store.pendingEntry = null
  ui.goWorkbench()
}

function scrollToTemplates() {
  document.getElementById('templates')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function enterStudio(type: 'image' | 'video' | 'doc' | 'agent' | 'modelstudio' | 'canvas' | 'astra' | 'multimodal' | 'director' | 'gaussian') {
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
    video: { sceneId: 'comic', taskFilter: 'video' },
    doc: { sceneId: 'writing', taskFilter: 'doc' },
  }
  goWorkbench(map[type])
}

function applyScene(sceneId: string) {
  goWorkbench({ sceneId, applyTemplate: true })
}

function applyExample(item: ExampleItem) {
  goWorkbench({ sceneId: item.scenarioId, exampleId: item.id })
}

function openPoints() {
  menuOpen.value = false
  ui.openPoints()
}

function openAchievements() {
  menuOpen.value = false
  ui.openAchievements()
}

async function logout() {
  menuOpen.value = false
  await auth.logout()
  ui.info('已退出登录')
}

/* ---------- 头像下拉 ---------- */
function onDocClick(e: MouseEvent) {
  if (!menuOpen.value) return
  const t = e.target as Node
  if (menuEl.value?.contains(t) || menuPanel.value?.contains(t)) return
  menuOpen.value = false
}
function toggleMenu() {
  if (menuOpen.value) {
    menuOpen.value = false
    return
  }
  const r = menuEl.value?.getBoundingClientRect()
  if (r) {
    menuStyle.value = {
      top: `${Math.round(r.bottom + 8)}px`,
      right: `${Math.round(window.innerWidth - r.right)}px`,
    }
  }
  menuOpen.value = true
}
onMounted(() => {
  document.addEventListener('mousedown', onDocClick)
  window.addEventListener('resize', () => (menuOpen.value = false))
})
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDocClick)
})
</script>

<template>
  <div class="min-h-screen w-full overflow-x-hidden bg-ink-950 aurora">
    <!-- 顶部导航 -->
    <header class="sticky top-0 z-30 h-16 flex items-center gap-3 px-4 md:px-8 bg-ink-950/85 backdrop-blur-xl border-b border-line/60">
      <div class="topbar-beam" />
      <div class="flex items-center gap-2.5 shrink-0">
        <div class="relative w-9 h-9 rounded-xl bg-brand-grad grid place-items-center shadow-[0_10px_30px_-12px_rgba(124,92,255,.9)] logo-orbit">
          <Sparkles class="w-[18px] h-[18px] text-white relative" />
        </div>
        <div class="leading-tight hidden sm:block">
          <p class="text-[15px] font-semibold tracking-tight">AI Studio <span class="text-grad font-normal">Workbench</span></p>
          <p class="text-[11px] text-faint">图像 / 视频 / 文档 · 多模型创作台</p>
        </div>
      </div>

      <div class="ml-auto flex items-center gap-2">
        <button
          class="flex items-center gap-1.5 h-9 pl-2 pr-2.5 rounded-xl border border-brand/30 bg-brand/10 text-brand-soft hover:bg-brand/15 transition-colors shrink-0 whitespace-nowrap"
          title="积分余额 · 点击充值 / 看流水"
          @click="openPoints"
        >
          <Coins class="w-3.5 h-3.5" />
          <span class="text-[12.5px] font-medium tabular-nums">{{ auth.balance.toLocaleString() }}</span>
        </button>

        <button
          class="flex items-center gap-1.5 h-9 pl-3 pr-3 rounded-xl btn-primary shrink-0 whitespace-nowrap"
          @click="startCreate"
        >
          <Wand2 class="w-4 h-4" />
          <span class="text-[12.5px]">进入工作台</span>
        </button>

        <div ref="menuEl" class="relative shrink-0">
          <button
            class="flex items-center gap-1.5 h-9 pl-1 pr-1.5 rounded-xl border bg-ink-850 transition-colors whitespace-nowrap"
            :class="menuOpen ? 'border-brand/50 shadow-[0_0_0_3px_rgba(124,92,255,.15)]' : 'border-line/80 hover:border-line2'"
            @click="toggleMenu"
          >
            <span class="w-7 h-7 rounded-lg bg-brand-grad grid place-items-center text-[12px] font-semibold text-white">
              {{ auth.initial }}
            </span>
            <span class="text-[12px] max-w-[90px] truncate hidden md:block">{{ auth.displayName }}</span>
            <ChevronDown class="w-3.5 h-3.5 text-faint transition-transform" :class="menuOpen ? 'rotate-180' : ''" />
          </button>
        </div>
      </div>
    </header>

    <!-- Hero 首屏 -->
    <HomeHero @start="startCreate" @templates="scrollToTemplates" @apply="applyScene" @enter="enterStudio" />

    <!-- 数据展示 -->
    <HomeStats
      :total="stats.total"
      :images="stats.images"
      :videos="stats.videos"
      :docs="stats.docs"
      :balance="auth.balance"
      :jobs="allJobs"
      :loading="loading"
    />

    <!-- 快捷创作入口 -->
    <StudioEntries @enter="enterStudio" />

    <!-- 精选模板 -->
    <TemplateCarousel @apply="applyExample" />

    <!-- 最近创作 -->
    <RecentWorks :jobs="allJobs" :loading="loading" @continue="startCreate" />

    <!-- 页脚 -->
    <footer class="mt-8 px-4 md:px-8 py-8 border-t border-line/60">
      <div class="flex flex-col md:flex-row items-center gap-3 justify-between max-w-[1400px] mx-auto">
        <div class="flex items-center gap-2 text-[12px] text-faint">
          <Sparkles class="w-3.5 h-3.5 text-brand-soft" />
          AI Studio Workbench · Windows 本地原生部署
        </div>
        <p class="text-[11px] text-faint">
          Go + Vue3 + MySQL / Redis / FFmpeg · 三方模型 Key 由你在 .env 自行配置
        </p>
      </div>
    </footer>

    <!-- 头像下拉 -->
    <Teleport to="body">
      <div
        v-if="menuOpen"
        ref="menuPanel"
        class="fixed z-[90] w-[240px] rounded-xl border border-line2 bg-ink-900 shadow-[0_30px_80px_-24px_rgba(0,0,0,.98)] overflow-hidden animate-pop"
        :style="menuStyle"
      >
        <div class="px-3 py-3 border-b border-line/70">
          <div class="flex items-center gap-2">
            <span class="w-8 h-8 rounded-lg bg-brand/15 border border-brand/30 grid place-items-center">
              <UserRound class="w-4 h-4 text-brand-soft" />
            </span>
            <div class="min-w-0">
              <p class="text-[12.5px] font-medium truncate">{{ auth.displayName }}</p>
              <p class="text-[11px] text-faint truncate">@{{ auth.user?.username }} · {{ auth.user?.role === 'admin' ? '管理员' : '创作者' }}</p>
            </div>
          </div>
        </div>
        <div class="p-1.5">
          <button
            class="w-full flex items-center gap-2 h-9 px-2.5 rounded-lg text-[12.5px] text-warn hover:bg-warn/10"
            @click="openAchievements"
          >
            <Trophy class="w-4 h-4" />我的创作与成就
          </button>
          <button
            class="w-full flex items-center gap-2 h-9 px-2.5 rounded-lg text-[12.5px] text-muted hover:text-txt hover:bg-ink-750"
            @click="openPoints"
          >
            <Coins class="w-4 h-4" />充值 / 积分流水
          </button>
          <button
            class="w-full flex items-center gap-2 h-9 px-2.5 rounded-lg text-[12.5px] text-bad hover:bg-bad/10"
            @click="logout"
          >
            <LogOut class="w-4 h-4" />退出登录
          </button>
        </div>
      </div>
    </Teleport>

    <PointsPanel :open="ui.pointsOpen" @close="ui.closePoints()" />
    <Achievements />
  </div>
</template>
