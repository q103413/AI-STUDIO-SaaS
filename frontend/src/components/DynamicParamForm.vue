<script setup lang="ts">
import { computed } from 'vue'
import { Minus, Plus } from 'lucide-vue-next'
import type { AIModel, ParamSpec } from '@/types'

const props = defineProps<{
  model: AIModel | null
  modelValue: Record<string, unknown>
}>()
const emit = defineEmits<{ (e: 'update:modelValue', v: Record<string, unknown>): void }>()

const params = computed<ParamSpec[]>(() => props.model?.capabilities?.params ?? [])

function set(key: string, value: unknown) {
  emit('update:modelValue', { ...props.modelValue, [key]: value })
}

function valueOf(spec: ParamSpec): unknown {
  return props.modelValue[spec.key] ?? spec.default
}

function numOf(spec: ParamSpec): number {
  const v = valueOf(spec)
  return typeof v === 'number' ? v : Number(v ?? 0) || 0
}

function step(spec: ParamSpec, dir: 1 | -1) {
  const cur = numOf(spec)
  const s = spec.step ?? 1
  const min = spec.min ?? 0
  const max = spec.max ?? 999999
  set(spec.key, Math.min(max, Math.max(min, Number((cur + dir * s).toFixed(2)))))
}

function onRange(spec: ParamSpec, e: Event) {
  set(spec.key, Number((e.target as HTMLInputElement).value))
}

function isSelectActive(spec: ParamSpec, optValue: unknown): boolean {
  return String(valueOf(spec)) === String(optValue)
}
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="flex items-center justify-between">
      <span class="section-title">参数</span>
      <span class="text-[11px] text-faint">由模型 capabilities 动态渲染</span>
    </div>

    <div v-if="!model" class="text-xs text-faint py-6 text-center">先选择一个模型</div>

    <div v-else class="flex flex-col gap-3.5">
      <div v-for="spec in params" :key="spec.key" class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between">
          <label class="text-[12px] text-muted">{{ spec.label }}</label>
          <span v-if="spec.type === 'slider'" class="text-[11px] text-brand-soft tabular-nums">{{ numOf(spec) }}</span>
        </div>

        <!-- 分段选择 -->
        <div v-if="spec.type === 'select'" class="flex flex-wrap gap-1.5">
          <button
            v-for="opt in spec.options"
            :key="String(opt.value)"
            class="px-2.5 h-7 rounded-lg text-[11px] border transition-colors"
            :class="
              isSelectActive(spec, opt.value)
                ? 'border-brand/60 bg-brand/15 text-brand-soft'
                : 'border-line/80 bg-ink-800/70 text-muted hover:text-txt hover:border-line2'
            "
            @click="set(spec.key, opt.value)"
          >
            {{ opt.label }}
          </button>
        </div>

        <!-- 数字步进 -->
        <div v-else-if="spec.type === 'number'" class="flex items-center gap-2">
          <button class="btn-ghost w-7 h-7 p-0" @click="step(spec, -1)"><Minus class="w-3 h-3" /></button>
          <input
            class="input-base h-8 text-center tabular-nums text-[12px]"
            type="number"
            :value="numOf(spec)"
            :min="spec.min"
            :max="spec.max"
            :step="spec.step"
            @input="set(spec.key, Number(($event.target as HTMLInputElement).value))"
          />
          <button class="btn-ghost w-7 h-7 p-0" @click="step(spec, 1)"><Plus class="w-3 h-3" /></button>
        </div>

        <!-- 滑杆 -->
        <input
          v-else-if="spec.type === 'slider'"
          type="range"
          class="w-full h-1.5 rounded-full appearance-none bg-ink-700 accent-brand cursor-pointer"
          :min="spec.min ?? 0"
          :max="spec.max ?? 1"
          :step="spec.step ?? 0.05"
          :value="numOf(spec)"
          @input="onRange(spec, $event)"
        />

        <!-- 开关 -->
        <button
          v-else-if="spec.type === 'switch'"
          class="flex items-center justify-between px-3 h-8 rounded-lg bg-ink-800/70 border border-line/80"
          @click="set(spec.key, !valueOf(spec))"
        >
          <span class="text-[11px] text-faint">{{ valueOf(spec) ? '开启' : '关闭' }}</span>
          <span
            class="w-8 h-4 rounded-full relative transition-colors"
            :class="valueOf(spec) ? 'bg-brand' : 'bg-ink-600'"
          >
            <span
              class="absolute top-0.5 w-3 h-3 rounded-full bg-white transition-all"
              :class="valueOf(spec) ? 'left-4' : 'left-0.5'"
            />
          </span>
        </button>

        <!-- 文本 -->
        <input
          v-else
          class="input-base h-8 px-2.5 text-[12px]"
          :value="String(valueOf(spec) ?? '')"
          @input="set(spec.key, ($event.target as HTMLInputElement).value)"
        />
      </div>

      <p v-if="params.length === 0" class="text-[11px] text-faint">该模型无额外参数。</p>
    </div>
  </div>
</template>
