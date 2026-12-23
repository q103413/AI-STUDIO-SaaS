import {visiting,enterVisitor,leaveVisitor,guestUser} from '@/api/experience'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api, getToken, setToken } from '@/api'
import type { PointLog, PointPackage, User } from '@/types'

export const useAuthStore = defineStore('auth', () => {
  const token = ref(getToken())
  const user = ref<User | null>(null)
  const packages = ref<PointPackage[]>([])
  const logs = ref<PointLog[]>([])
  const ready = ref(false)
  const loading = ref(false)

  const authed = computed(() => visiting.value || (!!token.value && !!user.value))
  const balance = computed(() => user.value?.points ?? 0)
  const displayName = computed(() => user.value?.nickname || user.value?.username || '未登录')
  const initial = computed(() => (displayName.value || 'U').slice(0, 1).toUpperCase())

  function applyAuth(payload: { token: string; user: User }) {
    token.value = payload.token
    setToken(payload.token)
    user.value = payload.user
  }

  /** 页面启动时恢复登录态：有 token 就拉一次 /auth/me */
  async function bootstrap() {
    if (!token.value) {
      ready.value = true
      return
    }
    try {
      user.value = await api.me()
    } catch {
      token.value = ''
      setToken('')
      user.value = null
    } finally {
      ready.value = true
    }
  }

  async function login(username: string, password: string) {
    loading.value = true
    try {
      applyAuth(await api.login({ username, password }))
      ready.value = true
      return user.value!
    } finally {
      loading.value = false
    }
  }

  async function register(payload: { username: string; password: string; nickname?: string; email?: string }) {
    loading.value = true
    try {
      applyAuth(await api.register(payload))
      ready.value = true
      return user.value!
    } finally {
      loading.value = false
    }
  }

  function clearLocal() {
    token.value = ''
    setToken('')
    user.value = null
    logs.value = []
  }

  function visit(){
    if(token.value||user.value||loading.value)return
    enterVisitor()
    user.value=guestUser
  }
  async function logout() {
    if(visiting.value){leaveVisitor();clearLocal();location.reload();return}
    try {
      if (token.value) await api.logout()
    } catch {
      /* 无状态令牌，失败也照样清理本地 */
    } finally {
      clearLocal()
    }
  }

  async function refreshUser() {
    if (!token.value) return null
    user.value = await api.me()
    return user.value
  }

  /** SSE / 扣费后同步余额（不整页刷新） */
  function setBalance(v: number) {
    if (user.value) user.value = { ...user.value, points: v }
  }

  async function loadPackages() {
    if (packages.value.length) return packages.value
    packages.value = await api.pointPackages()
    return packages.value
  }

  async function loadLogs() {
    logs.value = await api.pointLogs()
    return logs.value
  }

  async function recharge(packageId: string) {
    const res = await api.recharge(packageId)
    setBalance(res.balance)
    await loadLogs()
    return res
  }

  return {
    token, user, packages, logs, ready, loading,
    authed, balance, displayName, initial,
    bootstrap, login, register, logout, visit, visiting, refreshUser, setBalance, loadPackages, loadLogs, recharge,
  }
})
