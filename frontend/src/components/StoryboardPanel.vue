<script setup lang="ts">
import { ref } from 'vue'
import { ArrowDown, ArrowUp, Clapperboard, Loader2, Play, Plus, Sparkles, Trash2, Wand2 } from 'lucide-vue-next'
import { api } from '@/api'
import type { AIModel, Plan, Shot } from '@/types'
import { useUiStore } from '@/stores/ui'

const props = defineProps<{ model: AIModel | null; projectId: string }>()
const emit = defineEmits<{ (e: 'generate', shots: Shot[]): void }>()

const ui = useUiStore()
const brief = ref('')
const shotCount = ref(4)
const ratio = ref('16:9')
const style = ref('电影级光影')
const plan = ref<Plan | null>(null)
const loading = ref(false)

async function runPlan() {
  if (!brief.value.trim()) {
    ui.err('请先描述你的创意')
    return
  }
  loading.value = true
  try {
    plan.value = await api.plan({
      brief: brief.value.trim(),
      task_type: 'video',
      style: style.value,
      ratio: ratio.value,
      model_id: props.model?.id,
      shot_count: shotCount.value,
      project_id: props.projectId,
    })
    ui.ok('分镜已生成', `${plan.value.shots.length} 个镜头 · ${plan.value.model_name}`)
  } catch (e) {
    ui.err('分镜生成失败', (e as Error).message)
  } finally {
    loading.value = false
  }
}

function generateAll() {
  if (!plan.value) return
  emit('generate', plan.value.shots)
}

function updateShot(i: number, text: string) {
  if (!plan.value) return
  plan.value.shots[i].prompt = text
}

function renumber() {
  if (!plan.value) return
  plan.value.shots.forEach((s, i) => {
    s.index = i + 1
  })
}

function addShot() {
  if (!plan.value) return
  const last = plan.value.shots[plan.value.shots.length - 1]
  plan.value.shots.push({
    index: plan.value.shots.length + 1,
    title: `镜头 ${plan.value.shots.length + 1}`,
    prompt: '',
    duration: last?.duration ?? 5,
    model_id: plan.value.model_id,
    ratio: ratio.value,
  })
}

function removeShot(i: number) {
  if (!plan.value) return
  if (plan.value.shots.length <= 1) {
    ui.err('至少保留一个镜头')
    return
  }
  plan.value.shots.splice(i, 1)
  renumber()
}

function moveShot(i: number, dir: -1 | 1) {
  if (!plan.value) return
  const j = i + dir
  if (j < 0 || j >= plan.value.shots.length) return
  const shots = plan.value.shots
  const tmp = shots[i]
  shots[i] = shots[j]
  shots[j] = tmp
  renumber()
}

function updateDuration(i: number, val: number) {
  if (!plan.value) return
  const v = Math.max(1, Math.min(30, Math.round(val) || 5))
  plan.value.shots[i].duration = v
}
</script>

<template>
  <div class="px-5 pt-4 pb-3 border-b border-line/70 bg-ink-900/40">
    <div class="flex items-center gap-2 mb-2">
      <Clapperboard class="w-4 h-4 text-aqua" />
      <span class="text-[13px] font-medium">Agent 分镜</span>
      <span class="text-[11px] text-faint">一段话 → 自动拆镜头 → 批量出片</span>
    </div>

    <div class="flex gap-2 items-start">
      <textarea
        v-model="brief"
        rows="3"
        placeholder="例如：深夜的重庆天台，一个穿风衣的女生望着对岸灯火，镜头从背影推到手部特写，最后定格在城市天际线…"
        class="flex-1 px-3.5 py-2.5 bg-ink-850/90 border border-line rounded-xl text-[13px] leading-relaxed text-txt placeholder:text-faint/80 resize-none focus:outline-none focus:border-brand/60"
      />
      <div class="flex flex-col gap-1.5 w-[104px] shrink-0">
        <button class="btn-primary h-9 px-2" :disabled="loading" @click="runPlan">
          <Loader2 v-if="loading" class="w-4 h-4 animate-spin" />
          <Wand2 v-else class="w-4 h-4" />
          拆解分镜
        </button>
        <select v-model.number="shotCount" class="input-base h-8 px-2 text-[11px]">
          <option :value="2">2 个镜头</option>
          <option :value="3">3 个镜头</option>
          <option :value="4">4 个镜头</option>
          <option :value="6">6 个镜头</option>
        </select>
        <select v-model="ratio" class="input-base h-8 px-2 text-[11px]">
          <option value="16:9">16:9</option>
          <option value="9:16">9:16</option>
          <option value="1:1">1:1</option>
          <option value="21:9">21:9</option>
        </select>
      </div>
    </div>

    <div v-if="plan" class="mt-3 flex flex-col gap-2 animate-fade-up">
      <div class="flex items-center gap-2">
        <span class="chip">{{ plan.model_name }}</span>
        <span class="text-[11px] text-faint">{{ plan.reason }}</span>
        <button class="btn-ghost h-7 px-2 text-[11px] ml-auto" @click="generateAll">
          <Play class="w-3 h-3" />一键生成全部
        </button>
      </div>
      <div
        v-for="(shot, i) in plan.shots"
        :key="shot.index"
        class="flex gap-2 items-start rounded-xl border border-line/70 bg-ink-850/60 p-2"
      >
        <!-- 画面预览占位（真实画面由逐镜头生成产出） -->
        <div
          class="w-[76px] h-[48px] shrink-0 rounded-md border border-line/70 bg-ink-950/60 grid place-items-center relative overflow-hidden"
        >
          <Clapperboard class="w-4 h-4 text-faint" />
          <span class="absolute top-0.5 left-1 text-[9px] text-faint tabular-nums">S{{ shot.index }}</span>
          <span class="absolute bottom-0.5 right-1 text-[9px] text-faint/80 tabular-nums">{{ shot.ratio }}</span>
        </div>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-1.5 mb-1">
            <span class="w-5 h-5 rounded-md bg-brand/15 text-brand-soft text-[10px] grid place-items-center shrink-0">
              {{ shot.index }}
            </span>
            <p class="text-[11px] text-muted flex-1 truncate flex items-center gap-1">
              <Sparkles class="w-3 h-3 text-faint shrink-0" />{{ shot.title }}
            </p>
            <label class="flex items-center gap-1 text-[10px] text-faint shrink-0">
              时长
              <input
                type="number"
                :value="shot.duration"
                min="1"
                max="30"
                class="input-base h-6 w-12 px-1 text-[11px] text-center tabular-nums"
                @change="updateDuration(i, Number(($event.target as HTMLInputElement).value))"
              />
              s
            </label>
          </div>
          <textarea
            :value="shot.prompt"
            rows="2"
            class="w-full bg-transparent text-[12px] text-txt leading-relaxed resize-none focus:outline-none"
            placeholder="补充这个镜头的画面描述…"
            @input="updateShot(i, ($event.target as HTMLTextAreaElement).value)"
          />
        </div>
        <div class="flex flex-col gap-0.5 shrink-0">
          <button
            class="w-6 h-6 grid place-items-center rounded text-faint hover:text-txt hover:bg-ink-700 transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
            title="上移"
            :disabled="i === 0"
            @click="moveShot(i, -1)"
          >
            <ArrowUp class="w-3.5 h-3.5" />
          </button>
          <button
            class="w-6 h-6 grid place-items-center rounded text-faint hover:text-txt hover:bg-ink-700 transition-colors disabled:opacity-30 disabled:hover:bg-transparent"
            title="下移"
            :disabled="i === plan.shots.length - 1"
            @click="moveShot(i, 1)"
          >
            <ArrowDown class="w-3.5 h-3.5" />
          </button>
          <button
            class="w-6 h-6 grid place-items-center rounded text-faint hover:text-bad hover:bg-ink-700 transition-colors"
            title="删除镜头"
            @click="removeShot(i)"
          >
            <Trash2 class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <button class="btn-ghost h-8 w-full text-[11px] mt-0.5" @click="addShot">
        <Plus class="w-3 h-3" />添加镜头
      </button>
    </div>
  </div>
</template>
