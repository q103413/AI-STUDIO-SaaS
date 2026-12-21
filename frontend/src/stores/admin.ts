import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '@/api'
import type {
  AdminEnv,
  AdminLogPage,
  AdminOverview,
  AdminUserDetail,
  AdminUserPage,
  AIModel,
  AppSettings,
} from '@/types'

export type AdminTab = 'overview' | 'users' | 'logs' | 'models' | 'settings'

/** 管理后台的数据与查询条件集中在这里，切换子页时不会丢筛选条件 */
export const useAdminStore = defineStore('admin', () => {
  const tab = ref<AdminTab>('overview')

  const overview = ref<AdminOverview | null>(null)
  const overviewLoading = ref(false)

  const users = ref<AdminUserPage | null>(null)
  const usersLoading = ref(false)
  const userQuery = ref({ q: '', status: '', role: '', page: 1, size: 12 })

  const detail = ref<AdminUserDetail | null>(null)
  const detailLoading = ref(false)

  const logs = ref<AdminLogPage | null>(null)
  const logsLoading = ref(false)
  const logQuery = ref({ q: '', kind: '', page: 1, size: 20 })

  const models = ref<AIModel[]>([])
  const modelsLoading = ref(false)

  const settings = ref<AppSettings | null>(null)
  const env = ref<AdminEnv | null>(null)
  const settingsLoading = ref(false)

  const userTotalPages = computed(() =>
    users.value ? Math.max(1, Math.ceil(users.value.total / (users.value.size || 1))) : 1,
  )
  const logTotalPages = computed(() =>
    logs.value ? Math.max(1, Math.ceil(logs.value.total / (logs.value.size || 1))) : 1,
  )

  async function loadOverview() {
    overviewLoading.value = true
    try {
      overview.value = await api.adminOverview()
    } finally {
      overviewLoading.value = false
    }
  }

  async function loadUsers() {
    usersLoading.value = true
    try {
      const q = userQuery.value
      users.value = await api.adminUsers({
        q: q.q || undefined,
        status: q.status || undefined,
        role: q.role || undefined,
        page: q.page,
        size: q.size,
      })
    } finally {
      usersLoading.value = false
    }
  }

  async function loadDetail(id: string) {
    detailLoading.value = true
    try {
      detail.value = await api.adminUser(id)
    } finally {
      detailLoading.value = false
    }
  }

  async function loadLogs() {
    logsLoading.value = true
    try {
      const q = logQuery.value
      logs.value = await api.adminLogs({
        q: q.q || undefined,
        kind: q.kind || undefined,
        page: q.page,
        size: q.size,
      })
    } finally {
      logsLoading.value = false
    }
  }

  async function loadModels() {
    modelsLoading.value = true
    try {
      models.value = await api.adminModels()
    } finally {
      modelsLoading.value = false
    }
  }

  async function loadSettings() {
    settingsLoading.value = true
    try {
      const r = await api.adminSettings()
      settings.value = r.settings
      env.value = r.env
    } finally {
      settingsLoading.value = false
    }
  }

  function reset() {
    overview.value = null
    users.value = null
    detail.value = null
    logs.value = null
    models.value = []
    settings.value = null
    env.value = null
  }

  return {
    tab,
    overview, overviewLoading,
    users, usersLoading, userQuery, userTotalPages,
    detail, detailLoading,
    logs, logsLoading, logQuery, logTotalPages,
    models, modelsLoading,
    settings, env, settingsLoading,
    loadOverview, loadUsers, loadDetail, loadLogs, loadModels, loadSettings, reset,
  }
})
