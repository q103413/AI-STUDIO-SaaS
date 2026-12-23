import {visiting} from '@/api/experience'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useAuthStore } from './auth'
import { useUiStore } from './ui'

export interface Achievement {
  id: string
  icon: string
  title: string
  desc: string
  target: number
  metric: 'generations' | 'scenes' | 'favs' | 'inspires'
}

/** 成就清单：纯前端 + 本地统计，接上就有的「成长感」 */
export const ACHIEVEMENTS: Achievement[] = [
  { id: 'gen-1', icon: '🎨', title: '初试锋芒', desc: '提交第一个生成任务', target: 1, metric: 'generations' },
  { id: 'gen-10', icon: '⚡', title: '高产创作者', desc: '累计生成 10 次', target: 10, metric: 'generations' },
  { id: 'gen-25', icon: '🚀', title: '创作机器', desc: '累计生成 25 次', target: 25, metric: 'generations' },
  { id: 'scene-3', icon: '🧭', title: '场景探索者', desc: '用过 3 个不同场景', target: 3, metric: 'scenes' },
  { id: 'scene-6', icon: '🌌', title: '全场景大师', desc: '用过 6 个不同场景', target: 6, metric: 'scenes' },
  { id: 'fav-1', icon: '⭐', title: '收藏起步', desc: '收藏 1 个示例', target: 1, metric: 'favs' },
  { id: 'fav-5', icon: '💎', title: '灵感收藏家', desc: '收藏 5 个示例', target: 5, metric: 'favs' },
  { id: 'inspire-1', icon: '💡', title: '灵感捕手', desc: '用一次「灵感 / 手气不错」', target: 1, metric: 'inspires' },
]

interface MeStats {
  generations: number
  scenes: string[]
  inspires: number
}

const EMPTY: MeStats = { generations: 0, scenes: [], inspires: 0 }

function k(prefix: string, username: string) {
  return `${prefix}:${username || 'guest'}`
}

export const useMeStore = defineStore('me', () => {
  const auth = useAuthStore()
  const stats = ref<MeStats>({ ...EMPTY, scenes: [] })
  const unlocked = ref<string[]>([])

  function favCount(): number {
    try {
      const arr = JSON.parse(localStorage.getItem(((visiting.value?'guest-':'')+'ai-studio-fav-examples')) || '[]')
      return Array.isArray(arr) ? arr.length : 0
    } catch {
      return 0
    }
  }

  /** 载入当前账号的统计与已解锁成就；已达标的成就静默补解锁（不弹 toast） */
  function load() {
    const u = auth.user?.username || 'guest'
    try {
      const s = JSON.parse(localStorage.getItem(k('ai-studio-me', u)) || 'null')
      stats.value = s && typeof s === 'object' ? { ...EMPTY, ...s, scenes: Array.isArray(s.scenes) ? s.scenes : [] } : { ...EMPTY, scenes: [] }
      const a = JSON.parse(localStorage.getItem(k('ai-studio-ach', u)) || '[]')
      unlocked.value = Array.isArray(a) ? a : []
    } catch {
      stats.value = { ...EMPTY, scenes: [] }
      unlocked.value = []
    }
    check(true)
  }

  function persist() {
    const u = auth.user?.username || 'guest'
    try {
      localStorage.setItem(k('ai-studio-me', u), JSON.stringify(stats.value))
      localStorage.setItem(k('ai-studio-ach', u), JSON.stringify(unlocked.value))
    } catch {
      /* 隐私模式写入失败忽略 */
    }
  }

  function metrics() {
    return {
      generations: stats.value.generations,
      scenes: stats.value.scenes.length,
      favs: favCount(),
      inspires: stats.value.inspires,
    }
  }

  function progressOf(a: Achievement) {
    const m = metrics()
    return { current: Math.min(m[a.metric], a.target), target: a.target }
  }

  /** 检查并解锁新成就；silent 时不弹 toast（用于 load 补解锁） */
  function check(silent = false) {
    const ui = useUiStore()
    const newly: Achievement[] = []
    const m = metrics()
    for (const a of ACHIEVEMENTS) {
      if (unlocked.value.includes(a.id)) continue
      if (m[a.metric] >= a.target) {
        unlocked.value.push(a.id)
        newly.push(a)
      }
    }
    if (newly.length) {
      persist()
      if (!silent) {
        for (const a of newly) {
          ui.ok(`解锁成就「${a.title}」`, `${a.icon} ${a.desc}`)
        }
      }
    }
  }

  function recordGeneration() {
    stats.value.generations += 1
    persist()
    check()
  }

  function recordScene(id: string) {
    if (id && !stats.value.scenes.includes(id)) stats.value.scenes.push(id)
    persist()
    check()
  }

  function recordInspire() {
    stats.value.inspires += 1
    persist()
    check()
  }

  /** 收藏数实时读 localStorage，只需触发一次检查 */
  function recordFav() {
    check()
  }

  const rank = computed(() => {
    const n = unlocked.value.length
    if (n >= 7) return { label: '传奇创作者', tone: 'from-warn to-amber-500', desc: '离满成就只差一步' }
    if (n >= 4) return { label: '进阶创作者', tone: 'from-brand-soft to-aqua', desc: '已经玩出心得了' }
    if (n >= 1) return { label: '入门创作者', tone: 'from-brand-soft to-brand', desc: '开始找到手感' }
    return { label: '新晋创作者', tone: 'from-muted to-faint', desc: '完成首次生成解锁第一个成就' }
  })

  return {
    stats,
    unlocked,
    ACHIEVEMENTS,
    load,
    metrics,
    progressOf,
    check,
    recordGeneration,
    recordScene,
    recordInspire,
    recordFav,
    rank,
  }
})
