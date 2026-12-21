<script setup lang="ts">
import { computed, onMounted } from 'vue'
import {
  ArrowLeft,
  Coins,
  LayoutDashboard,
  ListOrdered,
  Settings2,
  ShieldCheck,
  Sparkles,
  Users,
  Boxes,
} from 'lucide-vue-next'
import { useAdminStore, type AdminTab } from '@/stores/admin'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import AdminOverview from '@/components/admin/AdminOverview.vue'
import AdminUsers from '@/components/admin/AdminUsers.vue'
import AdminLogs from '@/components/admin/AdminLogs.vue'
import AdminModels from '@/components/admin/AdminModels.vue'
import AdminSettings from '@/components/admin/AdminSettings.vue'

const admin = useAdminStore()
const auth = useAuthStore()
const ui = useUiStore()

const nav: { key: AdminTab; label: string; icon: unknown; hint: string }[] = [
  { key: 'overview', label: '数据概览', icon: LayoutDashboard, hint: '用户 / 任务 / 积分' },
  { key: 'users', label: '用户管理', icon: Users, hint: '资料 · 角色 · 积分' },
  { key: 'logs', label: '积分流水', icon: ListOrdered, hint: '全站账单' },
  { key: 'models', label: '模型与定价', icon: Boxes, hint: '启用 · 名称 · 单价' },
  { key: 'settings', label: '系统配置', icon: Settings2, hint: '站点 · 注册 · 套餐' },
]

const current = computed(() => nav.find((n) => n.key === admin.tab) ?? nav[0])

function go(tab: AdminTab) {
  admin.tab = tab
}

onMounted(() => {
  if (!admin.overview) admin.loadOverview().catch(() => {})
})
</script>

<template>
  <div class="h-screen w-screen flex bg-ink-950 aurora overflow-hidden">
    <!-- 侧栏 -->
    <aside class="hidden md:flex w-[236px] shrink-0 flex-col border-r border-line/80 bg-ink-900">
      <div class="h-16 flex items-center gap-2.5 px-4 border-b border-line/70">
        <div class="w-9 h-9 rounded-xl bg-brand-grad grid place-items-center shadow-glow">
          <ShieldCheck class="w-[18px] h-[18px] text-white" />
        </div>
        <div class="leading-tight min-w-0">
          <p class="text-[14px] font-semibold tracking-tight truncate">管理后台</p>
          <p class="text-[10.5px] text-faint truncate">AI Studio Console</p>
        </div>
      </div>

      <nav class="p-2.5 space-y-1">
        <button
          v-for="n in nav"
          :key="n.key"
          class="w-full flex items-center gap-2.5 px-3 h-11 rounded-xl border text-left transition-all"
          :class="
            admin.tab === n.key
              ? 'bg-brand/10 border-brand/35 text-txt shadow-[inset_0_1px_0_0_rgba(255,255,255,.05)]'
              : 'border-transparent text-muted hover:text-txt hover:bg-ink-800/70'
          "
          @click="go(n.key)"
        >
          <component :is="n.icon" class="w-4 h-4 shrink-0" :class="admin.tab === n.key ? 'text-brand-soft' : ''" />
          <span class="min-w-0">
            <span class="block text-[12.5px] font-medium leading-tight truncate">{{ n.label }}</span>
            <span class="block text-[10.5px] text-faint leading-tight truncate">{{ n.hint }}</span>
          </span>
        </button>
      </nav>

      <div class="mt-auto p-3 space-y-2.5">
        <div class="rounded-xl border border-line/80 bg-ink-850/80 p-3">
          <div class="flex items-center gap-2">
            <span class="w-7 h-7 rounded-lg bg-brand-grad grid place-items-center text-[11px] font-semibold text-white">
              {{ auth.initial }}
            </span>
            <div class="min-w-0">
              <p class="text-[12px] font-medium truncate">{{ auth.displayName }}</p>
              <p class="text-[10.5px] text-faint truncate">@{{ auth.user?.username }}</p>
            </div>
          </div>
          <div class="mt-2 flex items-center justify-between text-[11px]">
            <span class="text-faint">当前角色</span>
            <span class="text-brand-soft">管理员</span>
          </div>
        </div>
        <button class="btn-ghost w-full h-9 text-[12.5px]" @click="ui.goWorkbench()">
          <ArrowLeft class="w-3.5 h-3.5" />返回创作工作台
        </button>
      </div>
    </aside>

    <!-- 主区 -->
    <div class="flex-1 min-w-0 flex flex-col">
      <header
        class="h-16 shrink-0 flex items-center gap-3 px-4 md:px-6 border-b border-line/80 bg-ink-900"
      >
        <div class="flex items-center gap-2 min-w-0">
          <component :is="current.icon" class="w-4 h-4 text-brand-soft shrink-0" />
          <p class="text-[14px] font-semibold truncate">{{ current.label }}</p>
          <span class="chip hidden sm:inline-flex">{{ current.hint }}</span>
        </div>

        <div class="ml-auto flex items-center gap-2">
          <div class="hidden lg:flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-ink-850 border border-line/80">
            <Users class="w-3.5 h-3.5 text-aqua" />
            <span class="text-[11px] text-muted">用户 {{ admin.overview?.users_total ?? '—' }}</span>
          </div>
          <div class="hidden lg:flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-ink-850 border border-line/80">
            <Sparkles class="w-3.5 h-3.5 text-brand-soft" />
            <span class="text-[11px] text-muted">今日任务 {{ admin.overview?.jobs_today ?? '—' }}</span>
          </div>
          <div class="flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-brand/10 border border-brand/30 text-brand-soft">
            <Coins class="w-3.5 h-3.5" />
            <span class="text-[11px] tabular-nums">{{ (auth.balance ?? 0).toLocaleString() }}</span>
          </div>
          <button class="btn-ghost h-9 px-2.5 md:hidden" title="返回工作台" @click="ui.goWorkbench()">
            <ArrowLeft class="w-4 h-4" />
          </button>
        </div>
      </header>

      <!-- 窄屏顶部子导航 -->
      <div class="md:hidden flex gap-1.5 px-3 py-2 overflow-x-auto border-b border-line/70 bg-ink-900/60">
        <button
          v-for="n in nav"
          :key="n.key"
          class="px-2.5 h-8 rounded-lg text-[12px] whitespace-nowrap border"
          :class="admin.tab === n.key ? 'bg-brand/15 border-brand/40 text-txt' : 'border-line text-muted'"
          @click="go(n.key)"
        >
          {{ n.label }}
        </button>
      </div>

      <main class="flex-1 min-h-0 overflow-y-auto">
        <div class="p-4 md:p-6">
          <AdminOverview v-if="admin.tab === 'overview'" />
          <AdminUsers v-else-if="admin.tab === 'users'" />
          <AdminLogs v-else-if="admin.tab === 'logs'" />
          <AdminModels v-else-if="admin.tab === 'models'" />
          <AdminSettings v-else />
        </div>
      </main>
    </div>
  </div>
</template>
