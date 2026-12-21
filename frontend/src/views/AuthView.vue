<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  ArrowRight,
  Coins,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Sparkles,
  User as UserIcon,
} from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { ApiError } from '@/api'

const auth = useAuthStore()
const ui = useUiStore()

const tab = ref<'login' | 'register'>('login')
const username = ref('')
const password = ref('')
const nickname = ref('')
const email = ref('')
const showPwd = ref(false)
const error = ref('')
const submitting = ref(false)

const isLogin = computed(() => tab.value === 'login')
const canSubmit = computed(
  () =>
    !submitting.value &&
    username.value.trim().length >= 3 &&
    password.value.length >= 6 &&
    (isLogin.value || username.value.trim().length <= 32),
)

const HIGHLIGHTS = [
  { icon: Sparkles, title: '8 大场景 · 24 条模板', desc: '电商 / 萌宠 / 财经 / 音乐 / 漫剧 一键套用' },
  { icon: Coins, title: '积分制计费', desc: `注册即送 ${ui.signupBonus} 积分，失败自动退还` },
  { icon: KeyRound, title: '三方模型自由接', desc: '火山方舟 / OpenAI / 可灵 / ComfyUI / 文档 LLM' },
]

async function submit() {
  if (!canSubmit.value) return
  error.value = ''
  submitting.value = true
  try {
    if (isLogin.value) {
      await auth.login(username.value.trim(), password.value)
    } else {
      await auth.register({
        username: username.value.trim(),
        password: password.value,
        nickname: nickname.value.trim() || undefined,
        email: email.value.trim() || undefined,
      })
    }
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : (e as Error).message
  } finally {
    submitting.value = false
  }
}

function useDemo() {
  tab.value = 'login'
  username.value = 'demo'
  password.value = 'demo123456'
}
</script>

<template>
  <div class="min-h-screen w-screen flex items-stretch bg-ink-950 aurora overflow-hidden">
    <!-- 左侧品牌区 -->
    <section class="hidden lg:flex flex-col justify-between w-[46%] max-w-[620px] p-12 relative">
      <div class="flex items-center gap-3">
        <div class="w-11 h-11 rounded-2xl bg-brand-grad grid place-items-center shadow-[0_16px_40px_-16px_rgba(124,92,255,.9)]">
          <Sparkles class="w-5 h-5 text-white" />
        </div>
        <div class="leading-tight">
          <p class="text-[17px] font-semibold">AI Studio <span class="text-faint font-normal">Workbench</span></p>
          <p class="text-[11px] text-faint">图像 / 视频 / 文档 · 多模型创作台</p>
        </div>
      </div>

      <div class="max-w-[440px]">
        <h1 class="text-[34px] leading-[1.18] font-semibold tracking-tight">
          把想法写成提示词，<br />
          <span class="bg-brand-grad bg-clip-text text-transparent">剩下的交给场景模板</span>
        </h1>
        <p class="text-[13px] text-muted mt-4 leading-relaxed">
          登录后你的项目、任务与资产都会归到自己名下；每次生成按模型单价扣积分，失败或取消自动退还。
        </p>

        <div class="mt-8 flex flex-col gap-3">
          <div
            v-for="h in HIGHLIGHTS"
            :key="h.title"
            class="flex items-start gap-3 rounded-xl border border-line/70 bg-ink-850/50 px-3.5 py-3"
          >
            <div class="w-8 h-8 rounded-lg bg-brand/12 border border-brand/25 grid place-items-center shrink-0">
              <component :is="h.icon" class="w-4 h-4 text-brand-soft" />
            </div>
            <div class="leading-tight">
              <p class="text-[13px] font-medium">{{ h.title }}</p>
              <p class="text-[11.5px] text-faint mt-1">{{ h.desc }}</p>
            </div>
          </div>
        </div>
      </div>

      <p class="text-[11px] text-faint">Windows 本地原生部署 · Go + Vue3 · MySQL / Redis / FFmpeg</p>
      <div class="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(600px_300px_at_20%_10%,rgba(124,92,255,.16),transparent_70%)]" />
    </section>

    <!-- 右侧表单 -->
    <section class="flex-1 flex items-center justify-center p-6">
      <div class="w-full max-w-[420px]">
        <div class="lg:hidden flex items-center gap-2.5 mb-6">
          <div class="w-9 h-9 rounded-xl bg-brand-grad grid place-items-center">
            <Sparkles class="w-[18px] h-[18px] text-white" />
          </div>
          <p class="text-[15px] font-semibold">AI Studio Workbench</p>
        </div>

        <div class="rounded-2xl border border-line/80 bg-ink-900/80 backdrop-blur-xl shadow-[0_40px_120px_-50px_rgba(0,0,0,.95)] overflow-hidden">
          <!-- 切换 -->
          <div class="p-1.5 m-4 mb-0 flex rounded-xl bg-ink-850 border border-line/70">
            <button
              class="flex-1 h-9 rounded-lg text-[13px] transition-all"
              :class="isLogin ? 'bg-brand/20 text-brand-soft shadow-[0_0_0_1px_rgba(124,92,255,.3)]' : 'text-muted hover:text-txt'"
              @click="tab = 'login'; error = ''"
            >
              登录
            </button>
            <button
              v-if="ui.registerEnabled"
              class="flex-1 h-9 rounded-lg text-[13px] transition-all"
              :class="!isLogin ? 'bg-brand/20 text-brand-soft shadow-[0_0_0_1px_rgba(124,92,255,.3)]' : 'text-muted hover:text-txt'"
              @click="tab = 'register'; error = ''"
            >
              注册
            </button>
          </div>

          <p v-if="!ui.registerEnabled" class="mx-4 mt-3 rounded-lg border border-warn/25 bg-warn/10 px-3 py-2 text-[11px] text-warn">
            管理员已关闭注册，请使用已有账号登录或联系管理员开通。
          </p>

          <form class="p-4 flex flex-col gap-3" @submit.prevent="submit">
            <label class="flex flex-col gap-1.5">
              <span class="text-[11px] text-faint">用户名</span>
              <div class="relative">
                <UserIcon class="w-4 h-4 text-faint absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  v-model="username"
                  class="input-base h-11 pl-9 pr-3"
                  placeholder="3-32 位字母 / 数字 / 下划线"
                  autocomplete="username"
                />
              </div>
            </label>

            <label class="flex flex-col gap-1.5">
              <span class="text-[11px] text-faint">密码</span>
              <div class="relative">
                <KeyRound class="w-4 h-4 text-faint absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  v-model="password"
                  :type="showPwd ? 'text' : 'password'"
                  class="input-base h-11 pl-9 pr-10"
                  placeholder="至少 6 位"
                  :autocomplete="isLogin ? 'current-password' : 'new-password'"
                />
                <button
                  type="button"
                  class="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 grid place-items-center rounded-md text-faint hover:text-txt"
                  @click="showPwd = !showPwd"
                >
                  <component :is="showPwd ? EyeOff : Eye" class="w-4 h-4" />
                </button>
              </div>
            </label>

            <template v-if="!isLogin">
              <label class="flex flex-col gap-1.5">
                <span class="text-[11px] text-faint">昵称（可选）</span>
                <input v-model="nickname" class="input-base h-11 px-3" placeholder="显示在右上角，留空用用户名" />
              </label>
              <label class="flex flex-col gap-1.5">
                <span class="text-[11px] text-faint">邮箱（可选）</span>
                <input v-model="email" class="input-base h-11 px-3" placeholder="you@example.com" />
              </label>
              <div class="rounded-xl border border-ok/25 bg-ok/10 px-3 py-2 text-[11.5px] text-ok flex items-center gap-1.5">
                <Coins class="w-3.5 h-3.5" />注册即送 <b class="font-semibold">{{ ui.signupBonus }} 积分</b>，可直接开始生成
              </div>
            </template>

            <p v-if="error" class="text-[12px] text-bad leading-relaxed">{{ error }}</p>

            <button type="submit" class="btn-primary h-11 mt-1" :disabled="!canSubmit">
              <Loader2 v-if="submitting" class="w-4 h-4 animate-spin" />
              <ArrowRight v-else class="w-4 h-4" />
              {{ submitting ? '处理中…' : isLogin ? '登录并进入工作台' : '注册并进入工作台' }}
            </button>
          </form>

          <div class="px-4 py-3 border-t border-line/70 bg-ink-850/40 flex items-center gap-2 text-[11px] text-faint">
            <span>本地演示账号 <b class="text-muted">demo / demo123456</b></span>
            <button class="ml-auto text-brand-soft hover:underline" @click="useDemo">一键填入</button>
          </div>
        </div>

        <p class="text-[11px] text-faint text-center mt-4">
          账号仅存于本机 MySQL；密码用 bcrypt 存储，令牌 7 天有效。
        </p>
      </div>
    </section>
  </div>
</template>
