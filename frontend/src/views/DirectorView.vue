<script setup lang="ts">
import { computed, ref } from 'vue'
import { Clapperboard, Loader2, Sparkles, Trash2, Wand2, WifiOff } from 'lucide-vue-next'
import TopBar from '@/components/TopBar.vue'
import DirectorNotes from '@/components/director/DirectorNotes.vue'
import StoryboardGrid from '@/components/director/StoryboardGrid.vue'
import ShotListPanel from '@/components/director/ShotListPanel.vue'
import TimelinePanel from '@/components/director/TimelinePanel.vue'
import ReferencePanel from '@/components/director/ReferencePanel.vue'
import { useDirectorStore } from '@/stores/director'

const d = useDirectorStore()

const EXAMPLES = [
  '制作一个30秒的高端汽车宣传片',
  '深夜的重庆天台，一个穿风衣的女生望着对岸灯火，镜头从背影推到手部特写，最后定格在城市天际线',
  '一款球鞋的潮流广告，强调速度感与街头感',
]

const hasResult = computed(() => d.shots.length > 0 || d.source !== 'none')

async function onRun() {
  if (!d.brief.trim()) return
  await d.runPlan()
}
</script>

<template>
  <div class="h-screen w-full flex flex-col overflow-hidden bg-ink-950">
    <TopBar />

    <!-- 顶部：标题 + 创意输入 -->
    <div class="shrink-0 border-b border-line/70 bg-ink-900/40 px-4 py-3 space-y-2.5">
      <div class="flex items-center gap-2">
        <Clapperboard class="w-4 h-4 text-aqua" />
        <span class="text-[14px] font-semibold tracking-tight">AI Director · 导演工作站</span>
        <span class="text-[11px] text-faint hidden md:inline">一段创意 → 专业分镜 + 故事板 + 时间轴 + 场景与角色</span>

        <template v-if="d.source === 'ai'">
          <span class="ml-auto inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded border border-ok/30 bg-ok/10 text-ok">
            <Sparkles class="w-3 h-3" />真实 AI 分镜
          </span>
          <span class="text-[10px] px-2 py-0.5 rounded border border-warn/30 bg-warn/10 text-warn">导演编排为演示</span>
        </template>
        <span
          v-else-if="d.source === 'demo'"
          class="ml-auto inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded border border-warn/30 bg-warn/10 text-warn"
        >
          <WifiOff class="w-3 h-3" />演示项目
        </span>
        <span v-else class="ml-auto text-[10px] text-faint">未开始</span>

        <button v-if="hasResult" class="ml-2 btn-ghost h-7 px-2 text-[11px]" title="清空当前导演项目" @click="d.clearAll()">
          <Trash2 class="w-3 h-3" />清空
        </button>
      </div>

      <!-- 创意输入区 -->
      <div class="flex gap-2.5 items-start">
        <textarea
          v-model="d.brief"
          rows="2"
          placeholder="描述你的创意，例如：制作一个30秒的高端汽车宣传片…"
          class="flex-1 px-3.5 py-2.5 bg-ink-850/90 border border-line rounded-xl text-[13px] leading-relaxed text-txt placeholder:text-faint/80 resize-none focus:outline-none focus:border-brand/60"
        />
        <div class="flex flex-col gap-1.5 w-[230px] shrink-0">
          <button class="btn-primary h-9 px-3" :disabled="d.loading" @click="onRun">
            <Loader2 v-if="d.loading" class="w-4 h-4 animate-spin" />
            <Wand2 v-else class="w-4 h-4" />
            AI 导演拆解
          </button>
          <div class="grid grid-cols-3 gap-1.5">
            <select v-model.number="d.shotCount" class="input-base h-8 px-1.5 text-[11px]">
              <option :value="2">2 镜</option>
              <option :value="3">3 镜</option>
              <option :value="4">4 镜</option>
              <option :value="6">6 镜</option>
            </select>
            <select v-model="d.ratio" class="input-base h-8 px-1.5 text-[11px]">
              <option value="16:9">16:9</option>
              <option value="9:16">9:16</option>
              <option value="1:1">1:1</option>
              <option value="21:9">21:9</option>
            </select>
            <select v-model="d.style" class="input-base h-8 px-1.5 text-[11px]">
              <option value="电影级光影">电影级光影</option>
              <option value="赛博朋克">赛博朋克</option>
              <option value="清新自然">清新自然</option>
              <option value="复古胶片">复古胶片</option>
            </select>
          </div>
        </div>
      </div>

      <div class="flex items-center gap-1.5 flex-wrap">
        <span class="text-[10px] text-faint">试试：</span>
        <button
          v-for="e in EXAMPLES"
          :key="e"
          class="text-[10.5px] text-muted hover:text-aqua hover:bg-ink-850 border border-line/60 hover:border-aqua/40 rounded-full px-2.5 py-0.5 transition-colors max-w-[280px] truncate"
          @click="d.brief = e"
        >
          {{ e }}
        </button>
      </div>
    </div>

    <!-- 工作区 -->
    <div class="flex-1 min-h-0 overflow-y-auto">
      <!-- 空态 -->
      <div v-if="!hasResult" class="h-full grid place-items-center">
        <div class="text-center max-w-md px-6">
          <div class="w-16 h-16 mx-auto rounded-2xl bg-ink-900 border border-line/70 grid place-items-center mb-4">
            <Clapperboard class="w-7 h-7 text-aqua" />
          </div>
          <p class="text-[15px] font-semibold text-txt">输入创意，开始导演</p>
          <p class="text-[12px] text-faint mt-1.5 leading-relaxed">
            后端 /api/agent/plan 生成真实分镜，前端组织成故事板、镜头清单、时间轴、场景与角色参考。镜头运动 / 旁白 / 场景 / 角色等导演级内容为可编辑演示编排。
          </p>
          <div class="mt-4 flex items-center justify-center gap-2">
            <button class="btn-primary h-9 px-4 text-[12px]" @click="d.brief = EXAMPLES[0]; onRun()">体验汽车宣传片示例</button>
            <button class="btn-ghost h-9 px-4 text-[12px]" @click="d.loadDemo()">加载演示项目</button>
          </div>
          <div class="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-warn">
            <WifiOff class="w-3 h-3" />导演级增强内容未接入 · 演示编排
          </div>
        </div>
      </div>

      <!-- 工作区内容 -->
      <template v-else>
        <div class="p-4 space-y-3">
          <!-- 导演元信息：创意分析 / 大纲 / 音乐 / 生成计划 -->
          <DirectorNotes />

          <!-- 三栏主体 -->
          <div class="grid grid-cols-1 lg:grid-cols-[260px_1fr] xl:grid-cols-[260px_1fr_320px] gap-3 items-start">
            <!-- 左：场景 + 角色 -->
            <div class="rounded-xl border border-line/70 bg-ink-900/40 p-3">
              <ReferencePanel />
            </div>

            <!-- 中：故事板 -->
            <div class="rounded-xl border border-line/70 bg-ink-900/40 p-3 order-first lg:order-none">
              <StoryboardGrid />
            </div>

            <!-- 右：镜头清单 + 时间轴 -->
            <div class="xl:col-span-1 lg:col-span-2 xl:col-span-1 rounded-xl border border-line/70 bg-ink-900/40 p-3 space-y-4">
              <ShotListPanel />
              <TimelinePanel />
            </div>
          </div>
        </div>
      </template>
    </div>
  </div>
</template>
