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
import { SCENARIOS } from '@/data/scenarios'
import { heroImage } from '@/data/heroes'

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

const templateCount = computed(() => SCENARIOS.reduce((n, s) => n + s.templates.length, 0))
const STATS = computed(() => [
  { value: String(SCENARIOS.length), label: '大场景模板' },
  { value: String(templateCount.value), label: '条预设提示词' },
  { value: '11', label: '个模型可选' },
])

const HIGHLIGHTS = [
  { icon: Sparkles, title: `8 大场景 · ${templateCount.value} 条模板`, desc: '电商 / 萌宠 / 财经 / 音乐 / 漫剧 一键套用' },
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
  <div class="min-h-screen w-screen flex items-stretch bg-ink-950 aurora overflow-hidden relative">
    <!-- 背景光球 -->
    <div class="orb w-[420px] h-[420px] -left-24 top-10 bg-brand/30 pointer-events-none" />
    <div class="orb w-[360px] h-[360px] right-[8%] -top-24 bg-aqua/20 pointer-events-none" style="animation-delay: -6s" />
    <div class="orb w-[300px] h-[300px] left-[36%] bottom-[-120px] bg-warn/15 pointer-events-none" style="animation-delay: -11s" />

    <!-- 左侧品牌区 -->
    <section class="hidden lg:flex flex-col justify-between w-[46%] max-w-[620px] p-10 xl:p-12 relative overflow-y-auto scrollbar-none">
      <div class="flex items-center gap-3">
        <div class="relative w-11 h-11 rounded-2xl bg-brand-grad grid place-items-center shadow-[0_16px_40px_-16px_rgba(124,92,255,.9)] logo-orbit">
          <Sparkles class="w-5 h-5 text-white relative" />
        </div>
        <div class="leading-tight">
          <p class="text-[17px] font-semibold">AI Studio <span class="text-grad font-normal">Workbench</span></p>
          <p class="text-[11px] text-faint">图像 / 视频 / 文档 · 多模型创作台</p>
        </div>
      </div>

      <div class="max-w-[460px] py-6">
        <h1 class="text-[34px] leading-[1.18] font-semibold tracking-tight">
          把想法写成提示词，<br />
          <span class="text-grad text-[36px] font-bold">剩下的交给场景模板</span>
        </h1>
        <p class="text-[13px] text-muted mt-4 leading-relaxed">
          登录后你的项目、任务与资产都会归到自己名下；每次生成按模型单价扣积分，失败或取消自动退还。
        </p>

        <!-- 场景大图马赛克 -->
        <div class="mt-6 grid grid-cols-4 gap-2">
          <div
            v-for="(s, i) in SCENARIOS"
            :key="s.id"
            class="group relative aspect-[4/3] rounded-lg overflow-hidden border border-white/10 hover:border-brand/70 transition-colors animate-float"
            :style="{ animationDelay: `${i * 0.45}s`, animationDuration: '7s' }"
            :title="`${s.name} · ${s.tagline}`"
          >
            <img
              :src="heroImage(s.id)"
              class="w-full h-full object-cover object-right opacity-85 group-hover:opacity-100 group-hover:scale-[1.06] transition-all duration-500"
              alt=""
              draggable="false"
            />
            <span class="absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-ink-950/90 to-transparent" />
            <span class="absolute left-1.5 bottom-1 right-1 flex items-center gap-0.5 text-[9.5px] text-txt leading-none">
              <span class="text-[9px]">{{ s.emoji }}</span>
              <span class="truncate">{{ s.name }}</span>
            </span>
          </div>
        </div>

        <!-- 数字统计 -->
        <div class="mt-5 flex items-center gap-6">
          <div v-for="st in STATS" :key="st.label" class="flex flex-col">
            <span class="text-[22px] font-bold leading-none text-grad-warm tabular-nums">{{ st.value }}</span>
            <span class="text-[11px] text-faint mt-1">{{ st.label }}</span>
          </div>
        </div>

        <div class="mt-6 flex flex-col gap-2.5">
          <div
            v-for="h in HIGHLIGHTS"
            :key="h.title"
            class="flex items-start gap-3 rounded-xl border border-line/70 bg-ink-850/50 px-3.5 py-2.5 hover:border-brand/40 transition-colors"
          >
            <div class="w-8 h-8 rounded-lg bg-brand/10 border border-brand/25 grid place-items-center shrink-0">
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
    </section>

    <!-- 右侧表单 -->
    <section class="flex-1 flex items-center justify-center p-6 relative">
      <div class="w-full max-w-[420px]">
        <div class="lg:hidden flex items-center gap-2.5 mb-6">
          <div class="w-9 h-9 rounded-xl bg-brand-grad grid place-items-center logo-orbit">
            <Sparkles class="w-[18px] h-[18px] text-white relative" />
          </div>
          <p class="text-[15px] font-semibold">AI Studio <span class="text-grad font-normal">Workbench</span></p>
        </div>

        <div class="rounded-2xl border border-line/80 bg-ink-900/85 backdrop-blur-xl shadow-[0_40px_120px_-50px_rgba(0,0,0,.95)] overflow-hidden relative">
          <!-- 顶部流动渐变线 -->
          <div class="h-[2px] w-full bg-brand-grad-x bg-[length:200%_100%] animate-gradient-x" />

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
            <label class="group flex flex-col gap-1.5">
              <span class="text-[11px] text-faint group-focus-within:text-brand-soft transition-colors">用户名</span>
              <div class="relative">
                <UserIcon class="w-4 h-4 text-faint absolute left-3 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-brand-soft" />
                <input
                  v-model="username"
                  class="input-base h-11 pl-9 pr-3"
                  placeholder="3-32 位字母 / 数字 / 下划线"
                  autocomplete="username"
                />
              </div>
            </label>

            <label class="group flex flex-col gap-1.5">
              <span class="text-[11px] text-faint group-focus-within:text-brand-soft transition-colors">密码</span>
              <div class="relative">
                <KeyRound class="w-4 h-4 text-faint absolute left-3 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-brand-soft" />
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
              <label class="group flex flex-col gap-1.5">
                <span class="text-[11px] text-faint group-focus-within:text-brand-soft transition-colors">昵称（可选）</span>
                <input v-model="nickname" class="input-base h-11 px-3" placeholder="显示在右上角，留空用用户名" />
              </label>
              <label class="group flex flex-col gap-1.5">
                <span class="text-[11px] text-faint group-focus-within:text-brand-soft transition-colors">邮箱（可选）</span>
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
          账号仅存于本机 MySQL；密码用 bcrypt 存储，令牌 7 天有效。登录后按 <span class="kbd">Ctrl</span> + <span class="kbd">K</span> 打开命令面板
        </p>
      </div>
    </section>
  </div>
</template>