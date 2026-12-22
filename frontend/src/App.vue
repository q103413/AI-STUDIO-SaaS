<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Sparkles } from 'lucide-vue-next'
import Workbench from '@/views/Workbench.vue'
import HomeView from '@/views/HomeView.vue'
import AdminView from '@/views/AdminView.vue'
import AuthView from '@/views/AuthView.vue'
import AgentStudio from '@/views/AgentStudio.vue'
import Gallery from '@/views/Gallery.vue'
import ToastHost from '@/components/ToastHost.vue'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { setUnauthorizedHandler } from '@/api'

const auth = useAuthStore()
const ui = useUiStore()
const bootError = ref('')

// 非管理员即使手动改 view 也回落到工作台
const showAdmin = computed(() => ui.view === 'admin' && auth.user?.role === 'admin')
const showHome = computed(() => ui.view === 'home')
const showAgent = computed(() => ui.view === 'agent')
const showGallery = computed(() => ui.view === 'gallery')

onMounted(async () => {
  // 令牌失效（后端重启换了 secret / 过期）时统一回到登录页
  setUnauthorizedHandler(() => {
    auth.logout()
    ui.goWorkbench()
  })
  try {
    await auth.bootstrap()
  } catch (e) {
    bootError.value = (e as Error).message
    auth.ready = true
  }
  ui.loadSite()
})
</script>

<template>
  <div v-if="!auth.ready" class="h-screen w-screen bg-ink-950 aurora grid place-items-center">
    <div class="flex flex-col items-center gap-3 text-center">
      <div class="w-12 h-12 rounded-2xl bg-brand-grad grid place-items-center animate-breathe shadow-glow">
        <Sparkles class="w-5 h-5 text-white" />
      </div>
      <p class="text-[12px] text-faint">正在恢复登录状态…</p>
    </div>
  </div>

  <AuthView v-else-if="!auth.authed" />
  <AdminView v-else-if="showAdmin" />
  <HomeView v-else-if="showHome" />
  <AgentStudio v-else-if="showAgent" />
  <Gallery v-else-if="showGallery" />
  <Workbench v-else />

  <ToastHost />
</template>
