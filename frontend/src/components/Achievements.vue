<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { Award, Gem, Lock, Palette, Sparkles, Trophy, X } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import { useMeStore } from '@/stores/me'

const ui = useUiStore()
const auth = useAuthStore()
const me = useMeStore()

const open = computed(() => ui.achievementsOpen)

const statCards = computed(() => {
  const m = me.metrics()
  return [
    { icon: Palette, label: '累计生成', value: m.generations, tone: 'text-brand-soft' },
    { icon: Sparkles, label: '探索场景', value: m.scenes, tone: 'text-aqua' },
    { icon: Gem, label: '收藏示例', value: m.favs, tone: 'text-warn' },
    { icon: Award, label: '已解锁成就', value: me.unlocked.length, tone: 'text-ok' },
  ]
})

const total = me.ACHIEVEMENTS.length

function onKey(e: KeyboardEvent) {
  if (open.value && e.key === 'Escape') ui.closeAchievements()
}

onMounted(() => {
  me.load()
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="fixed inset-0 z-[85] flex items-center justify-center p-4 md:p-6">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in" @click="ui.closeAchievements()" />

      <div
        class="relative w-full max-w-[760px] max-h-[86vh] flex flex-col rounded-2xl border border-line2/80 bg-ink-900 shadow-[0_48px_140px_-40px_rgba(124,92,255,.35)] overflow-hidden animate-pop"
        role="dialog"
        aria-label="我的创作与成就"
      >
        <div class="h-[2px] w-full bg-brand-grad-x bg-[length:200%_100%] animate-gradient-x shrink-0" />

        <!-- 头部：头像 + 称号 -->
        <div class="relative px-5 py-4 border-b border-line/70 shrink-0 overflow-hidden">
          <div class="absolute -right-8 -top-10 w-40 h-40 rounded-full bg-brand/20 blur-3xl pointer-events-none" />
          <div class="relative flex items-center gap-3.5">
            <span class="w-12 h-12 rounded-2xl bg-brand-grad grid place-items-center text-[18px] font-semibold text-white shadow-[0_12px_30px_-12px_rgba(124,92,255,.95)] shrink-0">
              {{ auth.initial }}
            </span>
            <div class="min-w-0 flex-1">
              <div class="flex items-center gap-2 min-w-0">
                <p class="text-[16px] font-semibold truncate">{{ auth.displayName }}</p>
                <span
                  class="shrink-0 text-[10.5px] font-medium px-2 h-[20px] leading-[20px] rounded-full text-ink-950 bg-gradient-to-r"
                  :class="me.rank.tone"
                >
                  {{ me.rank.label }}
                </span>
              </div>
              <p class="text-[11px] text-faint mt-0.5">
                {{ me.rank.desc }} · 已解锁 <b class="text-brand-soft tabular-nums">{{ me.unlocked.length }}</b> / {{ total }} 个成就
              </p>
            </div>
            <button class="btn-icon shrink-0" title="关闭（Esc）" @click="ui.closeAchievements()">
              <X class="w-4 h-4" />
            </button>
          </div>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto px-5 py-4">
          <!-- 统计卡 -->
          <div class="grid grid-cols-2 md:grid-cols-4 gap-2.5">
            <div
              v-for="c in statCards"
              :key="c.label"
              class="card-surface rounded-xl px-3 py-3 flex flex-col gap-1"
            >
              <component :is="c.icon" class="w-4 h-4" :class="c.tone" />
              <span class="text-[22px] font-bold leading-none tabular-nums">{{ c.value }}</span>
              <span class="text-[11px] text-faint">{{ c.label }}</span>
            </div>
          </div>

          <!-- 成就墙 -->
          <div class="mt-5 flex items-center gap-2">
            <Trophy class="w-4 h-4 text-warn" />
            <span class="section-title">成就墙</span>
            <span class="ml-auto text-[11px] text-faint">数据保存在本机浏览器</span>
          </div>

          <div class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div
              v-for="a in me.ACHIEVEMENTS"
              :key="a.id"
              class="relative rounded-xl border px-3.5 py-3 flex items-center gap-3 overflow-hidden transition-colors"
              :class="
                me.unlocked.includes(a.id)
                  ? 'ach-unlocked border-brand/40 bg-gradient-to-br from-brand/15 via-ink-800 to-ink-850'
                  : 'border-line/70 bg-ink-800/50'
              "
            >
              <span
                class="w-10 h-10 rounded-xl border grid place-items-center text-[19px] shrink-0"
                :class="
                  me.unlocked.includes(a.id)
                    ? 'border-brand/40 bg-brand/15'
                    : 'border-line2 bg-ink-750 grayscale opacity-50'
                "
              >
                {{ a.icon }}
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-[13px] font-medium flex items-center gap-1.5" :class="me.unlocked.includes(a.id) ? 'text-txt' : 'text-muted'">
                  {{ a.title }}
                  <Lock v-if="!me.unlocked.includes(a.id)" class="w-3 h-3 text-faint" />
                  <Sparkles v-else class="w-3 h-3 text-warn" />
                </p>
                <p class="text-[11px] text-faint mt-0.5">{{ a.desc }}</p>
                <div v-if="!me.unlocked.includes(a.id)" class="mt-2 flex items-center gap-2">
                  <div class="flex-1 h-1 rounded-full bg-ink-700 overflow-hidden">
                    <div
                      class="h-full rounded-full bg-brand-soft/70"
                      :style="{ width: `${Math.min(100, (me.progressOf(a).current / a.target) * 100)}%` }"
                    />
                  </div>
                  <span class="text-[10px] text-faint tabular-nums shrink-0">
                    {{ me.progressOf(a).current }}/{{ a.target }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="px-5 py-2.5 border-t border-line/70 flex items-center justify-between text-[11px] text-faint shrink-0">
          <span>完成生成、探索场景、收藏示例都能点亮成就</span>
          <span class="flex items-center gap-1"><Sparkles class="w-3 h-3 text-brand-soft" />{{ me.rank.label }}</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>
