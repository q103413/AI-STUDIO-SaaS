<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDownToLine, ArrowUpToLine, ChevronsDown, ChevronsUp, Eye, EyeOff, Image as ImageIcon, Lock, LockOpen, Square, Trash2, Type } from 'lucide-vue-next'
import { useCanvasStore } from '@/stores/canvas'
import type { CanvasItem } from '@/data/canvasDefs'

const store = useCanvasStore()

// 顶层在上，倒序展示
const ordered = computed(() => [...store.items].reverse())

function iconOf(item: CanvasItem) {
  if (item.kind === 'image') return ImageIcon
  if (item.kind === 'text') return Type
  return Square
}
</script>

<template>
  <div class="flex flex-col h-full">
    <div class="h-10 px-3 flex items-center justify-between border-b border-line/70 shrink-0">
      <span class="text-[12px] font-medium text-txt">图层（{{ store.items.length }}）</span>
      <span class="text-[10px] text-faint">顶层在上</span>
    </div>

    <div class="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
      <p v-if="!store.items.length" class="text-[11px] text-faint text-center py-8">
        拖入图片或点击左侧工具开始创作
      </p>
      <div
        v-for="item in ordered"
        :key="item.id"
        class="group flex items-center gap-2 rounded-lg border px-2 py-1.5 cursor-pointer transition"
        :class="store.selectedIds.includes(item.id) ? 'border-brand/50 bg-brand/10' : 'border-line/70 hover:border-line2'"
        @click="store.setSelected([item.id])"
      >
        <component :is="iconOf(item)" class="w-3.5 h-3.5 shrink-0 text-muted" />
        <span class="flex-1 min-w-0 text-[11.5px] text-txt truncate">{{ item.name }}</span>

        <button
          class="btn-icon !w-6 !h-6 shrink-0"
          :title="item.visible ? '隐藏' : '显示'"
          @click.stop="store.toggleVisible(item.id)"
        >
          <Eye v-if="item.visible" class="w-3.5 h-3.5" />
          <EyeOff v-else class="w-3.5 h-3.5 text-faint" />
        </button>
        <button
          class="btn-icon !w-6 !h-6 shrink-0"
          :title="item.locked ? '解锁' : '锁定'"
          @click.stop="store.toggleLock(item.id)"
        >
          <Lock v-if="item.locked" class="w-3.5 h-3.5 text-warn" />
          <LockOpen v-else class="w-3.5 h-3.5" />
        </button>
        <button
          class="btn-icon !w-6 !h-6 shrink-0"
          title="删除"
          @click.stop="store.removeItems([item.id])"
        >
          <Trash2 class="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <!-- 排序工具栏 -->
    <div v-if="store.selectedIds.length" class="shrink-0 border-t border-line/70 p-2 flex items-center gap-1">
      <button class="btn-ghost h-8 px-2 text-[11px] gap-1" title="下移一层" @click="store.reorder(store.selectedIds[0], 'down')">
        <ArrowDownToLine class="w-3.5 h-3.5" />
      </button>
      <button class="btn-ghost h-8 px-2 text-[11px] gap-1" title="上移一层" @click="store.reorder(store.selectedIds[0], 'up')">
        <ArrowUpToLine class="w-3.5 h-3.5" />
      </button>
      <button class="btn-ghost h-8 px-2 text-[11px] gap-1" title="置底" @click="store.reorder(store.selectedIds[0], 'bottom')">
        <ChevronsDown class="w-3.5 h-3.5" />
      </button>
      <button class="btn-ghost h-8 px-2 text-[11px] gap-1" title="置顶" @click="store.reorder(store.selectedIds[0], 'top')">
        <ChevronsUp class="w-3.5 h-3.5" />
      </button>
    </div>
  </div>
</template>
