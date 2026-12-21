<script setup lang="ts">
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-vue-next'
import { useUiStore } from '@/stores/ui'

const ui = useUiStore()
</script>

<template>
  <div class="fixed bottom-5 right-5 z-[80] flex flex-col gap-2 w-[340px]">
    <TransitionGroup
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="opacity-0 translate-y-2"
      leave-active-class="transition duration-150 ease-in"
      leave-to-class="opacity-0 translate-x-3"
    >
      <div
        v-for="t in ui.toasts"
        :key="t.id"
        class="card-surface px-3.5 py-3 flex gap-2.5 items-start bg-ink-800/95 backdrop-blur-xl"
      >
        <CheckCircle2 v-if="t.type === 'ok'" class="w-4 h-4 text-ok shrink-0 mt-0.5" />
        <AlertTriangle v-else-if="t.type === 'err'" class="w-4 h-4 text-bad shrink-0 mt-0.5" />
        <Info v-else class="w-4 h-4 text-aqua shrink-0 mt-0.5" />
        <div class="min-w-0 flex-1">
          <p class="text-sm text-txt leading-snug">{{ t.title }}</p>
          <p v-if="t.msg" class="text-xs text-muted mt-0.5 break-words">{{ t.msg }}</p>
        </div>
        <button class="btn-icon w-6 h-6" @click="ui.dismiss(t.id)">
          <X class="w-3.5 h-3.5" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
