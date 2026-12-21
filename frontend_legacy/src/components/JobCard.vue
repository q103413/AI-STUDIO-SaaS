<script setup lang="ts">
import { computed } from 'vue'
import type { AIJob } from '@/types'
import { api } from '@/api'

const props = defineProps<{
  job: AIJob
}>()

const emit = defineEmits<{
  (e: 'updated'): void
  (e: 'usefirst'): void
  (e: 'uselast'): void
}>()

const statusMeta = computed(() => {
  switch (props.job.status) {
    case 'queued':
      return { label: '排队中', color: 'text-amber-400', bg: 'bg-amber-400/10' }
    case 'running':
      return { label: '生成中', color: 'text-studio-accent', bg: 'bg-studio-accent/10' }
    case 'canceling':
      return { label: '取消中', color: 'text-orange-400', bg: 'bg-orange-400/10' }
    case 'canceled':
      return { label: '已取消', color: 'text-studio-muted', bg: 'bg-studio-border/40' }
    case 'succeeded':
      return { label: '已完成', color: 'text-studio-success', bg: 'bg-studio-success/10' }
    case 'failed':
      return { label: '失败', color: 'text-studio-danger', bg: 'bg-studio-danger/10' }
    case 'blocked':
      return { label: '审核拦截', color: 'text-red-400', bg: 'bg-red-400/10' }
    default:
      return { label: props.job.status, color: 'text-studio-muted', bg: 'bg-studio-border/40' }
  }
})

async function cancel() {
  try {
    await api.cancelJob(props.job.id)
    emit('updated')
  } catch (e: any) {
    console.error('取消失败', e)
  }
}

async function retry() {
  try {
    await api.retryJob(props.job.id)
    emit('updated')
  } catch (e: any) {
    console.error('重试失败', e)
  }
}
</script>

<template>
  <div
    class="group relative rounded-xl border border-studio-border bg-studio-panel overflow-hidden flex flex-col transition-all hover:border-studio-border2"
  >
    <!-- 图片/结果区 -->
    <div class="relative aspect-square bg-studio-panel2">
      <img
        v-if="job.result_url"
        :src="job.result_url"
        class="w-full h-full object-cover"
        alt="生成结果"
      />
      <div v-else class="w-full h-full flex flex-col items-center justify-center gap-2">
        <!-- 加载动画 -->
        <div
          v-if="job.status === 'running' || job.status === 'queued'"
          class="w-8 h-8 border-2 border-studio-accent border-t-transparent rounded-full animate-spin"
        ></div>
        <div v-else class="text-2xl">🎬</div>
        <span class="text-xs text-studio-muted">{{ statusMeta.label }}</span>
      </div>

      <!-- 状态角标 -->
      <span
        class="absolute top-2 left-2 px-2 py-0.5 text-[10px] rounded-full"
        :class="[statusMeta.color, statusMeta.bg]"
      >
        {{ statusMeta.label }}
      </span>

      <!-- 进度占位 -->
      <div
        v-if="job.status === 'running'"
        class="absolute inset-x-0 bottom-0 h-1 bg-studio-accent/30"
      >
        <div class="h-full bg-studio-accent animate-pulse"></div>
      </div>
    </div>

    <!-- 提示文案 -->
    <div class="p-3 flex flex-col gap-2">
      <p class="text-xs text-studio-muted line-clamp-2 min-h-[2rem]">{{ job.prompt }}</p>

      <!-- 操作按钮 -->
      <div class="flex items-center gap-1.5 flex-wrap">
        <template v-if="job.status === 'queued' || job.status === 'running' || job.status === 'canceling'">
          <button
            class="px-2.5 py-1 text-[11px] rounded-md bg-studio-danger/15 text-studio-danger hover:bg-studio-danger/25 transition-colors"
            @click="cancel"
          >
            取消生成
          </button>
        </template>
        <template v-else-if="job.status === 'succeeded'">
          <button
            class="px-2.5 py-1 text-[11px] rounded-md bg-studio-panel2 border border-studio-border text-studio-text hover:border-studio-border2 transition-colors"
            @click="emit('usefirst')"
          >
            设为首帧
          </button>
          <button
            class="px-2.5 py-1 text-[11px] rounded-md bg-studio-panel2 border border-studio-border text-studio-text hover:border-studio-border2 transition-colors"
            @click="emit('uselast')"
          >
            设为尾帧
          </button>
          <button
            class="px-2.5 py-1 text-[11px] rounded-md bg-studio-panel2 border border-studio-border text-studio-text hover:border-studio-border2 transition-colors"
            @click="retry"
          >
            换模型重跑
          </button>
        </template>
        <template v-else>
          <button
            class="px-2.5 py-1 text-[11px] rounded-md bg-studio-panel2 border border-studio-border text-studio-text hover:border-studio-border2 transition-colors"
            @click="retry"
          >
            重试
          </button>
        </template>
      </div>

      <!-- 失败/拦截提示 -->
      <p v-if="job.error_msg" class="text-[11px] text-studio-danger">{{ job.error_msg }}</p>
      <p v-if="job.status === 'blocked'" class="text-[11px] text-red-400">
        触发审核，建议切换 FLUX 或开源模型重试
      </p>
    </div>
  </div>
</template>
