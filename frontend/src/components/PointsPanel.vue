<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  Coins,
  CreditCard,
  Gift,
  History,
  Loader2,
  Sparkles,
  Undo2,
  X,
} from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import type { PointLogKind, PointPackage } from '@/types'

const auth = useAuthStore()
const ui = useUiStore()

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const tab = ref<'recharge' | 'logs'>('recharge')
const busyId = ref('')
const loadingLogs = ref(false)

const KIND_META: Record<PointLogKind, { label: string; tone: string; icon: unknown }> = {
  signup_bonus: { label: '注册赠送', tone: 'text-brand-soft', icon: Gift },
  recharge: { label: '充值', tone: 'text-ok', icon: CreditCard },
  consume: { label: '消费', tone: 'text-aqua', icon: Sparkles },
  refund: { label: '退还', tone: 'text-warn', icon: Undo2 },
  adjust: { label: '后台调整', tone: 'text-muted', icon: History },
}

const logs = computed(() => auth.logs)
const totalIn = computed(() => logs.value.filter((l) => l.delta > 0).reduce((s, l) => s + l.delta, 0))
const totalOut = computed(() => logs.value.filter((l) => l.delta < 0).reduce((s, l) => s + Math.abs(l.delta), 0))

function fmtTime(s: string) {
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return s
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function ensureData() {
  try {
    if (!auth.packages.length) await auth.loadPackages()
  } catch (e) {
    ui.err('套餐加载失败', (e as Error).message)
  }
}

async function loadLogs() {
  loadingLogs.value = true
  try {
    await auth.loadLogs()
  } catch (e) {
    ui.err('流水加载失败', (e as Error).message)
  } finally {
    loadingLogs.value = false
  }
}

watch(
  () => props.open,
  (v) => {
    if (!v) return
    void ensureData()
    void loadLogs()
  },
  { immediate: true },
)

async function buy(pkg: PointPackage) {
  busyId.value = pkg.id
  try {
    const res = await auth.recharge(pkg.id)
    ui.ok('充值成功', `+${res.added} 积分，当前余额 ${res.balance}`)
  } catch (e) {
    ui.err('充值失败', (e as Error).message)
  } finally {
    busyId.value = ''
  }
}
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in" @click="emit('close')" />

      <div
        class="relative w-full max-w-[560px] max-h-[86vh] flex flex-col rounded-2xl border border-line2/80
          bg-ink-900 shadow-[0_50px_140px_-40px_rgba(0,0,0,.95)] overflow-hidden animate-pop"
      >
        <!-- 头部余额卡 -->
        <div class="relative px-5 pt-4 pb-5 border-b border-line/80 overflow-hidden shrink-0">
          <div class="absolute -top-24 -right-10 w-56 h-56 rounded-full bg-brand/20 blur-3xl pointer-events-none" />
          <div class="flex items-start gap-3 relative">
            <div class="w-10 h-10 rounded-xl bg-brand-grad grid place-items-center shadow-[0_12px_30px_-12px_rgba(124,92,255,.9)]">
              <Coins class="w-[18px] h-[18px] text-white" />
            </div>
            <div class="min-w-0">
              <p class="text-[11px] text-faint">当前积分余额</p>
              <p class="text-[28px] leading-none font-semibold tracking-tight mt-1">
                {{ auth.balance.toLocaleString() }}
                <span class="text-[12px] text-faint font-normal ml-1">积分</span>
              </p>
            </div>
            <button class="btn-icon ml-auto" @click="emit('close')"><X class="w-4 h-4" /></button>
          </div>

          <div class="flex items-center gap-3 mt-3 text-[11px]">
            <span class="chip"><ArrowUpRight class="w-3 h-3 text-ok" />累计获得 {{ totalIn }}</span>
            <span class="chip"><ArrowDownRight class="w-3 h-3 text-bad" />累计消耗 {{ totalOut }}</span>
            <span class="text-faint ml-auto">100 积分 ≈ ¥1</span>
          </div>
        </div>

        <!-- 标签 -->
        <div class="px-5 pt-3 shrink-0">
          <div class="flex rounded-xl bg-ink-850 p-1 border border-line/70">
            <button
              class="flex-1 h-8 rounded-lg text-[12px] flex items-center justify-center gap-1.5 transition-all"
              :class="tab === 'recharge' ? 'bg-brand/20 text-brand-soft shadow-[0_0_0_1px_rgba(124,92,255,.3)]' : 'text-muted hover:text-txt'"
              @click="tab = 'recharge'"
            >
              <CreditCard class="w-3.5 h-3.5" />充值套餐
            </button>
            <button
              class="flex-1 h-8 rounded-lg text-[12px] flex items-center justify-center gap-1.5 transition-all"
              :class="tab === 'logs' ? 'bg-brand/20 text-brand-soft shadow-[0_0_0_1px_rgba(124,92,255,.3)]' : 'text-muted hover:text-txt'"
              @click="tab = 'logs'"
            >
              <History class="w-3.5 h-3.5" />积分流水
            </button>
          </div>
        </div>

        <!-- 内容 -->
        <div class="flex-1 min-h-0 overflow-y-auto p-5 pt-3">
          <template v-if="tab === 'recharge'">
            <div class="flex flex-col gap-2.5">
              <div
                v-for="p in auth.packages"
                :key="p.id"
                class="group relative rounded-xl border px-4 py-3 flex items-center gap-3 transition-all"
                :class="p.tag === '最受欢迎'
                  ? 'border-brand/50 bg-brand/[.09] shadow-[0_0_0_1px_rgba(124,92,255,.18)]'
                  : 'border-line/80 bg-ink-850/60 hover:border-line2'"
              >
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <p class="text-[13px] font-medium">{{ p.name }}</p>
                    <span
                      v-if="p.tag"
                      class="text-[10px] px-1.5 py-0.5 rounded-full"
                      :class="p.tag === '最受欢迎' ? 'bg-brand/25 text-brand-soft' : 'bg-ink-700 text-faint'"
                    >{{ p.tag }}</span>
                  </div>
                  <p class="text-[11px] text-faint mt-1">{{ p.desc }}</p>
                </div>
                <div class="ml-auto text-right shrink-0">
                  <p class="text-[13px] font-semibold text-txt">¥{{ p.price }}</p>
                  <p class="text-[11px] text-brand-soft">+{{ p.points.toLocaleString() }}</p>
                </div>
                <button
                  class="btn-primary h-8 px-3 text-[12px] shrink-0"
                  :disabled="busyId === p.id"
                  @click="buy(p)"
                >
                  <Loader2 v-if="busyId === p.id" class="w-3.5 h-3.5 animate-spin" />
                  <Check v-else class="w-3.5 h-3.5" />
                  {{ busyId === p.id ? '处理中' : '购买' }}
                </button>
              </div>
            </div>

            <p class="text-[11px] text-faint leading-relaxed mt-4">
              本地演示环境为模拟支付：点击即到账，不产生真实扣款。接入支付宝 / 微信支付时把
              <span class="font-mono text-muted">/api/points/recharge</span> 换成下单 + 回调即可。
            </p>
          </template>

          <template v-else>
            <div v-if="loadingLogs && !logs.length" class="flex flex-col gap-2">
              <div v-for="i in 5" :key="i" class="h-12 rounded-xl skeleton" />
            </div>
            <div v-else-if="logs.length" class="flex flex-col gap-1.5">
              <div
                v-for="l in logs"
                :key="l.id"
                class="rounded-xl border border-line/60 bg-ink-850/40 px-3 py-2 flex items-center gap-2.5"
              >
                <div
                  class="w-7 h-7 rounded-lg grid place-items-center shrink-0 border"
                  :class="l.delta > 0 ? 'border-ok/25 bg-ok/10' : 'border-aqua/25 bg-aqua/10'"
                >
                  <component
                    :is="KIND_META[l.kind]?.icon ?? Sparkles"
                    class="w-3.5 h-3.5"
                    :class="KIND_META[l.kind]?.tone ?? 'text-muted'"
                  />
                </div>
                <div class="min-w-0">
                  <p class="text-[12px] truncate">
                    {{ l.reason || KIND_META[l.kind]?.label || '积分变动' }}
                  </p>
                  <p class="text-[10.5px] text-faint">{{ fmtTime(l.created_at) }} · 余额 {{ l.balance_after }}</p>
                </div>
                <p class="ml-auto text-[13px] font-medium shrink-0" :class="l.delta > 0 ? 'text-ok' : 'text-aqua'">
                  {{ l.delta > 0 ? '+' : '' }}{{ l.delta }}
                </p>
              </div>
            </div>
            <p v-else class="text-[12px] text-faint text-center py-10">还没有积分记录</p>
          </template>
        </div>
      </div>
    </div>
  </Teleport>
</template>
