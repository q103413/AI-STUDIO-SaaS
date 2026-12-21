<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { Boxes, Check, RefreshCw, Save, X } from 'lucide-vue-next'
import { useAdminStore } from '@/stores/admin'
import { useUiStore } from '@/stores/ui'
import { api } from '@/api'
import type { AIModel } from '@/types'

const admin = useAdminStore()
const ui = useUiStore()

/** 每行的草稿值：只有点保存才提交，避免每次输入都打接口 */
const drafts = reactive<Record<string, { display_name: string; description: string; cost_per_unit: number; sort_order: number }>>({})
const busy = ref('')

function setDraft(m: AIModel) {
  drafts[m.id] = {
    display_name: m.display_name,
    description: m.description,
    cost_per_unit: m.cost_per_unit,
    sort_order: m.sort_order,
  }
}

// 模型列表到达后初始化草稿（在渲染前完成，避免渲染期改响应式对象）
watch(
  () => admin.models,
  (list) => {
    for (const m of list) if (!drafts[m.id]) setDraft(m)
  },
  { immediate: true },
)

const PROVIDER_LABEL: Record<string, string> = {
  mock: '本地模拟',
  openai: 'OpenAI 兼容',
  ark: '火山方舟',
  kling: '可灵',
  comfyui: 'ComfyUI',
  llm: '大语言模型',
}

async function saveModel(m: AIModel) {
  const d = drafts[m.id]
  if (!d) return
  if (!d.display_name.trim()) return ui.err('模型名称不能为空')
  busy.value = m.id
  try {
    const r = await api.adminPatchModel(m.id, {
      display_name: d.display_name.trim(),
      description: d.description,
      cost_per_unit: Number(d.cost_per_unit) || 0,
      sort_order: Number(d.sort_order) || 0,
    })
    const idx = admin.models.findIndex((x) => x.id === m.id)
    if (idx >= 0) admin.models[idx] = r.model
    setDraft(r.model)
    ui.ok('已保存', r.model.display_name)
  } catch (e) {
    ui.err('保存失败', (e as Error).message)
  } finally {
    busy.value = ''
  }
}

async function toggleEnabled(m: AIModel) {
  busy.value = m.id
  try {
    const r = await api.adminPatchModel(m.id, { enabled: m.enabled !== true })
    const idx = admin.models.findIndex((x) => x.id === m.id)
    if (idx >= 0) admin.models[idx] = r.model
    ui.ok(r.model.enabled ? '已启用' : '已停用', r.model.display_name)
  } catch (e) {
    ui.err('操作失败', (e as Error).message)
  } finally {
    busy.value = ''
  }
}

function resetDraft(m: AIModel) {
  setDraft(m)
}

onMounted(() => {
  admin.loadModels().catch((e) => ui.err('加载模型失败', (e as Error).message))
})
</script>

<template>
  <div class="space-y-3">
    <div class="rounded-2xl border border-line/80 bg-ink-850/80 p-3 flex flex-wrap items-center gap-2">
      <Boxes class="w-4 h-4 text-brand-soft" />
      <p class="text-[13px] font-medium">模型与定价</p>
      <span class="chip">改完点行内保存 · 重启不会被种子覆盖</span>
      <button class="ml-auto btn-ghost h-9 px-3 text-[12.5px]" :disabled="admin.modelsLoading" @click="admin.loadModels()">
        <RefreshCw class="w-3.5 h-3.5" :class="admin.modelsLoading ? 'animate-spin' : ''" />
        刷新
      </button>
    </div>

    <div v-if="admin.modelsLoading && !admin.models.length" class="space-y-2">
      <div v-for="i in 5" :key="i" class="h-24 rounded-2xl skeleton" />
    </div>

    <div class="space-y-2.5">
      <div
        v-for="m in admin.models"
        :key="m.id"
        class="rounded-2xl border bg-ink-850/80 p-3.5 transition-colors"
        :class="m.enabled ? 'border-line/80' : 'border-line/60 opacity-75'"
      >
        <div class="flex flex-wrap items-center gap-2">
          <span
            class="w-8 h-8 rounded-lg border grid place-items-center text-[11px] font-semibold shrink-0"
            :class="m.enabled ? 'bg-brand/15 border-brand/30 text-brand-soft' : 'bg-ink-750 border-line text-faint'"
          >
            {{ m.task_type === 'video' ? 'V' : m.task_type === 'doc' ? 'D' : 'I' }}
          </span>
          <div class="min-w-0">
            <p class="text-[13px] font-medium truncate">{{ m.display_name }}</p>
            <p class="text-[10.5px] text-faint truncate">
              {{ m.id }} · {{ PROVIDER_LABEL[m.provider] ?? m.provider }} · {{ m.task_type }}
            </p>
          </div>

          <div class="flex items-center gap-1.5 ml-auto flex-wrap">
            <span class="chip" :class="m.provider_ready ? 'border-ok/30 text-ok' : 'border-warn/30 text-warn'">
              {{ m.provider_ready ? '厂商就绪' : '缺 Key' }}
            </span>
            <span class="chip">{{ m.points_cost }} 积分/次</span>
            <button
              class="h-7 px-2.5 rounded-lg border text-[11.5px] transition-colors"
              :class="m.enabled ? 'border-ok/30 bg-ok/10 text-ok' : 'border-line bg-ink-750 text-faint'"
              :disabled="busy === m.id"
              @click="toggleEnabled(m)"
            >
              {{ m.enabled ? '已启用' : '已停用' }}
            </button>
          </div>
        </div>

        <div
          v-if="drafts[m.id]"
          class="mt-2.5 grid grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_88px_76px_auto] gap-2 items-end"
        >
          <label class="block">
            <span class="text-[10.5px] text-faint">展示名称</span>
            <input v-model="drafts[m.id].display_name" class="input-base h-8 px-2.5 mt-0.5 text-[12px]" maxlength="60" />
          </label>
          <label class="block">
            <span class="text-[10.5px] text-faint">描述</span>
            <input v-model="drafts[m.id].description" class="input-base h-8 px-2.5 mt-0.5 text-[12px]" maxlength="200" />
          </label>
          <label class="block">
            <span class="text-[10.5px] text-faint">单价（元）</span>
            <input
              v-model.number="drafts[m.id].cost_per_unit"
              type="number"
              step="0.01"
              min="0"
              class="input-base h-8 px-2.5 mt-0.5 text-[12px] tabular-nums"
            />
          </label>
          <label class="block">
            <span class="text-[10.5px] text-faint">排序</span>
            <input v-model.number="drafts[m.id].sort_order" type="number" class="input-base h-8 px-2.5 mt-0.5 text-[12px] tabular-nums" />
          </label>
          <div class="flex items-center gap-1.5">
            <button class="btn-primary h-8 px-3 text-[12px]" :disabled="busy === m.id" @click="saveModel(m)">
              <Save class="w-3.5 h-3.5" />保存
            </button>
            <button class="btn-ghost h-8 px-2" title="撤回修改" @click="resetDraft(m)">
              <X class="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <p
          v-if="drafts[m.id] && (drafts[m.id].display_name !== m.display_name || Number(drafts[m.id].cost_per_unit) !== m.cost_per_unit)"
          class="mt-1.5 text-[10.5px] text-warn flex items-center gap-1"
        >
          <Check class="w-3 h-3" /> 有未保存的修改
        </p>
      </div>
    </div>
  </div>
</template>
