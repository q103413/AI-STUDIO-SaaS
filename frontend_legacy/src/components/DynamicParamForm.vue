<script setup lang="ts">
import { computed } from 'vue'
import type { Capabilities } from '@/types'

const props = defineProps<{
  capabilities: Capabilities | null
  modelValue: Record<string, any>
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', v: Record<string, any>): void
}>()

const params = computed(() => props.capabilities?.params ?? [])

function update(key: string, value: any) {
  const next = { ...props.modelValue, [key]: value }
  emit('update:modelValue', next)
}

function isNumType(t: string) {
  return t === 'int' || t === 'float'
}
</script>

<template>
  <div v-if="params.length" class="flex flex-col gap-4">
    <div v-for="p in params" :key="p.key" class="flex flex-col gap-1.5">
      <label class="text-xs text-studio-muted flex items-center justify-between">
        <span>{{ p.label }}</span>
        <span v-if="p.description" class="text-[10px] opacity-70">{{ p.description }}</span>
      </label>

      <!-- 枚举 -->
      <div v-if="p.type === 'enum'" class="flex flex-wrap gap-1.5">
        <button
          v-for="opt in p.enum"
          :key="opt"
          type="button"
          class="px-3 py-1.5 text-xs rounded-md border transition-colors"
          :class="
            modelValue[p.key] === opt
              ? 'bg-studio-accent/20 border-studio-accent text-studio-accent'
              : 'bg-studio-panel2 border-studio-border text-studio-text hover:border-studio-border2'
          "
          @click="update(p.key, opt)"
        >
          {{ opt }}
        </button>
      </div>

      <!-- 布尔 -->
      <label v-else-if="p.type === 'bool'" class="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          :checked="!!modelValue[p.key]"
          class="accent-[#6c8cff] h-4 w-4"
          @change="(e: any) => update(p.key, e.target.checked)"
        />
        <span class="text-xs text-studio-text">{{ p.label }}开启</span>
      </label>

      <!-- 数值 -->
      <div v-else-if="isNumType(p.type)" class="flex items-center gap-2">
        <input
          type="range"
          :min="p.min ?? 0"
          :max="p.max ?? 100"
          :step="p.step ?? 1"
          :value="modelValue[p.key] ?? p.default"
          class="flex-1 accent-[#6c8cff]"
          @input="(e: any) => update(p.key, p.type === 'int' ? parseInt(e.target.value) : parseFloat(e.target.value))"
        />
        <span class="text-xs text-studio-muted w-12 text-right tabular-nums">
          {{ modelValue[p.key] ?? p.default }}
        </span>
      </div>

      <!-- 字符串 -->
      <input
        v-else
        type="text"
        :value="modelValue[p.key] ?? p.default ?? ''"
        :placeholder="String(p.default ?? '')"
        class="px-3 py-2 text-sm bg-studio-panel2 border border-studio-border rounded-md text-studio-text focus:outline-none focus:border-studio-accent"
        @input="(e: any) => update(p.key, e.target.value)"
      />
    </div>
  </div>
  <div v-else class="text-xs text-studio-muted">该模型无需额外参数</div>
</template>
