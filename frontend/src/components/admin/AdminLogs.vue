<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ChevronLeft, ChevronRight, ListOrdered, RefreshCw, Search } from 'lucide-vue-next'
import { useAdminStore } from '@/stores/admin'
import { useUiStore } from '@/stores/ui'

const admin = useAdminStore()
const ui = useUiStore()
const kw = ref(admin.logQuery.q)

const KIND_META: Record<string, { label: string; tone: string }> = {
  signup_bonus: { label: '注册赠送', tone: 'text-brand-soft border-brand/30 bg-brand/10' },
  recharge: { label: '充值', tone: 'text-ok border-ok/30 bg-ok/10' },
  consume: { label: '消费', tone: 'text-aqua border-aqua/30 bg-aqua/10' },
  refund: { label: '退还', tone: 'text-warn border-warn/30 bg-warn/10' },
  adjust: { label: '后台调整', tone: 'text-muted border-line2 bg-ink-750' },
}

const summary = computed(() => {
  const rows = admin.logs?.logs ?? []
  return {
    inflow: rows.filter((l) => l.delta > 0).reduce((s, l) => s + l.delta, 0),
    outflow: rows.filter((l) => l.delta < 0).reduce((s, l) => s + Math.abs(l.delta), 0),
  }
})

function fmt(s: string) {
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return s
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

function search() {
  admin.logQuery.q = kw.value.trim()
  admin.logQuery.page = 1
  admin.loadLogs().catch((e) => ui.err('查询失败', (e as Error).message))
}
function filterChanged() {
  admin.logQuery.page = 1
  admin.loadLogs().catch((e) => ui.err('查询失败', (e as Error).message))
}
function goto(page: number) {
  const p = Math.min(Math.max(1, page), admin.logTotalPages)
  if (p === admin.logQuery.page) return
  admin.logQuery.page = p
  admin.loadLogs().catch(() => {})
}

onMounted(() => {
  if (!admin.logs) admin.loadLogs().catch((e) => ui.err('加载流水失败', (e as Error).message))
})
</script>

<template>
  <div class="space-y-3">
    <div class="rounded-2xl border border-line/80 bg-ink-850/80 p-3 flex flex-wrap items-center gap-2">
      <div class="relative flex-1 min-w-[150px]">
        <Search class="w-3.5 h-3.5 text-faint absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          v-model="kw"
          class="input-base h-9 pl-8 pr-3 text-[12.5px]"
          placeholder="搜索用户名 / 昵称 / 备注，回车查询"
          @keyup.enter="search"
        />
      </div>
      <select v-model="admin.logQuery.kind" class="input-base h-9 w-[118px] text-[12px]" @change="filterChanged">
        <option value="">全部类型</option>
        <option value="consume">消费</option>
        <option value="recharge">充值</option>
        <option value="refund">退还</option>
        <option value="signup_bonus">注册赠送</option>
        <option value="adjust">后台调整</option>
      </select>
      <button class="btn-ghost h-9 px-3 text-[12.5px]" :disabled="admin.logsLoading" @click="search">
        <Search class="w-3.5 h-3.5" />查询
      </button>
      <button class="btn-ghost h-9 px-2.5" :disabled="admin.logsLoading" @click="admin.loadLogs()">
        <RefreshCw class="w-4 h-4" :class="admin.logsLoading ? 'animate-spin' : ''" />
      </button>
      <div class="ml-auto flex items-center gap-2 text-[11px]">
        <span class="chip">本页流入 <span class="text-ok">+{{ summary.inflow }}</span></span>
        <span class="chip">本页流出 <span class="text-aqua">-{{ summary.outflow }}</span></span>
      </div>
    </div>

    <div class="rounded-2xl border border-line/80 bg-ink-850/80 overflow-hidden">
      <div class="hidden lg:grid grid-cols-[minmax(0,1.1fr)_92px_76px_78px_minmax(0,1.5fr)_86px] gap-2 px-4 py-2.5 border-b border-line/70 text-[11px] text-faint uppercase tracking-wide">
        <span>账号</span>
        <span>类型</span>
        <span class="text-right">变动</span>
        <span class="text-right">变动后</span>
        <span>备注</span>
        <span class="text-right">时间</span>
      </div>

      <div v-if="admin.logsLoading && !admin.logs" class="p-3 space-y-2">
        <div v-for="i in 8" :key="i" class="h-11 rounded-xl skeleton" />
      </div>

      <div class="divide-y divide-line/60">
        <div
          v-for="l in admin.logs?.logs ?? []"
          :key="l.id"
          class="grid grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_92px_76px_78px_minmax(0,1.5fr)_86px] gap-1.5 lg:gap-2 px-4 py-2.5 items-center hover:bg-ink-800/60"
        >
          <span class="min-w-0">
            <span class="block text-[12.5px] truncate">{{ l.nickname || l.username }}</span>
            <span class="block text-[10.5px] text-faint truncate">@{{ l.username }}</span>
          </span>
          <span class="w-fit text-[11px] px-2 py-0.5 rounded-full border" :class="KIND_META[l.kind]?.tone ?? 'border-line text-muted'">
            {{ KIND_META[l.kind]?.label ?? l.kind }}
          </span>
          <span class="text-[12px] tabular-nums lg:text-right" :class="l.delta > 0 ? 'text-ok' : 'text-aqua'">
            {{ l.delta > 0 ? '+' : '' }}{{ l.delta }}
          </span>
          <span class="text-[11.5px] tabular-nums lg:text-right text-faint">
            <span class="lg:hidden text-[10.5px] mr-1">变动后</span>{{ l.balance_after }}
          </span>
          <span class="text-[11.5px] text-muted truncate lg:pl-1">
            <span class="lg:hidden text-faint text-[10.5px] mr-1">备注</span>{{ l.reason || '—' }}
          </span>
          <span class="text-[11px] text-faint lg:text-right">{{ fmt(l.created_at) }}</span>
        </div>

        <p v-if="admin.logs && !admin.logs.logs.length" class="px-4 py-12 text-center text-[12.5px] text-faint flex flex-col items-center gap-2">
          <ListOrdered class="w-6 h-6 text-faint" />
          没有符合条件的流水
        </p>
      </div>

      <div v-if="admin.logs && admin.logs.total > 0" class="flex items-center gap-2 px-4 py-2.5 border-t border-line/70">
        <span class="text-[11px] text-faint">
          共 {{ admin.logs.total }} 条 · 第 {{ admin.logQuery.page }} / {{ admin.logTotalPages }} 页
        </span>
        <div class="ml-auto flex items-center gap-1">
          <button class="btn-ghost h-8 px-2" :disabled="admin.logQuery.page <= 1" @click="goto(admin.logQuery.page - 1)">
            <ChevronLeft class="w-3.5 h-3.5" />
          </button>
          <button
            v-for="p in admin.logTotalPages"
            v-show="Math.abs(p - admin.logQuery.page) <= 1 || p === 1 || p === admin.logTotalPages"
            :key="p"
            class="w-8 h-8 rounded-lg text-[12px] border"
            :class="p === admin.logQuery.page ? 'bg-brand/15 border-brand/40 text-txt' : 'border-line text-muted hover:text-txt'"
            @click="goto(p)"
          >
            {{ p }}
          </button>
          <button
            class="btn-ghost h-8 px-2"
            :disabled="admin.logQuery.page >= admin.logTotalPages"
            @click="goto(admin.logQuery.page + 1)"
          >
            <ChevronRight class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
