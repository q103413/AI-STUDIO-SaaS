<script setup lang="ts">
import {visiting} from '@/api/experience'

import { computed, ref } from 'vue'
import { FileText, Image as ImageIcon, KeyRound, Search, Video } from 'lucide-vue-next'
import { useWorkbenchStore, PROVIDER_LABEL } from '@/stores/workbench'
import type { AIModel } from '@/types'

const store = useWorkbenchStore()
const keyword = ref('')

const filtered = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return [...store.groupedModels].sort((a,b)=>Number(b.provider==='mock')-Number(a.provider==='mock'))
  return store.groupedModels
    .map((g) => ({
      ...g,
      models: g.models.filter(
        (m) =>
          m.display_name.toLowerCase().includes(kw) ||
          m.provider.toLowerCase().includes(kw) ||
          m.description.toLowerCase().includes(kw),
      ),
    }))
    .filter((g) => g.models.length)
})

function switchType(type: string) {
  keyword.value=''
  const list=store.models.filter(m=>m.task_type===type)
  const chosen=list.find(m=>m.provider==='mock')??list.find(m=>m.provider_ready)??list[0]
  if(chosen) pick(chosen)
}
function pick(m: AIModel) {
  store.taskFilter='all'
  store.selectedModelId = m.id
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between">
      <span class="section-title">选择模型</span>
      <span class="text-[11px] text-faint">{{ store.models.length }} 个已启用</span>
    </div>

    <div class="flex gap-1">
      <button v-for="(name,type) in {image:'图像',video:'视频',doc:'文档'}" :key="type"
        class="flex-1 rounded-lg py-1.5 text-xs" :class="store.selectedModel?.task_type===type?'bg-brand/20 text-brand-soft':'text-muted bg-ink-800 hover:text-white'"
        @click="switchType(type)">{{name}}</button>
    </div>
    <div class="relative">
      <Search class="w-3.5 h-3.5 text-faint absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        v-model="keyword"
        placeholder="搜索模型 / 厂商"
        class="input-base h-9 pl-8 pr-3 text-[13px]"
      />
    </div>

    <p class="text-xs text-brand-soft truncate">当前 · {{store.selectedModel?.display_name || '加载中'}}</p>
    <div class="max-h-[32vh] overflow-y-auto pr-1 flex flex-col gap-3">
      <div v-if="store.loading.models" class="flex flex-col gap-2">
        <div v-for="i in 3" :key="i" class="h-14 rounded-xl skeleton" />
      </div>

      <div v-for="group in filtered" :key="group.provider" class="flex flex-col gap-1.5">
        <div class="flex items-center gap-1.5 px-1">
          <span class="text-[10px] tracking-wider text-faint uppercase">{{ group.label }}</span>
          <span class="h-px flex-1 bg-line/60" />
        </div>

        <button
          v-for="m in group.models"
          :key="m.id"
          class="group relative text-left rounded-xl border px-3 py-2.5 transition-all duration-150"
          :class="
            store.selectedModelId === m.id
              ? 'border-brand/60 bg-brand/10 shadow-[0_0_0_1px_rgba(124,92,255,.25)]'
              : 'border-line/80 bg-ink-800/60 hover:border-line2 hover:bg-ink-750/70'
          "
          @click="pick(m)"
        >
          <div class="flex items-center gap-2">
            <component
              :is="m.task_type === 'video' ? Video : m.task_type === 'doc' ? FileText : ImageIcon"
              class="w-3.5 h-3.5 shrink-0"
              :class="m.task_type === 'video' ? 'text-aqua' : m.task_type === 'doc' ? 'text-ok' : 'text-brand-soft'"
            />
            <span class="text-[13px] font-medium truncate">{{ m.display_name }}</span>
            <span
              v-if="!m.provider_ready"
              class="ml-auto flex items-center gap-1 text-[10px] text-warn shrink-0"
              title="该厂商 Key 未配置，提交会失败"
            >
              <KeyRound class="w-3 h-3" />未配 Key
            </span>
            <span
              v-else-if="m.provider === 'mock'"
              class="ml-auto text-[10px] text-faint shrink-0"
            >免 Key</span>
          </div>
          <p class="text-[11px] text-faint mt-1 line-clamp-2 leading-relaxed">{{ visiting?({image:'选图裁切与滤镜预览',video:'3D 粒子轨道 · 逐帧生成',doc:'主题拆分与提纲模板'})[m.task_type]:m.provider==='mock' ? ({image:'生成抽象色彩图，体验图片创作流程',video:'合成测试短片与封面，体验视频流程',doc:'根据主题套用本地文档模板'})[m.task_type]:m.description}}</p>
          <div class="flex items-center gap-1.5 mt-1.5 flex-wrap">
            <span class="chip">{{ m.task_type === 'video' ? '视频' : m.task_type === 'doc' ? '文档' : '图像' }}</span>
            <span v-for="mode in m.capabilities.modes.slice(0, 3)" :key="mode" class="chip">{{ mode }}</span>
            <span v-if="m.capabilities.max_ref_images > 0 && m.task_type !== 'doc'" class="chip">
              参考图 ×{{ m.capabilities.max_ref_images }}
            </span>
          </div>
        </button>
      </div>
    </div>
  </div>
</template>
