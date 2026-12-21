<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import {
  AlertCircle,
  Coins,
  Globe2,
  Package,
  Plus,
  RefreshCw,
  Save,
  Server,
  ShieldCheck,
  Trash2,
} from 'lucide-vue-next'
import { useAdminStore } from '@/stores/admin'
import { useAuthStore } from '@/stores/auth'
import { useUiStore } from '@/stores/ui'
import { api } from '@/api'
import type { AppSettings } from '@/types'

const admin = useAdminStore()
const auth = useAuthStore()
const ui = useUiStore()

const form = reactive<AppSettings>({
  site_name: '',
  announcement: '',
  signup_bonus_points: 300,
  token_ttl_hours: 168,
  register_enabled: true,
  packages: [],
})
const saving = ref(false)
const dirty = ref(false)

function fill() {
  const s = admin.settings
  if (!s) return
  form.site_name = s.site_name
  form.announcement = s.announcement
  form.signup_bonus_points = s.signup_bonus_points
  form.token_ttl_hours = s.token_ttl_hours
  form.register_enabled = s.register_enabled
  form.packages = s.packages.map((p) => ({ ...p }))
  dirty.value = false
}

const ttlDays = computed(() => Math.round((Number(form.token_ttl_hours) || 0) / 24))

function addPackage() {
  if (form.packages.length >= 8) return ui.err('最多 8 档套餐')
  const i = form.packages.length + 1
  form.packages.push({ id: `plan${i}`, name: `套餐 ${i}`, points: 1000, price: 9.9, tag: '', desc: '' })
  dirty.value = true
}

function removePackage(idx: number) {
  if (form.packages.length <= 1) return ui.err('至少保留 1 档套餐')
  form.packages.splice(idx, 1)
  dirty.value = true
}

async function save() {
  if (!form.site_name.trim()) return ui.err('站点名称不能为空')
  for (const p of form.packages) {
    if (!p.id.trim() || !p.name.trim()) return ui.err('套餐 ID 与名称不能为空')
    if (Number(p.points) <= 0) return ui.err(`套餐「${p.name}」积分必须大于 0`)
    if (Number(p.price) < 0) return ui.err(`套餐「${p.name}」价格不能为负`)
  }
  saving.value = true
  try {
    const r = await api.adminSaveSettings({
      site_name: form.site_name.trim(),
      announcement: form.announcement,
      signup_bonus_points: Math.round(Number(form.signup_bonus_points) || 0),
      token_ttl_hours: Math.round(Number(form.token_ttl_hours) || 168),
      register_enabled: form.register_enabled,
      packages: form.packages.map((p) => ({
        ...p,
        id: p.id.trim(),
        name: p.name.trim(),
        points: Math.round(Number(p.points) || 0),
        price: Number(p.price) || 0,
      })),
    })
    admin.settings = r.settings
    fill()
    ui.ok('配置已保存', '新配置立即生效')
    // 套餐 / 公告 / 注册开关都会下发前端，保存后立即刷新本地缓存
    auth.packages = []
    ui.loadSite()
  } catch (e) {
    ui.err('保存失败', (e as Error).message)
  } finally {
    saving.value = false
  }
}

async function reload() {
  try {
    await admin.loadSettings()
    fill()
    ui.ok('已重新载入配置')
  } catch (e) {
    ui.err('载入失败', (e as Error).message)
  }
}

onMounted(async () => {
  try {
    if (!admin.settings) await admin.loadSettings()
    fill()
  } catch (e) {
    ui.err('加载配置失败', (e as Error).message)
  }
})
</script>

<template>
  <div class="space-y-3">
    <div class="rounded-2xl border border-line/80 bg-ink-850/80 p-3 flex flex-wrap items-center gap-2">
      <ShieldCheck class="w-4 h-4 text-brand-soft" />
      <p class="text-[13px] font-medium">系统配置</p>
      <span class="chip">写入 ai_settings 表 · 立即生效</span>
      <div class="ml-auto flex items-center gap-1.5">
        <button class="btn-ghost h-9 px-2.5" :disabled="admin.settingsLoading" title="重新载入" @click="reload">
          <RefreshCw class="w-4 h-4" :class="admin.settingsLoading ? 'animate-spin' : ''" />
        </button>
        <button class="btn-primary h-9 px-3.5 text-[12.5px]" :disabled="saving" @click="save">
          <Save class="w-3.5 h-3.5" />保存配置
        </button>
      </div>
    </div>

    <div v-if="!admin.settings" class="grid lg:grid-cols-2 gap-3">
      <div v-for="i in 4" :key="i" class="h-40 rounded-2xl skeleton" />
    </div>

    <div v-else class="grid lg:grid-cols-2 gap-3">
      <!-- 站点 -->
      <section class="rounded-2xl border border-line/80 bg-ink-850/80 p-4 space-y-3">
        <div class="flex items-center gap-2">
          <Globe2 class="w-4 h-4 text-aqua" />
          <p class="text-[13px] font-medium">站点信息</p>
        </div>
        <label class="block">
          <span class="text-[11px] text-faint">站点名称（1–60 字）</span>
          <input v-model="form.site_name" class="input-base h-9 px-3 mt-1 text-[13px]" maxlength="60" @input="dirty = true" />
        </label>
        <label class="block">
          <span class="text-[11px] text-faint">首页公告（≤500 字，留空则不显示）</span>
          <textarea
            v-model="form.announcement"
            rows="3"
            maxlength="500"
            class="input-base px-3 py-2 mt-1 text-[12.5px] resize-y"
            placeholder="例如：本周上新「漫剧分镜」模板，欢迎试用"
            @input="dirty = true"
          />
        </label>
        <div class="flex items-center justify-between rounded-xl bg-ink-800 border border-line/70 px-3 py-2">
          <div>
            <p class="text-[12.5px]">开放注册</p>
            <p class="text-[10.5px] text-faint">关闭后注册接口直接 403，仅管理员可开号</p>
          </div>
          <button
            class="relative w-11 h-6 rounded-full transition-colors shrink-0"
            :class="form.register_enabled ? 'bg-brand' : 'bg-ink-600'"
            role="switch"
            :aria-checked="form.register_enabled"
            :aria-label="form.register_enabled ? '开放注册：已开启' : '开放注册：已关闭'"
            @click="form.register_enabled = !form.register_enabled; dirty = true"
          >
            <span
              class="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all"
              :class="form.register_enabled ? 'left-[22px]' : 'left-0.5'"
            />
          </button>
        </div>
      </section>

      <!-- 账号与积分策略 -->
      <section class="rounded-2xl border border-line/80 bg-ink-850/80 p-4 space-y-3">
        <div class="flex items-center gap-2">
          <Coins class="w-4 h-4 text-warn" />
          <p class="text-[13px] font-medium">账号与积分策略</p>
        </div>
        <label class="block">
          <span class="text-[11px] text-faint">注册赠送积分（0–1,000,000）</span>
          <input
            v-model.number="form.signup_bonus_points"
            type="number"
            min="0"
            max="1000000"
            class="input-base h-9 px-3 mt-1 text-[13px] tabular-nums"
            @input="dirty = true"
          />
        </label>
        <label class="block">
          <span class="text-[11px] text-faint">登录有效期（小时，1–8760）· 约 {{ ttlDays }} 天</span>
          <input
            v-model.number="form.token_ttl_hours"
            type="number"
            min="1"
            max="8760"
            class="input-base h-9 px-3 mt-1 text-[13px] tabular-nums"
            @input="dirty = true"
          />
        </label>
        <p class="text-[10.5px] text-faint leading-relaxed">
          改有效期只影响之后新签发的令牌；已登录用户仍按原有效期失效。
        </p>
        <div class="rounded-xl bg-ink-800 border border-line/70 px-3 py-2 text-[11px] text-faint leading-relaxed">
          1 积分 = 0.01 元。任务提交时按模型单价预扣，失败自动退还；后台调整会记入流水并实时推送前端余额。
        </div>
      </section>

      <!-- 充值套餐 -->
      <section class="lg:col-span-2 rounded-2xl border border-line/80 bg-ink-850/80 p-4">
        <div class="flex items-center gap-2">
          <Package class="w-4 h-4 text-brand-soft" />
          <p class="text-[13px] font-medium">充值套餐</p>
          <span class="chip">{{ form.packages.length }} / 8 档</span>
          <button class="ml-auto btn-ghost h-8 px-2.5 text-[12px]" @click="addPackage">
            <Plus class="w-3.5 h-3.5" />新增套餐
          </button>
        </div>

        <div class="mt-3 space-y-2">
          <div
            v-for="(p, i) in form.packages"
            :key="i"
            class="grid grid-cols-2 md:grid-cols-[86px_minmax(0,1fr)_92px_84px_minmax(0,1.1fr)_minmax(0,1fr)_32px] gap-2 items-end rounded-xl border border-line/70 bg-ink-800/70 p-2.5"
          >
            <label class="block">
              <span class="text-[10px] text-faint">ID</span>
              <input v-model="p.id" class="input-base h-8 px-2 mt-0.5 text-[12px]" maxlength="24" @input="dirty = true" />
            </label>
            <label class="block">
              <span class="text-[10px] text-faint">名称</span>
              <input v-model="p.name" class="input-base h-8 px-2 mt-0.5 text-[12px]" maxlength="20" @input="dirty = true" />
            </label>
            <label class="block">
              <span class="text-[10px] text-faint">积分</span>
              <input v-model.number="p.points" type="number" class="input-base h-8 px-2 mt-0.5 text-[12px] tabular-nums" @input="dirty = true" />
            </label>
            <label class="block">
              <span class="text-[10px] text-faint">价格（元）</span>
              <input v-model.number="p.price" type="number" step="0.01" class="input-base h-8 px-2 mt-0.5 text-[12px] tabular-nums" @input="dirty = true" />
            </label>
            <label class="block">
              <span class="text-[10px] text-faint">角标</span>
              <input v-model="p.tag" class="input-base h-8 px-2 mt-0.5 text-[12px]" maxlength="12" @input="dirty = true" />
            </label>
            <label class="block">
              <span class="text-[10px] text-faint">说明</span>
              <input v-model="p.desc" class="input-base h-8 px-2 mt-0.5 text-[12px]" maxlength="40" @input="dirty = true" />
            </label>
            <button class="btn-icon h-8 w-8 hover:text-bad hover:bg-bad/10" title="删除该套餐" @click="removePackage(i)">
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      <!-- 运行环境（只读） -->
      <section class="lg:col-span-2 rounded-2xl border border-line/80 bg-ink-850/80 p-4">
        <div class="flex items-center gap-2">
          <Server class="w-4 h-4 text-muted" />
          <p class="text-[13px] font-medium">运行环境（只读）</p>
          <span class="chip">改这些要编辑 backend/.env 并重启</span>
        </div>

        <div class="mt-3 grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-[11.5px]">
          <div class="rounded-xl bg-ink-800 border border-line/70 px-3 py-2">
            <p class="text-[10px] text-faint">服务端口</p>
            <p class="tabular-nums">{{ admin.env?.app_port }}</p>
          </div>
          <div class="rounded-xl bg-ink-800 border border-line/70 px-3 py-2 min-w-0">
            <p class="text-[10px] text-faint">对外地址</p>
            <p class="truncate">{{ admin.env?.public_base }}</p>
          </div>
          <div class="rounded-xl bg-ink-800 border border-line/70 px-3 py-2">
            <p class="text-[10px] text-faint">运行模式</p>
            <p>{{ admin.env?.go_env }} · {{ admin.env?.mock_enabled ? '模拟出图已开' : '真实厂商优先' }}</p>
          </div>
          <div class="rounded-xl bg-ink-800 border border-line/70 px-3 py-2">
            <p class="text-[10px] text-faint">令牌密钥</p>
            <p class="tabular-nums">{{ admin.env?.auth_secret }}</p>
          </div>
        </div>
        <p class="mt-2 text-[10.5px] text-faint truncate">存储目录：{{ admin.env?.storage_dir }}</p>

        <div class="mt-3 space-y-1.5">
          <p class="section-title">三方模型配置状态</p>
          <div
            v-for="p in admin.env?.provider_status ?? []"
            :key="p.provider"
            class="flex items-start gap-2 rounded-xl border border-line/70 bg-ink-800/70 px-3 py-2"
          >
            <span
              class="mt-1 w-1.5 h-1.5 rounded-full shrink-0"
              :class="p.ready ? 'bg-ok' : 'bg-warn'"
            />
            <div class="min-w-0">
              <p class="text-[12px] font-medium">{{ p.provider }}</p>
              <p class="text-[10.5px] text-faint break-words">{{ p.detail }}</p>
            </div>
            <span class="ml-auto chip shrink-0" :class="p.ready ? 'border-ok/30 text-ok' : 'border-warn/30 text-warn'">
              {{ p.ready ? '就绪' : '未配置' }}
            </span>
          </div>
        </div>

        <p class="mt-2.5 flex items-start gap-1.5 text-[10.5px] text-warn">
          <AlertCircle class="w-3.5 h-3.5 mt-0.5 shrink-0" />
          三方 Key 只从 backend/.env 读取，不落库、不下发前端；本页只展示是否已配置。
        </p>
      </section>
    </div>

    <div v-if="dirty" class="sticky bottom-3 flex items-center gap-2 rounded-xl border border-warn/30 bg-ink-850 px-3 py-2">
      <span class="text-[11.5px] text-warn">有未保存的修改</span>
      <button class="ml-auto btn-primary h-8 px-3 text-[12px]" :disabled="saving" @click="save">
        <Save class="w-3.5 h-3.5" />保存并生效
      </button>
    </div>
  </div>
</template>
