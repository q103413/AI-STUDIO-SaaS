<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Activity,
  Bot,
  Box,
  ChevronDown,
  Clapperboard,
  Coins,
  Command,
  Database,
  Film,
  Home,
  Images,
  Layers,
  LayoutDashboard,
  LogOut,
  Orbit,
  PenTool,
  Plus,
  RefreshCw,
  Server,
  Sparkles,
  Trophy,
  UserRound,
  Wifi,
  WifiOff,
  Workflow,
} from 'lucide-vue-next'
import { useWorkbenchStore } from '@/stores/workbench'
import { useSseStore } from '@/stores/sse'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import PointsPanel from '@/components/PointsPanel.vue'

const store = useWorkbenchStore()
const sse = useSseStore()
const ui = useUiStore()
const auth = useAuthStore()
const refreshing = ref(false)
const menuOpen = ref(false)
const menuEl = ref<HTMLElement | null>(null)
const menuPanel = ref<HTMLElement | null>(null)

const mysqlOk = computed(() => !!store.health?.mysql?.ok)
const redisOk = computed(() => !!store.health?.redis?.ok)
const ffmpegOk = computed(() => !!store.health?.ffmpeg?.ok)
const queueDepth = computed(() => store.health?.redis?.queue_depth ?? 0)
const readyProviders = computed(() => store.providerStatus.filter((p) => p.ready && p.provider !== 'mock'))
const balance = computed(() => auth.balance)
const isAdmin = computed(() => auth.user?.role === 'admin')

/* ---------- 积分数字滚动（充值 / 扣费后平滑变化） ---------- */
const shownBalance = ref(auth.balance)
let rafId = 0
let settleTimer = 0
watch(
  () => auth.balance,
  (to, from) => {
    if (rafId) cancelAnimationFrame(rafId)
    if (settleTimer) window.clearTimeout(settleTimer)
    const start = from ?? to
    const dur = 560
    const t0 = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / dur)
      const eased = 1 - Math.pow(1 - p, 3)
      shownBalance.value = Math.round(start + (to - start) * eased)
      if (p < 1) rafId = requestAnimationFrame(step)
    }
    rafId = requestAnimationFrame(step)
    // 兜底：后台标签页 rAF 被暂停时，也保证最终显示正确数值
    settleTimer = window.setTimeout(() => {
      shownBalance.value = to
    }, dur + 120)
  },
)
const balancePulse = ref(false)
watch(
  () => auth.balance,
  () => {
    balancePulse.value = false
    requestAnimationFrame(() => {
      balancePulse.value = true
      window.setTimeout(() => (balancePulse.value = false), 900)
    })
  },
)
onBeforeUnmount(() => {
  if (rafId) cancelAnimationFrame(rafId)
  if (settleTimer) window.clearTimeout(settleTimer)
})

// 顶栏带 backdrop-blur，会把溢出的绝对定位子节点裁掉；菜单改用 fixed + Teleport 到 body
const menuStyle = ref<Record<string, string>>({})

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

async function refresh() {
  refreshing.value = true
  try {
    await Promise.all([store.loadHealth(), store.loadModels(), store.loadJobs(), store.loadAssets(), auth.refreshUser()])
    ui.ok('已同步最新状态')
  } catch (e) {
    ui.err('同步失败', (e as Error).message)
  } finally {
    refreshing.value = false
  }
}

async function newProject() {
  const title = window.prompt('新项目名称', `创作 ${store.projects.length + 1}`)
  if (!title) return
  await store.createProject(title)
  ui.ok('已创建项目', title)
}

function openPoints() {
  menuOpen.value = false
  ui.openPoints()
}

function openAdmin() {
  menuOpen.value = false
  ui.goAdmin()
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
</script>

<template>
  <header class="relative z-20 flex items-center gap-3 px-4 md:px-5 h-16 border-b border-line/80 bg-ink-900/70 backdrop-blur-xl">
    <div class="topbar-beam" />
    <!-- 品牌 -->
    <button class="flex items-center gap-2.5 shrink-0 group" title="返回首页" @click="ui.goHome()">
      <div class="relative w-9 h-9 rounded-xl bg-brand-grad grid place-items-center shadow-[0_10px_30px_-12px_rgba(124,92,255,.9)] logo-orbit">
        <Sparkles class="w-[18px] h-[18px] text-white relative" />
      </div>
      <div class="leading-tight hidden md:block text-left">
        <p class="text-[15px] font-semibold tracking-tight">
          AI Studio <span class="text-grad font-normal">Workbench</span>
        </p>
        <p class="text-[11px] text-faint group-hover:text-muted transition-colors">返回首页 · 图像 / 视频 / 文档生成</p>
      </div>
    </button>

    <button class="btn-icon shrink-0 hidden md:grid" title="返回首页" @click="ui.goHome()">
      <Home class="w-4 h-4" />
    </button>

    <div class="hidden md:flex items-center gap-1 shrink-0">
      <button
        class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] transition-colors"
        :class="ui.view === 'agent' ? 'bg-brand/15 text-brand-soft border border-brand/40' : 'text-muted hover:text-txt hover:bg-ink-850 border border-transparent'"
        title="Agent Studio：可视化智能创作工作流"
        @click="ui.goAgent()"
      >
        <Workflow class="w-3.5 h-3.5" />Agent Studio
      </button>
      <button
        class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] transition-colors"
        :class="ui.view === 'gallery' ? 'bg-brand/15 text-brand-soft border border-brand/40' : 'text-muted hover:text-txt hover:bg-ink-850 border border-transparent'"
        title="作品画廊：数字资产管理中心"
        @click="ui.goGallery()"
      >
        <Images class="w-3.5 h-3.5" />画廊
      </button>
      <button
        class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] transition-colors"
        :class="ui.view === 'modelstudio' ? 'bg-brand/15 text-brand-soft border border-brand/40' : 'text-muted hover:text-txt hover:bg-ink-850 border border-transparent'"
        title="3D 模型工坊：上传与展示 GLB / GLTF / OBJ 模型"
        @click="ui.goModelStudio()"
      >
        <Box class="w-3.5 h-3.5" />3D Studio
      </button>
      <button
        class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] transition-colors"
        :class="ui.view === 'canvas' ? 'bg-brand/15 text-brand-soft border border-brand/40' : 'text-muted hover:text-txt hover:bg-ink-850 border border-transparent'"
        title="AI 画布：无限画布、图层、选区与 AI 编辑"
        @click="ui.goCanvas()"
      >
        <PenTool class="w-3.5 h-3.5" />AI Canvas
      </button>
      <button
        class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] transition-colors"
        :class="ui.view === 'astra' ? 'bg-brand/15 text-brand-soft border border-brand/40' : 'text-muted hover:text-txt hover:bg-ink-850 border border-transparent'"
        title="Astra：GPT-6.3 Astra 多模态理解体验（未接入演示）"
        @click="ui.goAstra()"
      >
        <Bot class="w-3.5 h-3.5" />Astra
      </button>
      <button
        class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] transition-colors"
        :class="ui.view === 'multimodal' ? 'bg-brand/15 text-brand-soft border border-brand/40' : 'text-muted hover:text-txt hover:bg-ink-850 border border-transparent'"
        title="多模态实验室：图片 / 视频 / 音频理解与时间轴字幕"
        @click="ui.goMultimodal()"
      >
        <Layers class="w-3.5 h-3.5" />Lab
      </button>
      <button
        class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] transition-colors"
        :class="ui.view === 'director' ? 'bg-brand/15 text-brand-soft border border-brand/40' : 'text-muted hover:text-txt hover:bg-ink-850 border border-transparent'"
        title="AI Director：专业 AI 导演工作站（分镜 / 故事板 / 时间轴 / 场景角色）"
        @click="ui.goDirector()"
      >
        <Clapperboard class="w-3.5 h-3.5" />Director
      </button>
      <button
        class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[12px] transition-colors"
        :class="ui.view === 'gaussian' ? 'bg-brand/15 text-brand-soft border border-brand/40' : 'text-muted hover:text-txt hover:bg-ink-850 border border-transparent'"
        title="3D 世界工坊：Gaussian Splatting 场景查看器"
        @click="ui.goGaussian()"
      >
        <Orbit class="w-3.5 h-3.5" />3D World
      </button>
    </div>

    <div class="h-8 w-px bg-line/80 mx-1 hidden md:block" />

    <!-- 项目切换 -->
    <div class="flex items-center gap-2 min-w-0">
      <select
        :value="store.currentProjectId"
        class="input-base h-9 px-2 sm:px-3 bg-ink-850 w-[96px] sm:w-auto sm:max-w-[220px] min-w-0 truncate"
        @change="store.switchProject(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="p in store.projects" :key="p.id" :value="p.id">{{ p.title }}</option>
      </select>
      <button class="btn-ghost h-9 px-2.5" title="新建项目" @click="newProject">
        <Plus class="w-4 h-4" />
      </button>
    </div>

    <!-- 环境状态 -->
    <div class="ml-auto flex items-center gap-2">
      <div class="hidden lg:flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-ink-850 border border-line/80 shrink-0 whitespace-nowrap">
        <Database class="w-3.5 h-3.5" :class="mysqlOk ? 'text-ok' : 'text-bad'" />
        <span class="text-[11px] text-muted">MySQL</span>
      </div>
      <div class="hidden xl:flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-ink-850 border border-line/80 shrink-0 whitespace-nowrap">
        <Server class="w-3.5 h-3.5" :class="redisOk ? 'text-ok' : 'text-bad'" />
        <span class="text-[11px] text-muted">Redis</span>
        <span v-if="queueDepth" class="text-[10px] text-aqua">+{{ queueDepth }}</span>
      </div>
      <div class="hidden 2xl:flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-ink-850 border border-line/80 shrink-0 whitespace-nowrap">
        <Film class="w-3.5 h-3.5" :class="ffmpegOk ? 'text-ok' : 'text-bad'" />
        <span class="text-[11px] text-muted">FFmpeg</span>
      </div>

      <div
        class="flex items-center gap-1.5 px-2 md:px-2.5 h-8 rounded-lg border shrink-0 whitespace-nowrap"
        :class="sse.connected ? 'bg-ok/10 border-ok/30 text-ok' : 'bg-warn/10 border-warn/30 text-warn'"
        :title="sse.connected ? '实时通道已连接' : '实时通道重连中'"
      >
        <component :is="sse.connected ? Wifi : WifiOff" class="w-3.5 h-3.5" />
        <span class="text-[11px] hidden xl:inline">{{ sse.connected ? '实时通道已连接' : '重连中…' }}</span>
      </div>

      <div
        v-if="readyProviders.length"
        class="hidden xl:flex items-center gap-1 px-2.5 h-8 rounded-lg bg-brand/10 border border-brand/30 text-brand-soft shrink-0 whitespace-nowrap"
        :title="readyProviders.map((p) => p.detail).join('\n')"
      >
        <Activity class="w-3.5 h-3.5" />
        <span class="text-[11px]">{{ readyProviders.length }} 个厂商已就绪</span>
      </div>

      <button
        class="hidden md:flex items-center gap-2 h-9 pl-2.5 pr-2 rounded-xl border border-line/80 bg-ink-850 text-muted hover:text-txt hover:border-brand/50 transition-colors shrink-0 whitespace-nowrap"
        title="命令面板：切换场景 / 模型、套用示例、刷新"
        @click="ui.togglePalette()"
      >
        <Command class="w-3.5 h-3.5" />
        <span class="text-[12px] hidden 2xl:inline">命令面板</span>
        <span class="flex items-center gap-0.5 ml-0.5">
          <span class="kbd">Ctrl</span><span class="kbd">K</span>
        </span>
      </button>

      <button class="btn-ghost h-9 px-2.5 shrink-0" title="刷新" @click="refresh">
        <RefreshCw class="w-4 h-4" :class="refreshing ? 'animate-spin' : ''" />
      </button>

      <!-- 积分 + 用户 -->
      <div class="h-8 w-px bg-line/80 mx-0.5 hidden sm:block shrink-0" />

      <button
        class="flex items-center gap-1.5 h-8 pl-2 pr-2.5 rounded-lg border border-brand/30 bg-brand/10 text-brand-soft hover:bg-brand/15 transition-colors shrink-0 whitespace-nowrap"
        :class="{ 'flash-ok': balancePulse }"
        title="积分余额 · 点击充值 / 看流水"
        @click="ui.openPoints()"
      >
        <Coins class="w-3.5 h-3.5" />
        <span class="text-[12px] font-medium tabular-nums">{{ shownBalance.toLocaleString() }}</span>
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
        <div class="mt-2.5 flex items-center justify-between rounded-lg bg-ink-850 border border-line/70 px-2.5 py-1.5">
          <span class="text-[11px] text-faint">积分余额</span>
          <span class="text-[12px] font-medium text-brand-soft tabular-nums">{{ balance.toLocaleString() }}</span>
        </div>
      </div>

      <div class="p-1.5">
        <button
          v-if="isAdmin"
          class="w-full flex items-center gap-2 h-9 px-2.5 rounded-lg text-[12.5px] text-brand-soft hover:bg-brand/10"
          @click="openAdmin"
        >
          <LayoutDashboard class="w-4 h-4" />管理后台
        </button>
        <button
          class="w-full flex items-center gap-2 h-9 px-2.5 rounded-lg text-[12.5px] text-muted hover:text-txt hover:bg-ink-750"
          @click="openPoints"
        >
          <Coins class="w-4 h-4" />充值 / 积分流水
        </button>
        <button
          class="w-full flex items-center gap-2 h-9 px-2.5 rounded-lg text-[12.5px] text-warn hover:bg-warn/10"
          @click="openAchievements"
        >
          <Trophy class="w-4 h-4" />我的创作与成就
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
</template>
