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
import PosterLab from '@/components/home/PosterLab.vue'
const poster = ref<InstanceType<typeof PosterLab>>()
const gallery = ref<HTMLElement>()
import Showreel from '@/components/home/Showreel.vue'
import Inspiration from '@/components/home/Inspiration.vue'
import { useWorkbenchStore } from '@/stores/workbench'
import type { ExampleItem } from '@/data/scenarios'
const pending = ref<{ item: ExampleItem; prompt: string }>()
const store = useWorkbenchStore()
function pick(item: ExampleItem, prompt: string) {
  pending.value = { item, prompt }
  document.querySelector('#access')?.scrollIntoView({ behavior: 'smooth' })
}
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

function openGuestBoard(image:string){
 if(submitting.value)return
 auth.visit()
 if(auth.authed)ui.openBoard(image)
}
function visit(){
 auth.visit()
 if(pending.value){
 const {item,prompt}=pending.value
 store.pendingEntry={exampleId:item.id,sceneId:item.scenarioId,prompt}
 ui.goWorkbench()
 }else ui.goHome()
 window.scrollTo(0,0)
}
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
    if (pending.value) {
      const { item, prompt } = pending.value
      store.pendingEntry = { exampleId: item.id, sceneId: item.scenarioId, prompt }
      ui.goWorkbench()
    } else ui.goHome()
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : (e as Error).message
  } finally {
    submitting.value = false
  }
}
</script>
<template>
  <div class="portal">
    <div class="split">
      <Showreel cover @board="openGuestBoard" />
      <section id="access">
        <div class="access-inner">
          <h1>{{ isLogin ? '欢迎回来' : '创建账号' }}</h1>
          <p class="intro">
            {{ isLogin ? '登录 AI Studio，继续你的创作。' : '用一个账号管理你的项目与作品。' }}
          </p>
          <button v-if="pending" class="chip mt-3" @click="pending = undefined">
            {{ pending.item.template.title }} · 进入后套用　×
          </button>
          <!-- 切换 -->
          <div class="p-1.5 mt-4 flex rounded-xl bg-ink-850 border border-line/70">
            <button
              class="flex-1 h-9 rounded-lg text-[13px] transition-all"
              :class="
                isLogin
                  ? 'bg-brand/20 text-brand-soft shadow-[0_0_0_1px_rgba(124,92,255,.3)]'
                  : 'text-muted hover:text-txt'
              "
              @click="tab = 'login'; error = ''"
            >
              登录
            </button>
            <button
              v-if="ui.registerEnabled"
              class="flex-1 h-9 rounded-lg text-[13px] transition-all"
              :class="
                !isLogin
                  ? 'bg-brand/20 text-brand-soft shadow-[0_0_0_1px_rgba(124,92,255,.3)]'
                  : 'text-muted hover:text-txt'
              "
              @click="tab = 'register'; error = ''"
            >
              注册
            </button>
          </div>

          <p
            v-if="!ui.registerEnabled"
            class="mx-4 mt-3 rounded-lg border border-warn/25 bg-warn/10 px-3 py-2 text-[11px] text-warn"
          >
            管理员已关闭注册，请使用已有账号登录或联系管理员开通。
          </p>

          <form class="flex flex-col" @submit.prevent="submit">
            <label class="group flex flex-col gap-1.5">
              <span class="text-[11px] text-faint group-focus-within:text-brand-soft transition-colors"
                >用户名</span
              >
              <div class="relative">
                <UserIcon
                  class="w-4 h-4 text-faint absolute left-3 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-brand-soft"
                />
                <input
                  v-model="username"
                  class="input-base h-11 pl-9 pr-3"
                  placeholder="请输入用户名"
                  autocomplete="username"
                />
              </div>
            </label>

            <label class="group flex flex-col gap-1.5">
              <span class="text-[11px] text-faint group-focus-within:text-brand-soft transition-colors"
                >密码</span
              >
              <div class="relative">
                <KeyRound
                  class="w-4 h-4 text-faint absolute left-3 top-1/2 -translate-y-1/2 transition-colors group-focus-within:text-brand-soft"
                />
                <input
                  v-model="password"
                  :type="showPwd ? 'text' : 'password'"
                  class="input-base h-11 pl-9 pr-10"
                  :placeholder="isLogin ? '请输入密码' : '至少 6 位'"
                  :autocomplete="isLogin ? 'current-password' : 'new-password'"
                />
                <button
                  type="button"
                  class="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 grid place-items-center rounded-md text-faint hover:text-txt"
                  :aria-label="showPwd ? '隐藏密码' : '显示密码'"
                  @click="showPwd = !showPwd"
                >
                  <component :is="showPwd ? EyeOff : Eye" class="w-4 h-4" />
                </button>
              </div>
            </label>

            <template v-if="!isLogin">
              <label class="group flex flex-col gap-1.5">
                <span class="text-[11px] text-faint group-focus-within:text-brand-soft transition-colors"
                  >昵称（可选）</span
                >
                <input
                  v-model="nickname"
                  class="input-base h-11 px-3"
                  placeholder="显示在右上角，留空用用户名"
                />
              </label>
              <label class="group flex flex-col gap-1.5">
                <span class="text-[11px] text-faint group-focus-within:text-brand-soft transition-colors"
                  >邮箱（可选）</span
                >
                <input v-model="email" class="input-base h-11 px-3" placeholder="you@example.com" />
              </label>
              <div
                class="rounded-xl border border-ok/25 bg-ok/10 px-3 py-2 text-[11.5px] text-ok flex items-center gap-1.5"
              >
                <Coins class="w-3.5 h-3.5" />注册即送
                <b class="font-semibold">{{ ui.signupBonus }} 积分</b>，可直接开始生成
              </div>
            </template>

            <p v-if="error" class="text-[12px] text-bad leading-relaxed">{{ error }}</p>

            <button type="submit" class="btn-primary h-11 mt-1" :disabled="!canSubmit">
              <Loader2 v-if="submitting" class="w-4 h-4 animate-spin" />
              <ArrowRight v-else class="w-4 h-4" />
              {{ submitting ? '处理中…' : isLogin ? '登录' : '注册' }}
            </button>
          </form>
          <button class="browse" :disabled="submitting" @click="visit"><Sparkles :size="17" /> 免登录进入演示空间 <ArrowRight :size="16"/></button>
          <div class="flex items-center justify-center gap-5 mt-5 text-sm text-muted">
          <button @click="poster?.show()" class="hover:text-white">海报工坊</button><span class="text-faint">·</span>
          <button
            class="hover:text-white"
            @click="gallery?.scrollIntoView({ behavior: 'smooth' })"
          >
            探索灵感库　↓
          </button>
          </div><PosterLab ref="poster" />
        </div>
      </section>
    </div>
    <div ref="gallery" class="gallery-wrap"><Inspiration @use="pick" /></div>
  </div>
</template>
<style scoped>
.portal {
  background: #0c0c13;
}
.split {
  display: grid;
  grid-template-columns: 57fr 43fr;
  min-height: 100dvh;
}
#access {
  display: grid;
  place-items: center;
  padding: 48px 28px;
  background: radial-gradient(ellipse at 95% 5%, #271e4255, transparent 68%);
}
.access-inner {
  width: min(370px, 100%);
}
h1 {
  font-size: 31px;
  font-weight: 650;
  letter-spacing: 1px;
}
.intro {
  color: #a6a7b8;
  font-size: 14px;
  margin: 9px 0 28px;
}
form {
  margin: 24px 0 14px;
  gap: 18px;
  padding: 0;
}
form label span {
  font-size: 13px;
  color: #c6c6d3;
}
form input {
  height: 48px;
  background: #171720;
  border-color: #ffffff1c;
}
form input:focus {
  border-color: #a393ff;
}
form button[type='submit'],
.browse {
  height: 49px;
  width: 100%;
  border-radius: 12px;
  font-size: 14px;
}
form button[type='submit'] {
  background: linear-gradient(105deg, #7753ed, #9578f7);
  font-weight: 600;
}
.browse {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 9px;
  border: 1px solid #ffffff24;
  color: #d7d4e7;
}
.browse:hover {
  background: #ffffff09;
}
.gallery-wrap {
  max-width: 1600px;
  padding: 20px 5% 80px;
  margin: auto;
}
@media (max-width: 950px) {
  .split {
    display: block;
  }
  .split :deep(.cover) {
    min-height: clamp(245px, 36dvh, 340px);
  }
  #access {
    padding: 24px;
  }
  .intro {
    margin-bottom: 16px;
  }
  form {
    margin: 14px 0;
    gap: 12px;
  }
  h1 {
    font-size: 25px;
  }
}
</style>
