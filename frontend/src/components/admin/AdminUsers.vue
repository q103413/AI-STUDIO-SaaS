<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import {
  ChevronLeft,
  ChevronRight,
  Coins,
  KeyRound,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserRound,
  X,
} from 'lucide-vue-next'
import { useAdminStore } from '@/stores/admin'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { api } from '@/api'
import type { AdminUserRow } from '@/types'

const admin = useAdminStore()
const auth = useAuthStore()
const ui = useUiStore()

const kw = ref(admin.userQuery.q)
const busy = ref('')

/* ---------- 调积分 ---------- */
const pointsModal = reactive({ open: false, user: null as AdminUserRow | null, delta: 100, reason: '运营补偿' })
function openPoints(u: AdminUserRow) {
  pointsModal.user = u
  pointsModal.delta = 100
  pointsModal.reason = '运营补偿'
  pointsModal.open = true
}
async function submitPoints() {
  const u = pointsModal.user
  if (!u) return
  const delta = Math.round(Number(pointsModal.delta))
  if (!delta) return ui.err('请填写非零的积分数')
  busy.value = 'points'
  try {
    const r = await api.adminAdjustPoints(u.id, { delta, reason: pointsModal.reason.trim() || '后台调整' })
    ui.ok(delta > 0 ? `已充值 ${delta} 积分` : `已扣减 ${Math.abs(delta)} 积分`, `@${u.username} 当前余额 ${r.balance}`)
    pointsModal.open = false
    await admin.loadUsers()
    if (admin.detail?.user.id === u.id) admin.loadDetail(u.id).catch(() => {})
    if (u.id === auth.user?.id) await auth.refreshUser()
  } catch (e) {
    ui.err('调整失败', (e as Error).message)
  } finally {
    busy.value = ''
  }
}

/* ---------- 重置密码 ---------- */
const pwdModal = reactive({ open: false, user: null as AdminUserRow | null, password: '' })
function openPwd(u: AdminUserRow) {
  pwdModal.user = u
  pwdModal.password = ''
  pwdModal.open = true
}
async function submitPwd() {
  const u = pwdModal.user
  if (!u) return
  if (pwdModal.password.length < 6) return ui.err('密码至少 6 位')
  busy.value = 'pwd'
  try {
    await api.adminResetPassword(u.id, pwdModal.password)
    ui.ok('密码已重置', `请把新密码告知 @${u.username}`)
    pwdModal.open = false
  } catch (e) {
    ui.err('重置失败', (e as Error).message)
  } finally {
    busy.value = ''
  }
}

/* ---------- 行操作 ---------- */
async function toggleStatus(u: AdminUserRow) {
  busy.value = u.id
  try {
    await api.adminPatchUser(u.id, { status: u.status === 1 ? 0 : 1 })
    ui.ok(u.status === 1 ? '已停用该账号' : '已恢复该账号', `@${u.username}`)
    await admin.loadUsers()
    if (u.id === auth.user?.id) await auth.refreshUser()
  } catch (e) {
    ui.err('操作失败', (e as Error).message)
  } finally {
    busy.value = ''
  }
}

async function toggleRole(u: AdminUserRow) {
  busy.value = u.id
  try {
    await api.adminPatchUser(u.id, { role: u.role === 'admin' ? 'user' : 'admin' })
    ui.ok(u.role === 'admin' ? '已取消管理员' : '已设为管理员', `@${u.username}`)
    await admin.loadUsers()
    if (u.id === auth.user?.id) await auth.refreshUser()
  } catch (e) {
    ui.err('操作失败', (e as Error).message)
  } finally {
    busy.value = ''
  }
}

async function removeUser(u: AdminUserRow) {
  if (!window.confirm(`确定删除 @${u.username}？\n将连带删除其 ${u.project_count} 个项目、${u.job_count} 个任务与全部资产，且不可恢复。`))
    return
  busy.value = u.id
  try {
    await api.adminDeleteUser(u.id)
    ui.ok('已删除账号', `@${u.username}`)
    if (admin.detail?.user.id === u.id) admin.detail = null
    await admin.loadUsers()
  } catch (e) {
    ui.err('删除失败', (e as Error).message)
  } finally {
    busy.value = ''
  }
}

async function openDetail(u: AdminUserRow) {
  admin.detail = null
  await admin.loadDetail(u.id).catch((e) => ui.err('加载详情失败', (e as Error).message))
}

const editForm = reactive({ nickname: '', email: '', saving: false })
async function saveProfile() {
  const d = admin.detail
  if (!d) return
  editForm.saving = true
  try {
    await api.adminPatchUser(d.user.id, { nickname: editForm.nickname, email: editForm.email })
    ui.ok('资料已更新', `@${d.user.username}`)
    await Promise.all([admin.loadDetail(d.user.id), admin.loadUsers()])
    editForm.nickname = admin.detail?.user.nickname ?? ''
    editForm.email = admin.detail?.user.email ?? ''
  } catch (e) {
    ui.err('保存失败', (e as Error).message)
  } finally {
    editForm.saving = false
  }
}
// 详情加载完成后同步资料编辑框
watch(
  () => admin.detail?.user.id,
  () => {
    const d = admin.detail
    if (!d) return
    editForm.nickname = d.user.nickname
    editForm.email = d.user.email
  },
)

/* ---------- 查询 / 分页 ---------- */
function search() {
  admin.userQuery.q = kw.value.trim()
  admin.userQuery.page = 1
  admin.loadUsers().catch((e) => ui.err('查询失败', (e as Error).message))
}
function filterChanged() {
  admin.userQuery.page = 1
  admin.loadUsers().catch((e) => ui.err('查询失败', (e as Error).message))
}
function goto(page: number) {
  const p = Math.min(Math.max(1, page), admin.userTotalPages)
  if (p === admin.userQuery.page) return
  admin.userQuery.page = p
  admin.loadUsers().catch(() => {})
}

function fmt(s?: string) {
  if (!s) return '—'
  return s.slice(0, 16).replace('T', ' ')
}

onMounted(() => {
  if (!admin.users) admin.loadUsers().catch((e) => ui.err('加载用户失败', (e as Error).message))
})
</script>

<template>
  <div class="space-y-3">
    <!-- 工具条 -->
    <div class="rounded-2xl border border-line/80 bg-ink-850/80 p-3 flex flex-wrap items-center gap-2">
      <div class="relative flex-1 min-w-[150px]">
        <Search class="w-3.5 h-3.5 text-faint absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          v-model="kw"
          class="input-base h-9 pl-8 pr-3 text-[12.5px]"
          placeholder="搜索用户名 / 昵称 / 邮箱，回车查询"
          @keyup.enter="search"
        />
      </div>
      <select v-model="admin.userQuery.role" class="input-base h-9 w-[104px] text-[12px]" @change="filterChanged">
        <option value="">全部角色</option>
        <option value="admin">管理员</option>
        <option value="user">创作者</option>
      </select>
      <select v-model="admin.userQuery.status" class="input-base h-9 w-[104px] text-[12px]" @change="filterChanged">
        <option value="">全部状态</option>
        <option value="1">正常</option>
        <option value="0">已停用</option>
      </select>
      <button class="btn-ghost h-9 px-3 text-[12.5px]" :disabled="admin.usersLoading" @click="search">
        <Search class="w-3.5 h-3.5" />查询
      </button>
      <button
        class="btn-ghost h-9 px-2.5"
        title="刷新"
        :disabled="admin.usersLoading"
        @click="admin.loadUsers()"
      >
        <RefreshCw class="w-4 h-4" :class="admin.usersLoading ? 'animate-spin' : ''" />
      </button>
      <span class="chip ml-auto">共 {{ admin.users?.total ?? 0 }} 个账号</span>
    </div>

    <!-- 表格 -->
    <div class="rounded-2xl border border-line/80 bg-ink-850/80 overflow-hidden">
      <div class="hidden lg:grid grid-cols-[minmax(0,1.6fr)_90px_88px_84px_78px_minmax(0,1fr)_132px] gap-2 px-4 py-2.5 border-b border-line/70 text-[11px] text-faint uppercase tracking-wide">
        <span>账号</span>
        <span>角色</span>
        <span>状态</span>
        <span class="text-right">积分</span>
        <span class="text-right">已消耗</span>
        <span class="pl-2">最近登录</span>
        <span class="text-right">操作</span>
      </div>

      <div v-if="admin.usersLoading && !admin.users" class="p-3 space-y-2">
        <div v-for="i in 6" :key="i" class="h-12 rounded-xl skeleton" />
      </div>

      <div class="divide-y divide-line/60">
        <div
          v-for="u in admin.users?.users ?? []"
          :key="u.id"
          class="grid grid-cols-1 lg:grid-cols-[minmax(0,1.6fr)_90px_88px_84px_78px_minmax(0,1fr)_132px] gap-2 px-4 py-2.5 items-center hover:bg-ink-800/60 transition-colors"
          :class="u.status === 1 ? '' : 'opacity-70'"
        >
          <button class="flex items-center gap-2.5 min-w-0 text-left" @click="openDetail(u)">
            <span
              class="w-8 h-8 rounded-lg grid place-items-center text-[12px] font-semibold shrink-0 border"
              :class="u.role === 'admin' ? 'bg-brand/15 border-brand/30 text-brand-soft' : 'bg-ink-750 border-line text-muted'"
            >
              {{ (u.nickname || u.username).slice(0, 1).toUpperCase() }}
            </span>
            <span class="min-w-0">
              <span class="block text-[12.5px] truncate">{{ u.nickname || u.username }}</span>
              <span class="block text-[10.5px] text-faint truncate">
                @{{ u.username }}<template v-if="u.email"> · {{ u.email }}</template>
              </span>
            </span>
          </button>

          <span class="chip w-fit" :class="u.role === 'admin' ? 'border-brand/40 text-brand-soft' : ''">
            {{ u.role === 'admin' ? '管理员' : '创作者' }}
          </span>

          <span
            class="w-fit text-[11px] px-2 py-0.5 rounded-full border"
            :class="u.status === 1 ? 'border-ok/30 bg-ok/10 text-ok' : 'border-bad/30 bg-bad/10 text-bad'"
          >
            {{ u.status === 1 ? '正常' : '已停用' }}
          </span>

          <span class="text-[12px] tabular-nums lg:text-right text-brand-soft">
            <span class="lg:hidden text-faint text-[10.5px] mr-1">积分</span>{{ u.points.toLocaleString() }}
          </span>
          <span class="text-[11.5px] tabular-nums lg:text-right text-faint">
            <span class="lg:hidden text-[10.5px] mr-1">已消耗</span>{{ u.spent_points }}
          </span>
          <span class="text-[11px] text-faint lg:pl-2">
            <span class="lg:hidden mr-1">最近登录</span>{{ fmt(u.last_login_at) }}
          </span>

          <div class="flex items-center gap-1 lg:justify-end">
            <button class="btn-icon" title="调整积分" :disabled="busy === u.id" @click="openPoints(u)">
              <Coins class="w-3.5 h-3.5" />
            </button>
            <button class="btn-icon" title="重置密码" :disabled="busy === u.id" @click="openPwd(u)">
              <KeyRound class="w-3.5 h-3.5" />
            </button>
            <button
              class="btn-icon"
              :title="u.role === 'admin' ? '取消管理员' : '设为管理员'"
              :disabled="busy === u.id"
              @click="toggleRole(u)"
            >
              <component :is="u.role === 'admin' ? ShieldOff : ShieldCheck" class="w-3.5 h-3.5" />
            </button>
            <button
              class="btn-icon"
              :title="u.status === 1 ? '停用账号' : '恢复账号'"
              :disabled="busy === u.id"
              @click="toggleStatus(u)"
            >
              <UserRound class="w-3.5 h-3.5" :class="u.status === 1 ? '' : 'text-ok'" />
            </button>
            <button
              class="btn-icon hover:text-bad hover:bg-bad/10"
              title="删除账号（级联删除项目与任务）"
              :disabled="busy === u.id"
              @click="removeUser(u)"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <p v-if="admin.users && !admin.users.users.length" class="px-4 py-12 text-center text-[12.5px] text-faint">
          没有符合条件的账号
        </p>
      </div>

      <!-- 分页 -->
      <div v-if="admin.users && admin.users.total > 0" class="flex items-center gap-2 px-4 py-2.5 border-t border-line/70">
        <span class="text-[11px] text-faint">
          第 {{ admin.userQuery.page }} / {{ admin.userTotalPages }} 页 · 每页 {{ admin.users.size }} 条
        </span>
        <div class="ml-auto flex items-center gap-1">
          <button class="btn-ghost h-8 px-2" :disabled="admin.userQuery.page <= 1" @click="goto(admin.userQuery.page - 1)">
            <ChevronLeft class="w-3.5 h-3.5" />
          </button>
          <button
            v-for="p in admin.userTotalPages"
            v-show="Math.abs(p - admin.userQuery.page) <= 1 || p === 1 || p === admin.userTotalPages"
            :key="p"
            class="w-8 h-8 rounded-lg text-[12px] border transition-colors"
            :class="p === admin.userQuery.page ? 'bg-brand/15 border-brand/40 text-txt' : 'border-line text-muted hover:text-txt'"
            @click="goto(p)"
          >
            {{ p }}
          </button>
          <button
            class="btn-ghost h-8 px-2"
            :disabled="admin.userQuery.page >= admin.userTotalPages"
            @click="goto(admin.userQuery.page + 1)"
          >
            <ChevronRight class="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- 调积分弹窗 -->
    <Teleport to="body">
      <div v-if="pointsModal.open" class="fixed inset-0 z-[95] grid place-items-center p-4 bg-black/70 backdrop-blur-sm">
        <div class="w-full max-w-[380px] rounded-2xl border border-line2 bg-ink-850 p-4 shadow-[0_30px_80px_-24px_rgba(0,0,0,.98)] animate-pop">
          <div class="flex items-center gap-2">
            <span class="w-8 h-8 rounded-lg bg-brand/15 border border-brand/30 grid place-items-center">
              <Coins class="w-4 h-4 text-brand-soft" />
            </span>
            <div class="min-w-0">
              <p class="text-[13px] font-medium">调整积分</p>
              <p class="text-[11px] text-faint truncate">
                @{{ pointsModal.user?.username }} · 当前 {{ pointsModal.user?.points.toLocaleString() }}
              </p>
            </div>
            <button class="ml-auto btn-icon" @click="pointsModal.open = false"><X class="w-4 h-4" /></button>
          </div>

          <div class="mt-3 grid grid-cols-4 gap-1.5">
            <button
              v-for="v in [100, 500, 1000, -100]"
              :key="v"
              class="h-8 rounded-lg border text-[11.5px] transition-colors"
              :class="Number(pointsModal.delta) === v ? 'bg-brand/15 border-brand/40 text-txt' : 'border-line text-muted hover:text-txt'"
              @click="pointsModal.delta = v"
            >
              {{ v > 0 ? '+' : '' }}{{ v }}
            </button>
          </div>

          <label class="block mt-3">
            <span class="text-[11px] text-faint">变动数量（正数充值 / 负数扣减）</span>
            <input v-model.number="pointsModal.delta" type="number" class="input-base h-9 px-3 mt-1 text-[13px]" />
          </label>
          <label class="block mt-2.5">
            <span class="text-[11px] text-faint">备注（写进流水，便于对账）</span>
            <input v-model="pointsModal.reason" class="input-base h-9 px-3 mt-1 text-[13px]" placeholder="运营补偿" />
          </label>

          <div class="mt-4 flex gap-2">
            <button class="btn-ghost flex-1 h-9 text-[12.5px]" @click="pointsModal.open = false">取消</button>
            <button class="btn-primary flex-1 h-9 text-[12.5px]" :disabled="busy === 'points'" @click="submitPoints">
              确认调整
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 重置密码弹窗 -->
    <Teleport to="body">
      <div v-if="pwdModal.open" class="fixed inset-0 z-[95] grid place-items-center p-4 bg-black/70 backdrop-blur-sm">
        <div class="w-full max-w-[360px] rounded-2xl border border-line2 bg-ink-850 p-4 shadow-[0_30px_80px_-24px_rgba(0,0,0,.98)] animate-pop">
          <div class="flex items-center gap-2">
            <span class="w-8 h-8 rounded-lg bg-aqua/10 border border-aqua/30 grid place-items-center">
              <KeyRound class="w-4 h-4 text-aqua" />
            </span>
            <div class="min-w-0">
              <p class="text-[13px] font-medium">重置密码</p>
              <p class="text-[11px] text-faint truncate">@{{ pwdModal.user?.username }}</p>
            </div>
            <button class="ml-auto btn-icon" @click="pwdModal.open = false"><X class="w-4 h-4" /></button>
          </div>
          <label class="block mt-3">
            <span class="text-[11px] text-faint">新密码（6–64 位）</span>
            <input v-model="pwdModal.password" type="text" class="input-base h-9 px-3 mt-1 text-[13px]" placeholder="例如 Temp@123456" />
          </label>
          <div class="mt-4 flex gap-2">
            <button class="btn-ghost flex-1 h-9 text-[12.5px]" @click="pwdModal.open = false">取消</button>
            <button class="btn-primary flex-1 h-9 text-[12.5px]" :disabled="busy === 'pwd'" @click="submitPwd">
              重置
            </button>
          </div>
        </div>
      </div>
    </Teleport>

    <!-- 用户详情抽屉 -->
    <Teleport to="body">
      <div v-if="admin.detail" class="fixed inset-0 z-[92] flex justify-end bg-black/60" @click.self="admin.detail = null">
        <div class="w-full sm:w-[440px] h-full bg-ink-900 border-l border-line2 overflow-y-auto animate-pop">
          <div class="sticky top-0 z-10 flex items-center gap-2 px-4 h-14 border-b border-line/80 bg-ink-900/95">
            <UserRound class="w-4 h-4 text-brand-soft" />
            <p class="text-[13px] font-medium truncate">账号详情</p>
            <button class="ml-auto btn-icon" @click="admin.detail = null"><X class="w-4 h-4" /></button>
          </div>

          <div v-if="admin.detailLoading" class="p-4 space-y-2">
            <div v-for="i in 5" :key="i" class="h-12 rounded-xl skeleton" />
          </div>

          <div v-else class="p-4 space-y-4">
            <div class="rounded-2xl border border-line/80 bg-ink-850 p-3.5">
              <div class="flex items-center gap-2.5">
                <span class="w-10 h-10 rounded-xl bg-brand-grad grid place-items-center text-[15px] font-semibold text-white">
                  {{ (admin.detail.user.nickname || admin.detail.user.username).slice(0, 1).toUpperCase() }}
                </span>
                <div class="min-w-0">
                  <p class="text-[13.5px] font-medium truncate">{{ admin.detail.user.nickname || admin.detail.user.username }}</p>
                  <p class="text-[11px] text-faint truncate">@{{ admin.detail.user.username }} · {{ admin.detail.user.id }}</p>
                </div>
              </div>
              <div class="mt-3 grid grid-cols-3 gap-2 text-center">
                <div class="rounded-xl bg-ink-800 border border-line/70 py-2">
                  <p class="text-[15px] font-semibold tabular-nums text-brand-soft">{{ admin.detail.user.points.toLocaleString() }}</p>
                  <p class="text-[10px] text-faint">积分余额</p>
                </div>
                <div class="rounded-xl bg-ink-800 border border-line/70 py-2">
                  <p class="text-[15px] font-semibold tabular-nums">{{ admin.detail.user.project_count }}</p>
                  <p class="text-[10px] text-faint">项目</p>
                </div>
                <div class="rounded-xl bg-ink-800 border border-line/70 py-2">
                  <p class="text-[15px] font-semibold tabular-nums">{{ admin.detail.user.job_count }}</p>
                  <p class="text-[10px] text-faint">任务</p>
                </div>
              </div>
              <div class="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                <p class="text-faint">累计消耗 <span class="text-aqua tabular-nums">{{ admin.detail.user.spent_points }}</span></p>
                <p class="text-faint">累计充值 <span class="text-ok tabular-nums">{{ admin.detail.user.recharged_points }}</span></p>
                <p class="text-faint">注册于 <span class="text-muted">{{ fmt(admin.detail.user.created_at) }}</span></p>
                <p class="text-faint">最近登录 <span class="text-muted">{{ fmt(admin.detail.user.last_login_at) }}</span></p>
              </div>
            </div>

            <div class="rounded-2xl border border-line/80 bg-ink-850 p-3.5 space-y-2">
              <p class="section-title">基本资料</p>
              <label class="block">
                <span class="text-[11px] text-faint">昵称</span>
                <input v-model="editForm.nickname" class="input-base h-9 px-3 mt-1 text-[13px]" placeholder="昵称" />
              </label>
              <label class="block">
                <span class="text-[11px] text-faint">邮箱</span>
                <input v-model="editForm.email" class="input-base h-9 px-3 mt-1 text-[13px]" placeholder="选填" />
              </label>
              <button class="btn-primary w-full h-9 text-[12.5px]" :disabled="editForm.saving" @click="saveProfile">
                保存资料
              </button>
            </div>

            <div class="rounded-2xl border border-line/80 bg-ink-850 p-3.5">
              <p class="section-title">最近积分流水</p>
              <div class="mt-2 space-y-1.5">
                <div v-for="l in admin.detail.logs" :key="l.id" class="flex items-center gap-2 text-[11.5px]">
                  <span class="chip">{{ l.kind }}</span>
                  <span class="truncate min-w-0 flex-1">{{ l.reason || '—' }}</span>
                  <span class="tabular-nums shrink-0" :class="l.delta > 0 ? 'text-ok' : 'text-aqua'">
                    {{ l.delta > 0 ? '+' : '' }}{{ l.delta }}
                  </span>
                </div>
                <p v-if="!admin.detail.logs.length" class="text-[11.5px] text-faint py-2">暂无流水</p>
              </div>
            </div>

            <div class="rounded-2xl border border-line/80 bg-ink-850 p-3.5">
              <p class="section-title">最近任务</p>
              <div class="mt-2 space-y-1.5">
                <div v-for="j in admin.detail.jobs" :key="j.id" class="flex items-center gap-2 text-[11.5px]">
                  <span class="chip">{{ j.task_type }}</span>
                  <span class="truncate min-w-0 flex-1 text-muted">{{ j.prompt || j.model_id }}</span>
                  <span
                    class="shrink-0"
                    :class="j.status === 'succeeded' ? 'text-ok' : j.status === 'failed' ? 'text-bad' : 'text-faint'"
                  >
                    {{ j.status }}
                  </span>
                </div>
                <p v-if="!admin.detail.jobs.length" class="text-[11.5px] text-faint py-2">暂无任务</p>
              </div>
            </div>

            <div class="flex gap-2">
              <button class="btn-ghost flex-1 h-9 text-[12.5px]" @click="openPoints(admin.detail.user)">调整积分</button>
              <button class="btn-ghost flex-1 h-9 text-[12.5px]" @click="openPwd(admin.detail.user)">重置密码</button>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
