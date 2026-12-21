<script setup lang="ts">
import { ref } from 'vue'
import { Clapperboard, Loader2, Play, Sparkles, Wand2 } from 'lucide-vue-next'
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
        <span class="w-5 h-5 rounded-md bg-brand/15 text-brand-soft text-[10px] grid place-items-center shrink-0 mt-0.5">
          {{ shot.index }}
        </span>
        <div class="flex-1 min-w-0">
          <p class="text-[11px] text-muted mb-1 flex items-center gap-1">
            <Sparkles class="w-3 h-3 text-faint" />{{ shot.title }} · {{ shot.duration }}s
          </p>
          <textarea
            :value="shot.prompt"
            rows="2"
            class="w-full bg-transparent text-[12px] text-txt leading-relaxed resize-none focus:outline-none"
            @input="updateShot(i, ($event.target as HTMLTextAreaElement).value)"
          />
        </div>
      </div>
    </div>
  </div>
</template>
