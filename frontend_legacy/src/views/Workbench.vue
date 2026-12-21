<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue'
import { useWorkbenchStore } from '@/stores/workbench'
import { useSSEStore } from '@/stores/sse'
import { api } from '@/api'
import DynamicParamForm from '@/components/DynamicParamForm.vue'
import JobCard from '@/components/JobCard.vue'
import AssetPanel from '@/components/AssetPanel.vue'
import type { AIAsset } from '@/types'

const store = useWorkbenchStore()
const sse = useSSEStore()

// 提示词
const prompt = ref('')
// 动态参数值
const params = reactive<Record<string, any>>({})
// 参考图（拖拽填入的 URL）
const refImages = ref<string[]>([])
// 提交中标记
const submitting = ref(false)

onMounted(async () => {
  await store.loadModels()
  await store.loadProjects()
  await store.loadJobs()
  await store.loadAssets()

  // 建立 SSE 连接，局部更新任务
  sse.connect((e) => {
    store.applySSE(e)
  })
})

// 切换模型时重置参数为该模型默认值
watch(
  () => store.selectedModelId,
  (id) => {
    const m = store.models.find((m) => m.id === id)
    const next: Record<string, any> = {}
    m?.capabilities?.params.forEach((p) => {
      if (p.default !== undefined) next[p.key] = p.default
    })
    Object.keys(params).forEach((k) => delete params[k])
    Object.assign(params, next)
  },
)

async function submit() {
  if (!prompt.value.trim() || !store.currentProjectId || !store.selectedModelId) return
  submitting.value = true
  try {
    await api.submitJob({
      project_id: store.currentProjectId,
      model_id: store.selectedModelId,
      prompt: prompt.value,
      params: { ...params },
      ref_images: refImages.value,
    })
    prompt.value = ''
    await store.loadJobs()
  } catch (e: any) {
    console.error('提交失败', e)
    alert('提交失败: ' + e.message)
  } finally {
    submitting.value = false
  }
}

async function createProject() {
  const title = prompt('输入新项目名称')
  if (!title) return
  await store.createProject(title)
  await store.loadJobs()
  await store.loadAssets()
}

function onDropRef(e: DragEvent) {
  const url = e.dataTransfer?.getData('text/plain')
  if (url && !refImages.value.includes(url)) {
    refImages.value.push(url)
  }
}

function removeRef(i: number) {
  refImages.value.splice(i, 1)
}

function handleUpdated() {
  store.loadJobs()
}

function setAsFrame(url: string) {
  if (!refImages.value.includes(url)) refImages.value.push(url)
}
</script>

<template>
  <div class="h-screen w-screen flex bg-studio-bg text-studio-text overflow-hidden">
    <!-- 左栏：模式切换 + 模型选择 + 参数 -->
    <aside class="w-72 shrink-0 border-r border-studio-border bg-studio-panel flex flex-col">
      <div class="px-4 py-3 border-b border-studio-border">
        <h1 class="text-base font-semibold flex items-center gap-2">
          <span class="w-2 h-2 rounded-full bg-gradient-to-r from-studio-accent to-studio-accent2"></span>
          AI Studio
        </h1>
        <p class="text-[11px] text-studio-muted mt-0.5">图片 / 视频生成工作台</p>
      </div>

      <!-- 模式切换 -->
      <div class="p-3 border-b border-studio-border">
        <div class="flex rounded-lg bg-studio-panel2 p-1">
          <button
            class="flex-1 py-1.5 text-xs rounded-md transition-colors"
            :class="store.mode === 'free' ? 'bg-studio-accent/20 text-studio-accent' : 'text-studio-muted'"
            @click="store.mode = 'free'"
          >
            自由创作
          </button>
          <button
            class="flex-1 py-1.5 text-xs rounded-md transition-colors"
            :class="store.mode === 'storyboard' ? 'bg-studio-accent/20 text-studio-accent' : 'text-studio-muted'"
            @click="store.mode = 'storyboard'"
          >
            Agent 分镜
          </button>
        </div>
      </div>

      <!-- 模型选择 -->
      <div class="p-3 border-b border-studio-border flex flex-col gap-2">
        <div class="flex items-center justify-between">
          <span class="text-xs text-studio-muted">模型</span>
          <button
            class="text-[11px] text-studio-accent hover:underline"
            @click="createProject"
          >
            + 新项目
          </button>
        </div>
        <select
          v-model="store.selectedModelId"
          class="w-full px-3 py-2 text-sm bg-studio-panel2 border border-studio-border rounded-md text-studio-text focus:outline-none focus:border-studio-accent"
        >
          <option v-for="m in store.models" :key="m.id" :value="m.id">
            {{ m.display_name }} ({{ m.task_type === 'video' ? '视频' : '图片' }})
          </option>
        </select>
      </div>

      <!-- 动态参数 -->
      <div class="flex-1 overflow-y-auto p-3">
        <DynamicParamForm
          :capabilities="store.selectedModel?.capabilities ?? null"
          v-model="params"
        />
      </div>
    </aside>

    <!-- 中栏：生成流画布 -->
    <main class="flex-1 flex flex-col min-w-0">
      <!-- 顶部：提示词输入 -->
      <div class="px-5 py-4 border-b border-studio-border bg-studio-panel flex gap-3">
        <!-- 参考图槽位 -->
        <div
          class="flex items-center gap-2 min-w-[120px]"
          @dragover.prevent
          @drop.prevent="onDropRef"
        >
          <div
            v-for="(img, i) in refImages"
            :key="i"
            class="relative w-12 h-12 rounded-lg overflow-hidden border border-studio-border"
          >
            <img :src="img" class="w-full h-full object-cover" />
            <button
              class="absolute top-0 right-0 w-4 h-4 bg-black/70 text-studio-text text-[10px] leading-none"
              @click="removeRef(i)"
            >
              ×
            </button>
          </div>
          <div
            v-if="refImages.length === 0"
            class="w-12 h-12 rounded-lg border border-dashed border-studio-border2 flex items-center justify-center text-[10px] text-studio-muted"
          >
            参考图
          </div>
        </div>

        <textarea
          v-model="prompt"
          rows="2"
          placeholder="描述你想生成的画面，例如：一只在星空中漫步的机械狐狸，赛博朋克风格，电影级光影..."
          class="flex-1 px-4 py-3 text-sm bg-studio-panel2 border border-studio-border rounded-xl text-studio-text resize-none focus:outline-none focus:border-studio-accent"
          @keydown.ctrl.enter="submit"
        ></textarea>

        <button
          class="px-5 py-2 rounded-xl text-sm font-medium bg-gradient-to-r from-studio-accent to-studio-accent2 text-white hover:opacity-90 disabled:opacity-50 transition-opacity self-end"
          :disabled="submitting || !prompt.trim()"
          @click="submit"
        >
          {{ submitting ? '生成中...' : '生成' }}
        </button>
      </div>

      <!-- 任务流 -->
      <div class="flex-1 overflow-y-auto p-5">
        <div v-if="store.jobs.length" class="columns-2 md:columns-3 lg:columns-4 gap-4">
          <div v-for="job in store.jobs" :key="job.id" class="mb-4 break-inside-avoid">
            <JobCard
              :job="job"
              @updated="handleUpdated"
              @usefirst="setAsFrame(job.result_url)"
              @uselast="setAsFrame(job.result_url)"
            />
          </div>
        </div>
        <div v-else class="h-full flex flex-col items-center justify-center gap-3 text-studio-muted">
          <div class="text-4xl">✨</div>
          <p class="text-sm">开始你的第一次创作吧</p>
          <p class="text-xs opacity-70">在上方输入提示词，Ctrl+Enter 快速生成</p>
        </div>
      </div>
    </main>

    <!-- 右栏：资产库 -->
    <aside class="w-64 shrink-0 border-l border-studio-border bg-studio-panel flex flex-col">
      <div class="px-4 py-3 border-b border-studio-border">
        <h2 class="text-sm font-semibold">资产库</h2>
        <p class="text-[11px] text-studio-muted mt-0.5">拖拽到左栏参考图槽位</p>
      </div>
      <div class="flex-1 overflow-y-auto p-3">
        <AssetPanel :assets="store.assets" />
      </div>
    </aside>
  </div>
</template>
