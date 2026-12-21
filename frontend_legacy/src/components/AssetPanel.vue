<script setup lang="ts">
import { computed } from 'vue'
import type { AIAsset } from '@/types'

const props = defineProps<{
  assets: AIAsset[]
}>()

const emit = defineEmits<{
  (e: 'drag', asset: AIAsset): void
}>()

const grouped = computed(() => {
  const map: Record<string, AIAsset[]> = {}
  for (const a of props.assets) {
    const key = a.asset_type || 'other'
    if (!map[key]) map[key] = []
    map[key].push(a)
  }
  return map
})

const typeLabels: Record<string, string> = {
  character: '角色',
  scene: '场景',
  style: '风格',
  reference: '参考图',
  result: '生成结果',
  other: '其他',
}

function onDragStart(e: DragEvent, asset: AIAsset) {
  if (e.dataTransfer) {
    e.dataTransfer.setData('text/plain', asset.url)
    e.dataTransfer.effectAllowed = 'copy'
  }
  emit('drag', asset)
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <div v-for="(list, type) in grouped" :key="type" class="flex flex-col gap-2">
      <div class="text-xs text-studio-muted font-medium uppercase tracking-wide">
        {{ typeLabels[type] ?? type }}
      </div>
      <div class="grid grid-cols-3 gap-2">
        <div
          v-for="a in list"
          :key="a.id"
          draggable="true"
          class="relative aspect-square rounded-lg overflow-hidden border border-studio-border hover:border-studio-accent cursor-grab transition-colors group"
          @dragstart="onDragStart($event, a)"
        >
          <img :src="a.url" class="w-full h-full object-cover" :alt="a.tag || 'asset'" />
          <div
            v-if="a.tag"
            class="absolute inset-x-0 bottom-0 bg-black/60 text-[10px] text-studio-text px-1 py-0.5 truncate"
          >
            {{ a.tag }}
          </div>
        </div>
      </div>
    </div>
    <div v-if="!Object.keys(grouped).length" class="text-xs text-studio-muted text-center py-8">
      暂无资产，生成的图片会自动归入右侧资产库
    </div>
  </div>
</template>
