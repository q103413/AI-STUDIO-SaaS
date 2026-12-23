<script setup lang="ts">
import { computed, ref } from 'vue'
import { Clapperboard, Loader2, Sparkles, Trash2, Wand2, WifiOff } from 'lucide-vue-next'
import TopBar from '@/components/TopBar.vue'
import Screening from '@/components/director/Screening.vue'
import {useUiStore} from '@/stores/ui'
import DirectorNotes from '@/components/director/DirectorNotes.vue'
import StoryboardGrid from '@/components/director/StoryboardGrid.vue'
import ShotListPanel from '@/components/director/ShotListPanel.vue'
import TimelinePanel from '@/components/director/TimelinePanel.vue'
import ReferencePanel from '@/components/director/ReferencePanel.vue'
import { useDirectorStore } from '@/stores/director'

const ui=useUiStore()
const d = useDirectorStore()

const EXAMPLES = [
  '云海翻涌，旅人踏上山巅，白色飞鱼穿过晨雾，远处浮现一座天空之城',
  '深夜的重庆天台，一个穿风衣的女生望着对岸灯火，镜头从背影推到手部特写，最后定格在城市天际线',
  '一款球鞋的潮流广告，强调速度感与街头感',
]

const pitches=[['云海来信','/heroes/sky.webp',EXAMPLES[0]],['竹影惊鸿','/heroes/comic.jpg','武侠短片，晨雾笼罩竹林，年轻剑客停下脚步，飞叶落下，拔刀一瞬'],['雨夜独白','/thumbs/music-2.jpg',EXAMPLES[1]]]
function startPitch(brief:string){d.brief=brief;void onRun()}
const hasResult = computed(() => d.shots.length > 0 || d.source !== 'none')

async function onRun() {
  if (!d.brief.trim()) return
  try{await d.runPlan()}catch(e){ui.err('拆解失败',(e as Error).message)}
}
</script>

<template>
  <div class="h-screen w-full flex flex-col overflow-hidden bg-ink-950">
    <TopBar />

    <!-- 顶部：标题 + 创意输入 -->
    <div class="shrink-0 border-b border-line/70 bg-ink-900/40 px-4 py-3 space-y-2.5">
      <div class="flex items-center gap-2 flex-wrap">
        <Clapperboard class="w-4 h-4 text-aqua" />
        <span class="text-[14px] font-semibold tracking-tight">AI Director · 导演工作站</span>
        <span class="text-[11px] text-faint hidden md:inline">一段创意 → 专业分镜 + 故事板 + 时间轴 + 场景与角色</span>

        <template v-if="d.source === 'ai'">
          <span class="ml-auto inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded border border-ok/30 bg-ok/10 text-ok">
            <Sparkles class="w-3 h-3" />规则分镜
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

        <button v-if="d.shots.length" class="btn-primary h-7 px-3 text-xs" @click="ui.openLab('cut',-2)">转到剪辑台</button>
        <button v-if="hasResult" class="ml-2 btn-ghost h-7 px-2 text-[11px]" title="清空当前导演项目" @click="d.clearAll()">
          <Trash2 class="w-3 h-3" />清空
        </button>
      </div>

      <!-- 创意输入区 -->
      <div class="director-input flex gap-2.5 items-start">
        <textarea
          v-model="d.brief"
          rows="2"
          placeholder="描述你的创意，例如：制作一个30秒的高端汽车宣传片…"
          class="flex-1 min-w-0 px-3.5 py-2.5 bg-ink-850/90 border border-line rounded-xl text-[13px] leading-relaxed text-txt placeholder:text-faint/80 resize-none focus:outline-none focus:border-brand/60"
        />
        <div class="flex flex-col gap-1.5 w-[230px] shrink-0">
          <button class="btn-primary h-9 px-3" :disabled="d.loading" @click="onRun">
            <Loader2 v-if="d.loading" class="w-4 h-4 animate-spin" />
            <Wand2 v-else class="w-4 h-4" />
            拆解分镜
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

      <div class="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap">
        <span class="text-[10px] text-faint">试试：</span>
        <button
          v-for="e in EXAMPLES"
          :key="e"
          class="shrink-0 text-[10.5px] text-muted hover:text-aqua hover:bg-ink-850 border border-line/60 hover:border-aqua/40 rounded-full px-2.5 py-0.5 transition-colors max-w-[280px] truncate"
          @click="d.brief = e"
        >
          {{ e }}
        </button>
      </div>
    </div>

    <!-- 工作区 -->
    <div class="flex-1 min-h-0 overflow-y-auto">
      <!-- 空态 -->

      <div v-if="!hasResult" class="pitches">
        <h1>选择一段故事</h1><p>从示例或自己的创意开始，调整景别、运镜、旁白和时长，再预演镜头节奏。</p>
        <div>
          <button v-for="([title,img,b],i) in pitches" :key="title" :disabled="d.loading" @click="startPitch(b)">
            <img :src="img" alt=""><span>0{{i+1}}　 /　示例项目</span><strong>{{title}}</strong>
          </button>
        </div>
        <button class="btn-ghost" @click="d.loadDemo()">浏览完整演示项目</button>
      </div>
      <!-- 工作区内容 -->
      <template v-else>
        <div class="p-4 space-y-3">
          <!-- 导演元信息：创意分析 / 大纲 / 音乐 / 生成计划 -->
          <Screening v-if="d.shots.length"/>
          <details class="rounded-xl border border-line/70 bg-ink-900/40">
<summary class="text-[13px] cursor-pointer p-3 text-muted hover:text-white">创作笔记　·　创意分析 / 故事大纲 / 配乐建议 / 生成计划</summary>
<DirectorNotes/>
</details>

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

<style scoped>
.pitches{margin:clamp(25px,7vh,80px) auto 0;padding:0 5% 30px;max-width:1450px}
.pitches h1{font-size:clamp(23px,2vw,34px);font-weight:650}
.pitches p{margin:9px 0 26px;color:#b1b1c1;font-size:14px}
.pitches div{display:grid;grid-template-columns:repeat(3,1fr);gap:18px;margin-bottom:24px}
.pitches div button{position:relative;overflow:hidden;text-align:left;aspect-ratio:1.18;border-radius:20px;background:#16161e}
.pitches img{height:100%;width:100%;object-fit:cover;transition:.45s}
.pitches button:hover img{transform:scale(1.06)}
.pitches strong,.pitches span{position:absolute;left:0;right:0;padding:25px}
.pitches strong{bottom:0;font:600 27px KaiTi,serif;padding-top:80px;background:linear-gradient(transparent,#080912df)}
.pitches span{top:0;font-size:12px;text-shadow:0 1px 6px black}
@media(max-width:720px){.pitches div{grid-template-columns:1fr}.pitches div button{aspect-ratio:2.4}.director-input{display:grid}.director-input>div{width:100%;flex-direction:row;align-items:center}.director-input button{white-space:nowrap;padding-inline:8px;font-size:12px;flex-shrink:0}.director-input>div>div{flex:1;min-width:0}.director-input textarea{width:100%}.pitches p{font-size:12px}}
</style>
