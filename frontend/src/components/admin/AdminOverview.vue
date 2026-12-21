<script setup lang="ts">
import { computed } from 'vue'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Flame,
  RefreshCw,
  Sparkles,
  TrendingUp,
  UserPlus,
  Users,
  FolderOpen,
} from 'lucide-vue-next'
import { useAdminStore } from '@/stores/admin'
import { useUiStore } from '@/stores/ui'

const admin = useAdminStore()
const ui = useUiStore()

const o = computed(() => admin.overview)

const successRate = computed(() => {
  const v = admin.overview
  if (!v) return 0
  const total = v.jobs_succeeded + v.jobs_failed
  return total ? Math.round((v.jobs_succeeded / total) * 1000) / 10 : 0
})

const dailyMax = computed(() => Math.max(1, ...(admin.overview?.daily ?? []).map((d) => d.jobs)))
const dailyConsumeMax = computed(() => Math.max(1, ...(admin.overview?.daily ?? []).map((d) => d.consumed)))

const cards = computed(() => {
  const v = admin.overview
  if (!v) return []
  return [
    {
      label: '用户总数',
      value: v.users_total.toLocaleString(),
      sub: `正常 ${v.users_active} · 停用 ${v.users_disabled}`,
      icon: Users,
      tone: 'text-aqua',
      ring: 'border-aqua/25 bg-aqua/10',
    },
    {
      label: '今日新增用户',
      value: v.users_new_today.toLocaleString(),
      sub: `管理员 ${v.admins} 位`,
      icon: UserPlus,
      tone: 'text-ok',
      ring: 'border-ok/25 bg-ok/10',
    },
    {
      label: '任务总数',
      value: v.jobs_total.toLocaleString(),
      sub: `今日 ${v.jobs_today} · 进行中 ${v.jobs_running}`,
      icon: Sparkles,
      tone: 'text-brand-soft',
      ring: 'border-brand/25 bg-brand/10',
    },
    {
      label: '成功率',
      value: `${successRate.value}%`,
      sub: `成功 ${v.jobs_succeeded} · 失败 ${v.jobs_failed}`,
      icon: CheckCircle2,
      tone: 'text-ok',
      ring: 'border-ok/25 bg-ok/10',
    },
    {
      label: '积分总余额',
      value: v.points_balance.toLocaleString(),
      sub: `累计充值 ${v.points_recharged.toLocaleString()}`,
      icon: Coins,
      tone: 'text-warn',
      ring: 'border-warn/25 bg-warn/10',
    },
    {
      label: '累计消耗',
      value: v.points_consumed.toLocaleString(),
      sub: `今日 ${v.points_consumed_today} · 退还 ${v.points_refunded}`,
      icon: Flame,
      tone: 'text-bad',
      ring: 'border-bad/25 bg-bad/10',
    },
    {
      label: '项目数',
      value: v.projects_total.toLocaleString(),
      sub: '全站创作项目',
      icon: FolderOpen,
      tone: 'text-aqua',
      ring: 'border-aqua/25 bg-aqua/10',
    },
    {
      label: '失败任务',
      value: v.jobs_failed.toLocaleString(),
      sub: '含上游报错 / 超时',
      icon: AlertTriangle,
      tone: 'text-bad',
      ring: 'border-bad/25 bg-bad/10',
    },
  ]
})

const maxModelCount = computed(() => Math.max(1, ...(admin.overview?.top_models ?? []).map((m) => m.count)))

async function refresh() {
  try {
    await admin.loadOverview()
    ui.ok('概览已刷新')
  } catch (e) {
    ui.err('刷新失败', (e as Error).message)
  }
}

function shortDate(d: string) {
  const parts = d.split('-')
  return parts.length === 3 ? `${Number(parts[1])}/${Number(parts[2])}` : d
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex items-center gap-2">
      <h2 class="text-[15px] font-semibold">平台数据概览</h2>
      <span class="chip">实时统计 · 每次进入刷新</span>
      <button class="ml-auto btn-ghost h-9 px-3 text-[12.5px]" :disabled="admin.overviewLoading" @click="refresh">
        <RefreshCw class="w-3.5 h-3.5" :class="admin.overviewLoading ? 'animate-spin' : ''" />
        刷新
      </button>
    </div>

    <div v-if="!o" class="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div v-for="i in 8" :key="i" class="h-[104px] rounded-2xl border border-line/70 skeleton" />
    </div>

    <template v-else>
      <!-- 指标卡 -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div
          v-for="c in cards"
          :key="c.label"
          class="group relative overflow-hidden rounded-2xl border border-line/80 bg-ink-800 p-3.5 shadow-card transition-colors hover:border-line2"
        >
          <div class="flex items-start gap-2">
            <span class="w-8 h-8 rounded-xl border grid place-items-center shrink-0" :class="c.ring">
              <component :is="c.icon" class="w-4 h-4" :class="c.tone" />
            </span>
            <div class="min-w-0">
              <p class="text-[11px] text-faint truncate">{{ c.label }}</p>
              <p class="text-[19px] font-semibold tracking-tight tabular-nums leading-tight">{{ c.value }}</p>
            </div>
          </div>
          <p class="mt-1.5 text-[10.5px] text-faint truncate">{{ c.sub }}</p>
        </div>
      </div>

      <div class="grid lg:grid-cols-[1.35fr_1fr] gap-3">
        <!-- 近 7 天 -->
        <div class="rounded-2xl border border-line/80 bg-ink-850/80 p-4">
          <div class="flex items-center gap-2">
            <TrendingUp class="w-4 h-4 text-brand-soft" />
            <p class="text-[13px] font-medium">近 7 天任务量</p>
            <span class="ml-auto text-[11px] text-faint">柱高 = 任务数 · 数字 = 消耗积分</span>
          </div>
          <div class="mt-4 grid grid-cols-7 gap-1.5">
            <div v-for="d in o.daily" :key="d.date" class="flex flex-col items-center gap-1">
              <span class="text-[10px] text-faint tabular-nums">{{ d.consumed }}</span>
              <div class="w-full h-[110px] flex items-end">
                <div
                  class="w-full rounded-t-md bg-brand-grad"
                  :style="{ height: `${Math.max(5, (d.jobs / dailyMax) * 100)}%`, opacity: d.jobs ? 1 : 0.22 }"
                  :title="`${d.date} · 任务 ${d.jobs} · 消耗 ${d.consumed}`"
                />
              </div>
              <span class="text-[10px] tabular-nums" :class="d.jobs ? 'text-muted' : 'text-faint'">{{ shortDate(d.date) }}</span>
              <span class="text-[10.5px] font-medium tabular-nums" :class="d.jobs ? 'text-aqua' : 'text-faint'">{{ d.jobs }}</span>
            </div>
          </div>
          <p class="mt-2 text-[10.5px] text-faint">单日最高任务数 {{ dailyMax }}，单日最高消耗 {{ dailyConsumeMax }} 积分</p>
        </div>

        <!-- 模型用量 -->
        <div class="rounded-2xl border border-line/80 bg-ink-850/80 p-4">
          <div class="flex items-center gap-2">
            <Activity class="w-4 h-4 text-aqua" />
            <p class="text-[13px] font-medium">模型用量 Top 5</p>
          </div>
          <div v-if="o.top_models.length" class="mt-3 space-y-2.5">
            <div v-for="(m, i) in o.top_models" :key="m.model_id" class="space-y-1">
              <div class="flex items-center gap-2 text-[11.5px]">
                <span class="w-4 text-faint tabular-nums">{{ i + 1 }}</span>
                <span class="truncate">{{ m.model_name }}</span>
                <span class="ml-auto text-faint tabular-nums">{{ m.count }} 次</span>
              </div>
              <div class="h-1.5 rounded-full bg-ink-700 overflow-hidden">
                <div
                  class="h-full rounded-full bg-brand-grad"
                  :style="{ width: `${Math.max(4, (m.count / maxModelCount) * 100)}%` }"
                />
              </div>
            </div>
          </div>
          <p v-else class="mt-6 text-[12px] text-faint text-center">还没有任务记录</p>
        </div>
      </div>

      <!-- 最近注册 -->
      <div class="rounded-2xl border border-line/80 bg-ink-850/80 overflow-hidden">
        <div class="flex items-center gap-2 px-4 py-3 border-b border-line/70">
          <UserPlus class="w-4 h-4 text-ok" />
          <p class="text-[13px] font-medium">最近注册用户</p>
          <button class="ml-auto text-[11.5px] text-brand-soft hover:underline" @click="admin.tab = 'users'">去用户管理 →</button>
        </div>
        <div class="divide-y divide-line/60">
          <div v-for="u in o.recent_users" :key="u.id" class="flex items-center gap-3 px-4 py-2.5 text-[12px]">
            <span class="w-7 h-7 rounded-lg bg-brand/15 border border-brand/30 grid place-items-center text-[11px] font-semibold text-brand-soft">
              {{ (u.nickname || u.username).slice(0, 1).toUpperCase() }}
            </span>
            <span class="min-w-0">
              <span class="block truncate">{{ u.nickname || u.username }}</span>
              <span class="block text-[10.5px] text-faint truncate">@{{ u.username }}</span>
            </span>
            <span class="hidden sm:inline-flex chip">{{ u.role === 'admin' ? '管理员' : '创作者' }}</span>
            <span class="ml-auto text-faint tabular-nums">{{ u.points.toLocaleString() }} 积分</span>
            <span class="hidden md:inline text-[10.5px] text-faint w-[86px] text-right">{{ u.created_at.slice(5, 16).replace('T', ' ') }}</span>
          </div>
          <p v-if="!o.recent_users.length" class="px-4 py-6 text-center text-[12px] text-faint">暂无用户</p>
        </div>
      </div>
    </template>
  </div>
</template>
