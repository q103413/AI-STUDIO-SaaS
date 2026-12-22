<script setup lang="ts">
import { ArrowUpRight, Bot, Box, Clapperboard, FileText, Image as ImageIcon, Layers, Orbit, PenTool, Video as VideoIcon, Workflow } from 'lucide-vue-next'
import { heroImage } from '@/data/heroes'

const emit = defineEmits<{
  (e: 'enter', type: 'image' | 'video' | 'doc' | 'agent' | 'modelstudio' | 'canvas' | 'astra' | 'multimodal' | 'director' | 'gaussian'): void
}>()

const ENTRIES = [
  {
    type: 'image' as const,
    title: 'Image Studio',
    zh: 'AI 图像生成',
    desc: '文生图 / 图生图，商品、写真、封面一键出片',
    img: heroImage('portrait'),
    icon: ImageIcon,
    tone: 'brand',
    ring: 'group-hover:border-brand/70 group-hover:shadow-[0_20px_60px_-24px_rgba(124,92,255,.8)]',
    chip: 'text-brand-soft border-brand/35 bg-brand/15',
  },
  {
    type: 'video' as const,
    title: 'Video Studio',
    zh: 'AI 视频生成',
    desc: '文生视频 / 图生视频 / 首尾帧，漫剧与短片',
    img: heroImage('comic'),
    icon: VideoIcon,
    tone: 'aqua',
    ring: 'group-hover:border-aqua/70 group-hover:shadow-[0_20px_60px_-24px_rgba(34,211,238,.7)]',
    chip: 'text-aqua border-aqua/35 bg-aqua/15',
  },
  {
    type: 'doc' as const,
    title: 'Document Studio',
    zh: 'AI 文档生成',
    desc: '文案、脚本、简报、大纲，结构化 Markdown 成稿',
    img: heroImage('writing'),
    icon: FileText,
    tone: 'ok',
    ring: 'group-hover:border-ok/70 group-hover:shadow-[0_20px_60px_-24px_rgba(52,211,153,.7)]',
    chip: 'text-ok border-ok/35 bg-ok/15',
  },
  {
    type: 'agent' as const,
    title: 'Agent Studio',
    zh: 'AI Agent 工作流',
    desc: '一句话拆分镜，多镜头批量生成完整成片',
    img: heroImage('guochao'),
    icon: Workflow,
    tone: 'warn',
    ring: 'group-hover:border-warn/70 group-hover:shadow-[0_20px_60px_-24px_rgba(251,191,36,.7)]',
    chip: 'text-warn border-warn/35 bg-warn/15',
  },
  {
    type: 'modelstudio' as const,
    title: '3D Model Studio',
    zh: '3D 模型工坊',
    desc: '上传 GLB / GLTF / OBJ，旋转缩放与材质背景展示',
    img: heroImage('finance'),
    icon: Box,
    tone: 'brand',
    ring: 'group-hover:border-brand/70 group-hover:shadow-[0_20px_60px_-24px_rgba(124,92,255,.8)]',
    chip: 'text-brand-soft border-brand/35 bg-brand/15',
  },
  {
    type: 'canvas' as const,
    title: 'AI Canvas',
    zh: 'AI 无限画布',
    desc: '图层 · 选区 · 蒙版 · 扩图，真实画布编辑与 AI 编辑',
    img: heroImage('comic'),
    icon: PenTool,
    tone: 'aqua',
    ring: 'group-hover:border-aqua/70 group-hover:shadow-[0_20px_60px_-24px_rgba(34,211,238,.7)]',
    chip: 'text-aqua border-aqua/35 bg-aqua/15',
  },
  {
    type: 'astra' as const,
    title: 'Astra Intelligence',
    zh: 'Astra 多模态理解',
    desc: 'GPT-6.3 Astra 推理与多模态理解体验（未接入演示）',
    img: heroImage('writing'),
    icon: Bot,
    tone: 'ok',
    ring: 'group-hover:border-ok/70 group-hover:shadow-[0_20px_60px_-24px_rgba(52,211,153,.7)]',
    chip: 'text-ok border-ok/35 bg-ok/15',
  },
  {
    type: 'multimodal' as const,
    title: 'Multimodal Lab',
    zh: '多模态实验室',
    desc: '图片 / 视频 / 音频理解，时间轴与字幕编辑（未接入演示）',
    img: heroImage('music'),
    icon: Layers,
    tone: 'warn',
    ring: 'group-hover:border-warn/70 group-hover:shadow-[0_20px_60px_-24px_rgba(251,191,36,.7)]',
    chip: 'text-warn border-warn/35 bg-warn/15',
  },
  {
    type: 'director' as const,
    title: 'AI Director',
    zh: 'AI 导演工作站',
    desc: '一段创意 → 分镜 / 故事板 / 时间轴 / 场景角色（演示编排）',
    img: heroImage('comic'),
    icon: Clapperboard,
    tone: 'brand',
    ring: 'group-hover:border-brand/70 group-hover:shadow-[0_20px_60px_-24px_rgba(124,92,255,.8)]',
    chip: 'text-brand-soft border-brand/35 bg-brand/15',
  },
  {
    type: 'gaussian' as const,
    title: '3D World Studio',
    zh: '3D 世界工坊',
    desc: 'Gaussian Splatting 真实渲染，上传 .ply/.splat 沉浸漫游',
    img: heroImage('guochao'),
    icon: Orbit,
    tone: 'aqua',
    ring: 'group-hover:border-aqua/70 group-hover:shadow-[0_20px_60px_-24px_rgba(34,211,238,.7)]',
    chip: 'text-aqua border-aqua/35 bg-aqua/15',
  },
]
</script>

<template>
  <section class="relative px-4 md:px-8 mt-14">
    <div class="max-w-[1400px] mx-auto">
      <div class="flex items-end justify-between mb-5">
        <div>
          <p class="section-title mb-1.5">Create Anything</p>
          <h2 class="text-[22px] md:text-[26px] font-bold tracking-tight text-txt">选择一个工作室开始</h2>
        </div>
        <p class="hidden md:block text-[12px] text-faint">图片 · 视频 · 文档 · Agent · 3D · 画布 · Astra · 多模态 · 导演 · 3D World</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
        <button
          v-for="e in ENTRIES"
          :key="e.type"
          class="group relative h-[210px] rounded-2xl overflow-hidden border border-line/80 bg-ink-900 text-left transition-all duration-300 hover:-translate-y-1"
          :class="e.ring"
          @click="emit('enter', e.type)"
        >
          <img
            :src="e.img"
            class="absolute inset-0 w-full h-full object-cover object-right transition-transform duration-500 group-hover:scale-[1.06]"
            alt=""
            draggable="false"
          />
          <div class="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/55 to-ink-950/10" />

          <div class="relative h-full flex flex-col p-4">
            <div class="flex items-start justify-between">
              <span class="inline-flex items-center gap-1.5 h-7 px-2 rounded-lg border" :class="e.chip">
                <component :is="e.icon" class="w-3.5 h-3.5" />
                <span class="text-[11px] font-medium">{{ e.title }}</span>
              </span>
              <span class="w-7 h-7 rounded-full bg-black/40 border border-white/15 grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity">
                <ArrowUpRight class="w-3.5 h-3.5 text-white" />
              </span>
            </div>

            <div class="mt-auto">
              <p class="text-[16px] font-semibold text-txt leading-tight">{{ e.zh }}</p>
              <p class="mt-1 text-[11.5px] text-txt/65 leading-relaxed line-clamp-2">{{ e.desc }}</p>
            </div>
          </div>
        </button>
      </div>
    </div>
  </section>
</template>
