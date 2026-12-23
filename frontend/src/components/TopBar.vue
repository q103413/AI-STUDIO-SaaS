<script setup lang="ts">

import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ChevronDown, Coins, Command, LayoutDashboard, LogOut, Plus, RefreshCw, Trophy, UserRound, Wifi, WifiOff, Sparkles, LogIn,
} from 'lucide-vue-next'
import { visitor } from '@/api/experience'
import { useWorkbenchStore } from '@/stores/workbench'
import { useSseStore } from '@/stores/sse'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { Presentation } from 'lucide-vue-next'
import { tour } from '@/labs/suite/catalog'
import StudioSwitch from './StudioSwitch.vue'
import PosterLab from './home/PosterLab.vue'
import Achievements from './Achievements.vue'
import PointsPanel from '@/components/PointsPanel.vue'

const store = useWorkbenchStore()
const sse = useSseStore()
const ui = useUiStore()
const auth = useAuthStore()
const refreshing = ref(false)
const menuOpen = ref(false)
const menuEl = ref<HTMLElement | null>(null)
const menuPanel = ref<HTMLElement | null>(null)

const poster=ref<InstanceType<typeof PosterLab>>()
const projectDialog=ref<HTMLDialogElement>()
const newTitle=ref('')
const projectBusy=ref(false)
const isProject=computed(()=>ui.view==='workbench'||ui.view==='agent')
function closeMenu(){menuOpen.value=false}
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
  window.addEventListener('resize', closeMenu)
})
onBeforeUnmount(() => {
  window.removeEventListener('resize',closeMenu)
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
  if(!newTitle.value.trim()||projectBusy.value)return
  projectBusy.value=true
  try{await store.createProject(newTitle.value.trim())
    ui.ok('已创建项目',newTitle.value.trim())
    projectDialog.value?.close()
    newTitle.value=''
  }catch(e){ui.err('创建失败',(e as Error).message)}
  finally{projectBusy.value=false}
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

function jump(id:string){
  document.getElementById(id)?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
}
async function logout() {
  if(auth.visiting && visitor.jobs().length && !window.confirm('体验作品只保留到刷新或退出。已下载需要保留的作品，确认返回登录页？'))return
  menuOpen.value = false
  history.replaceState(null, '', location.pathname + location.search + '#login')
  await auth.logout()
  location.reload()
}
</script>

<template>
  <header class="studio-top relative z-20 shrink-0 border-b border-line/80 bg-ink-900/70">
    <StudioSwitch>
    <template #context>
    <button v-if="ui.view==='home'" class="poster-nav max-lg:!hidden" @click="jump('models-hub')">模型中心</button>
    <button v-if="ui.view==='home'" class="poster-nav max-lg:!hidden" @click="jump('inspiration')">灵感发现</button>
    <button v-if="ui.view==='home'" class="poster-nav poster-tool" title="海报工坊" aria-label="海报工坊" @click="poster?.show()"><Sparkles :size="16"/><span>海报工坊</span></button>
    <div v-if="isProject" class="project-nav flex items-center gap-1 min-w-0">
      <select aria-label="当前项目" :value="store.currentProjectId"
        class="input-base h-9 px-2 sm:px-3 bg-ink-850 w-[96px] sm:w-auto sm:max-w-[142px] min-w-0 truncate"
        @change="store.switchProject(($event.target as HTMLSelectElement).value)"
      >
        <option v-for="p in store.projects" :key="p.id" :value="p.id">{{ p.title }}</option>
      </select>
      <button class="btn-ghost h-9 px-2.5" title="新建项目" @click="projectDialog?.showModal()">
        <Plus class="w-4 h-4" />
      </button>
    </div>

    </template>
    <button v-if="ui.view==='home'" class="tour-launch" aria-label="演示模式" title="全屏演示" @click="tour();ui.openLab('tour')"><Presentation :size="17"/><span>演示模式</span></button>
    <!-- 环境状态 -->
    <div class="identity flex items-center gap-2">
      <div
        v-if="isProject && !auth.visiting" class="hidden 2xl:flex items-center gap-1.5 px-2 md:px-2.5 h-8 rounded-lg border shrink-0 whitespace-nowrap"
        :class="sse.connected ? 'bg-ok/10 border-ok/30 text-ok' : 'bg-warn/10 border-warn/30 text-warn'"
        :title="sse.connected ? '实时通道已连接' : '实时通道重连中'"
      >
        <component :is="sse.connected ? Wifi : WifiOff" class="w-3.5 h-3.5" />
        <span class="text-[11px] hidden xl:inline">{{ sse.connected ? '实时通道已连接' : '重连中…' }}</span>
      </div>


      <button v-if="ui.view==='workbench'"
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

      <button v-if="isProject" class="btn-ghost max-xl:hidden h-9 px-2.5 shrink-0" title="刷新" @click="refresh">
        <RefreshCw class="w-4 h-4" :class="refreshing ? 'animate-spin' : ''" />
      </button>

      <template v-if="auth.visiting">
      <span class="guest-tag" title="工作台作品刷新后清空。光影与拼贴可主动保存到本机。">演示空间</span>
      <button class="btn-ghost px-2.5 h-9 text-xs shrink-0" @click="logout" title="退出体验，返回登录页" aria-label="返回登录页"><LogIn :size="15"/><span class="login-label">登录</span></button>
      </template>
      <template v-else>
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
      </template>
    </div>
    </StudioSwitch>
  </header>
  <PosterLab v-if="ui.view==='home'" ref="poster"/>
  <Achievements/>
  <dialog ref="projectDialog" class="project-dialog" @click.self="projectDialog?.close()">
    <form @submit.prevent="newProject" class="p-6">
    <h2 class="text-xl font-semibold">新建项目</h2>
    <input class="input-base px-3 py-3 mt-5" v-model="newTitle" autofocus maxlength="60" placeholder="项目名称" />
    <div class="flex gap-2 justify-end mt-5">
      <button type="button" class="btn-ghost" @click="projectDialog?.close()">取消</button>
      <button class="btn-primary" :disabled="!newTitle.trim()||projectBusy">创建项目</button>
    </div>
    </form>
  </dialog>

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

<style scoped>
.studio-top{padding:0 20px;background:#0e0e16;backdrop-filter:none;z-index:25;border-color:#ffffff10}
.poster-nav{padding:8px 6px}.poster-nav:hover{color:white}.guest-tag,.poster-nav{display:flex;align-items:center;gap:7px;white-space:nowrap;font-size:13px;color:#cdc8e9}
.guest-tag{font-size:12px;color:#c8bbff;border-radius:30px;border:1px solid #af91ff33;background:#b596ff0d;padding:6px 11px}
.guest-tag:before{content:'';width:6px;height:6px;background:#ac94ff;border-radius:100%}
.project-dialog{width:min(92vw,380px);margin:auto;border-radius:20px;background:#151520;color:white;border:1px solid #ffffff22}
.project-dialog::backdrop{background:#090911b8;backdrop-filter:blur(6px)}
@media(max-width:1000px){
 .studio-top{padding:0 12px}.identity{gap:4px}
 .identity .btn-ghost{padding:0 6px}
}
@media(max-width:700px){
 .studio-top{padding:0 9px}
 .identity button{padding:0 5px;gap:3px}
 .identity .guest-tag{display:none}
 .project-nav{order:5;flex-basis:100%}
 .project-nav select{flex:1;max-width:none!important;width:100%;height:30px}
 .project-nav button{height:30px}
}
@media(max-width:700px){
  .poster-tool{font-size:12px;padding:7px 3px;gap:4px}
  .identity button .hidden{display:none}
}
@media(max-width:460px){
  .poster-tool span{display:none}
  .poster-tool{padding:6px}
  .identity button:has(.tabular-nums) svg{display:none}
}
@media(max-width:370px){
  .poster-tool{padding:3px}
  .identity .login-label{display:none}
  .identity{gap:1px}
  .identity button{padding:0 3px}
  .identity button:has(.tabular-nums){padding:0 2px;font-size:10px}
  .identity button:has(.tabular-nums) span{max-width:3.6em;overflow:hidden;text-overflow:ellipsis}
  .identity button:has(.rounded-lg) svg{display:none}
}

</style>

<style scoped>
.tour-launch{display:flex;gap:6px;align-items:center;justify-content:center;white-space:nowrap;background:linear-gradient(120deg,#6c8cff,#8b5cf6);color:white;border-radius:11px;padding:9px 12px;font-size:13px;font-weight:650}
@media(max-width:1200px){.tour-launch span{display:none}.tour-launch{padding:8px}}
</style>
