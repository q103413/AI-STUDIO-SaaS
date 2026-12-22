<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import {
  ArrowDown,
  ArrowUp,
  Coins,
  CornerDownLeft,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  RefreshCw,
  Search,
  Shuffle,
  Sparkles,
  Trophy,
  Wand2,
  X,
  Zap,
} from 'lucide-vue-next'
import { SCENARIOS, EXAMPLES } from '@/data/scenarios'
import { useWorkbenchStore } from '@/stores/workbench'
import { useUiStore } from '@/stores/ui'
import { useAuthStore } from '@/stores/auth'
import type { TaskType } from '@/types'

const ui = useUiStore()
const store = useWorkbenchStore()
const auth = useAuthStore()

const emit = defineEmits<{
  (e: 'scene', id: string): void
  (e: 'model', id: string): void
  (e: 'library', sceneId: string): void
  (e: 'random'): void
  (e: 'focus-prompt'): void
  (e: 'refresh'): void
  (e: 'new-project'): void
}>()

interface Cmd {
  id: string
  group: string
  label: string
  desc?: string
  hint?: string
  keywords?: string
  icon?: Component
  emoji?: string
  tone?: string
  run: () => void
}

const query = ref('')
const activeId = ref('')
const inputEl = ref<HTMLInputElement | null>(null)
const listEl = ref<HTMLDivElement | null>(null)

const KIND_ICON: Record<TaskType, Component> = { image: ImageIcon, video: ImageIcon, doc: FileText }
const KIND_TONE: Record<TaskType, string> = {
  image: 'text-brand-soft bg-brand/15 border-brand/30',
  video: 'text-aqua bg-aqua/15 border-aqua/30',
  doc: 'text-ok bg-ok/15 border-ok/30',
}

const commands = computed<Cmd[]>(() => {
  const list: Cmd[] = []

  for (const s of SCENARIOS) {
    list.push({
      id: `scene-${s.id}`,
      group: '场景切换',
      label: `切到「${s.name}」场景`,
      desc: s.tagline,
      emoji: s.emoji,
      keywords: `${s.id} ${s.name} 场景`,
      run: () => emit('scene', s.id),
    })
  }

  list.push(
    {
      id: 'act-library',
      group: '快捷操作',
      label: '打开示例库',
      desc: `浏览全部 ${EXAMPLES.length} 个带预览图的示例`,
      icon: LayoutGrid,
      tone: 'text-brand-soft bg-brand/15 border-brand/30',
      keywords: 'library example 模板 示例 场景库',
      run: () => emit('library', ''),
    },
    {
      id: 'act-random',
      group: '快捷操作',
      label: '手气不错：随机套用一条示例',
      desc: '不知道做什么就交给骰子，自动配好模型 / 比例 / 提示词',
      icon: Shuffle,
      tone: 'text-warn bg-warn/15 border-warn/30',
      keywords: 'random shuffle 随机 骰子',
      run: () => emit('random'),
    },
    {
      id: 'act-focus',
      group: '快捷操作',
      label: '聚焦提示词输入框',
      desc: '快捷键 /',
      icon: Wand2,
      tone: 'text-brand-soft bg-brand/15 border-brand/30',
      keywords: 'prompt focus 输入 提示词',
      run: () => emit('focus-prompt'),
    },
    {
      id: 'act-mode',
      group: '快捷操作',
      label: store.mode === 'free' ? '切换到 Agent 分镜模式' : '切换到自由创作模式',
      desc: store.mode === 'free' ? '先拆镜头，再批量出片' : '单条提示词直接出图 / 出片 / 出文档',
      icon: Layers,
      tone: 'text-aqua bg-aqua/15 border-aqua/30',
      keywords: 'mode agent 分镜 自由创作',
      run: () => {
        store.mode = store.mode === 'free' ? 'agent' : 'free'
        ui.ok(store.mode === 'agent' ? '已切到 Agent 分镜' : '已切到自由创作')
      },
    },
    {
      id: 'act-new-project',
      group: '快捷操作',
      label: '新建项目',
      desc: '为新的创作系列建一个独立空间',
      icon: FolderPlus,
      tone: 'text-ok bg-ok/15 border-ok/30',
      keywords: 'project new 项目 新建',
      run: () => emit('new-project'),
    },
    {
      id: 'act-refresh',
      group: '快捷操作',
      label: '刷新全部数据',
      desc: '健康状态 / 模型 / 任务 / 资产 / 余额',
      icon: RefreshCw,
      tone: 'text-muted bg-ink-700 border-line2',
      keywords: 'refresh reload 刷新 同步',
      run: () => emit('refresh'),
    },
    {
      id: 'act-points',
      group: '快捷操作',
      label: '充值 / 积分流水',
      desc: `当前余额 ${auth.balance.toLocaleString()} 积分`,
      icon: Coins,
      tone: 'text-warn bg-warn/15 border-warn/30',
      keywords: 'points recharge 积分 充值 流水',
      run: () => ui.openPoints(),
    },
    {
      id: 'act-achievements',
      group: '快捷操作',
      label: '我的创作与成就',
      desc: '生成 / 收藏 / 场景统计，点亮成就徽章',
      icon: Trophy,
      tone: 'text-warn bg-warn/15 border-warn/30',
      keywords: 'achievements trophy 成就 统计 徽章 我的',
      run: () => ui.openAchievements(),
    },
  )

  if (auth.user?.role === 'admin') {
    list.push({
      id: 'act-admin',
      group: '快捷操作',
      label: '进入管理后台',
      desc: '用户 / 模型定价 / 系统配置 / 积分流水',
      icon: LayoutDashboard,
      tone: 'text-brand-soft bg-brand/15 border-brand/30',
      keywords: 'admin 后台 管理',
      run: () => ui.goAdmin(),
    })
  }

  for (const m of store.models) {
    list.push({
      id: `model-${m.id}`,
      group: '切换模型',
      label: m.display_name,
      desc: m.provider_ready ? m.description : `${m.description}（未配 Key，可在 .env 填写）`,
      hint: `${m.points_cost} 积分`,
      icon: KIND_ICON[m.task_type],
      tone: KIND_TONE[m.task_type],
      keywords: `${m.id} ${m.provider} ${m.task_type} 模型`,
      run: () => emit('model', m.id),
    })
  }

  return list
})

const visible = computed(() => {
  const kw = query.value.trim().toLowerCase()
  if (!kw) return commands.value
  const terms = kw.split(/\s+/)
  return commands.value.filter((c) => {
    const hay = `${c.label} ${c.desc ?? ''} ${c.keywords ?? ''} ${c.group}`.toLowerCase()
    return terms.every((t) => hay.includes(t))
  })
})

const grouped = computed(() => {
  const map = new Map<string, Cmd[]>()
  for (const c of visible.value) {
    const arr = map.get(c.group) ?? []
    arr.push(c)
    map.set(c.group, arr)
  }
  return Array.from(map.entries()).map(([group, items]) => ({ group, items }))
})

const activeIndex = computed(() => visible.value.findIndex((c) => c.id === activeId.value))

function setActive(c: Cmd) {
  activeId.value = c.id
}

function move(step: number) {
  const list = visible.value
  if (!list.length) return
  const cur = activeIndex.value
  const next = cur < 0 ? 0 : (cur + step + list.length) % list.length
  activeId.value = list[next].id
}

function scrollActiveIntoView() {
  nextTick(() => {
    const el = listEl.value?.querySelector('[data-cmd-active="true"]') as HTMLElement | null
    el?.scrollIntoView({ block: 'nearest' })
  })
}

function run(c: Cmd) {
  ui.closePalette()
  c.run()
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    move(1)
    scrollActiveIntoView()
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    move(-1)
    scrollActiveIntoView()
  } else if (e.key === 'Enter') {
    e.preventDefault()
    const c = visible.value[activeIndex.value]
    if (c) run(c)
  } else if (e.key === 'Escape') {
    e.preventDefault()
    ui.closePalette()
  }
}

function onGlobalKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && ui.paletteOpen) ui.closePalette()
}

// 查询变化时选中第一条
watch(query, () => {
  activeId.value = visible.value[0]?.id ?? ''
})

// 打开时重置并聚焦
watch(
  () => ui.paletteOpen,
  (open) => {
    if (!open) return
    query.value = ''
    activeId.value = visible.value[0]?.id ?? ''
    nextTick(() => inputEl.value?.focus())
  },
)

onMounted(() => window.addEventListener('keydown', onGlobalKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKey))
</script>

<template>
  <Teleport to="body">
    <div v-if="ui.paletteOpen" class="fixed inset-0 z-[95] flex items-start justify-center px-4 pt-[10vh] pb-6">
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm animate-fade-in" @click="ui.closePalette()" />

      <div
        class="palette-panel relative w-full max-w-[640px] max-h-[74vh] rounded-2xl border border-line2/80 bg-ink-900 overflow-hidden flex flex-col animate-pop"
        role="dialog"
        aria-label="命令面板"
      >
        <!-- 顶部渐变光条 -->
        <div class="h-[2px] w-full bg-brand-grad-x bg-[length:200%_100%] animate-gradient-x shrink-0" />

        <!-- 搜索 -->
        <div class="flex items-center gap-2.5 px-4 h-[54px] border-b border-line/70 shrink-0">
          <Search class="w-4 h-4 text-brand-soft shrink-0" />
          <input
            ref="inputEl"
            v-model="query"
            class="palette-input flex-1 bg-transparent outline-none text-[14px] text-txt"
            placeholder="搜场景、模型、操作… 例如「漫剧」「可灵」「示例库」"
            @keydown="onKeydown"
          />
          <button class="kbd hover:text-txt" title="关闭" @click="ui.closePalette()">
            <X class="w-3 h-3" />
          </button>
        </div>

        <!-- 列表 -->
        <div ref="listEl" class="flex-1 min-h-0 overflow-y-auto p-2">
          <template v-if="visible.length">
            <template v-for="g in grouped" :key="g.group">
              <p class="px-2.5 pt-2.5 pb-1 text-[10px] font-semibold tracking-[.14em] text-faint uppercase">
                {{ g.group }}
              </p>
              <button
                v-for="c in g.items"
                :key="c.id"
                :data-cmd-active="c.id === activeId"
                class="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors"
                :class="c.id === activeId ? 'bg-brand/15 shadow-[inset_2px_0_0_0_#9b82ff]' : 'hover:bg-ink-800/80'"
                @mouseenter="setActive(c)"
                @click="run(c)"
              >
                <span
                  class="w-8 h-8 rounded-lg border grid place-items-center shrink-0 text-[15px]"
                  :class="c.tone ?? 'text-muted bg-ink-750 border-line'"
                >
                  <span v-if="c.emoji">{{ c.emoji }}</span>
                  <component :is="c.icon" v-else class="w-4 h-4" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block text-[13px] truncate" :class="c.id === activeId ? 'text-txt' : 'text-txt/90'">
                    {{ c.label }}
                  </span>
                  <span v-if="c.desc" class="block text-[11px] text-faint truncate mt-0.5">{{ c.desc }}</span>
                </span>
                <span v-if="c.hint" class="text-[10.5px] text-faint tabular-nums shrink-0">{{ c.hint }}</span>
                <CornerDownLeft
                  v-if="c.id === activeId"
                  class="w-3.5 h-3.5 text-brand-soft shrink-0"
                />
              </button>
            </template>
          </template>

          <div v-else class="py-14 flex flex-col items-center gap-2 text-center">
            <div class="w-11 h-11 rounded-2xl bg-ink-800 border border-line grid place-items-center">
              <Zap class="w-5 h-5 text-faint" />
            </div>
            <p class="text-[13px] text-muted">没有找到「{{ query }}」</p>
            <p class="text-[11px] text-faint">试试搜场景名、模型名，或者「示例库」「刷新」「积分」</p>
          </div>
        </div>

        <!-- 底部键位提示 -->
        <div
          class="flex items-center gap-3 px-4 h-10 border-t border-line/70 bg-ink-850/60 text-[11px] text-faint shrink-0"
        >
          <span class="flex items-center gap-1"><span class="kbd"><ArrowUp class="w-3 h-3" /></span><span class="kbd"><ArrowDown class="w-3 h-3" /></span> 选择</span>
          <span class="flex items-center gap-1"><span class="kbd"><CornerDownLeft class="w-3 h-3" /></span> 执行</span>
          <span class="flex items-center gap-1"><span class="kbd">Esc</span> 关闭</span>
          <span class="ml-auto flex items-center gap-1">
            <Sparkles class="w-3 h-3 text-brand-soft" />
            {{ visible.length }} 项可用
          </span>
        </div>
      </div>
    </div>
  </Teleport>
</template>