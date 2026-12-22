// Multimodal Intelligence Lab 数据定义（第 12 轮）
// 当前后端无多模态分析接口：播放器 / 上传 / 时间轴 / 字幕编辑为真实前端交互，
// AI 分析结果为「未接入」静态演示，不伪装真实分析。

export type MediaKind = 'image' | 'video' | 'audio'

export interface SubtitleCue {
  id: string
  start: number // 秒
  end: number
  text: string
}

export interface AnalysisItem {
  label: string
  value: string
  level: 'ok' | 'warn' | 'muted'
}

export interface DemoAnalysis {
  summary: string
  items: AnalysisItem[]
}

export const DEMO_SUBTITLES: SubtitleCue[] = [
  { id: 's1', start: 0, end: 2.5, text: '欢迎来到多模态体验中心。' },
  { id: 's2', start: 2.5, end: 5.0, text: '这里演示视频字幕与时间轴的前端交互。' },
  { id: 's3', start: 5.0, end: 8.0, text: '接入真实模型后，将自动识别镜头与场景。' },
]

export const DEMO_IMAGE_ANALYSIS: DemoAnalysis = {
  summary: '（演示）这是一张产品展示图，前景为白色方形主体，背景为深蓝色。',
  items: [
    { label: '对象识别', value: '主体 ×1（未接入真实模型）', level: 'muted' },
    { label: '场景', value: '影棚 / 纯色背景（演示）', level: 'muted' },
    { label: '色彩', value: '深蓝 + 白（演示）', level: 'muted' },
  ],
}

export const DEMO_VIDEO_ANALYSIS: DemoAnalysis = {
  summary: '（演示）视频摘要：一段多模态能力展示片段。',
  items: [
    { label: '镜头识别', value: '0 个镜头边界（未接入）', level: 'muted' },
    { label: '场景识别', value: '待分析（未接入）', level: 'muted' },
    { label: '视频摘要', value: '接入真实模型后生成', level: 'muted' },
    { label: '字幕', value: '下方时间轴可编辑（演示）', level: 'ok' },
  ],
}

export const DEMO_AUDIO_ANALYSIS: DemoAnalysis = {
  summary: '（演示）音频理解：一段语音内容。',
  items: [
    { label: '语音转录', value: '接入真实模型后生成转写', level: 'muted' },
    { label: '语言', value: '中文（演示）', level: 'muted' },
    { label: '波形', value: '下方为前端绘制的音频波形', level: 'ok' },
  ],
}

export function demoAnalysisFor(kind: MediaKind): DemoAnalysis {
  if (kind === 'image') return DEMO_IMAGE_ANALYSIS
  if (kind === 'audio') return DEMO_AUDIO_ANALYSIS
  return DEMO_VIDEO_ANALYSIS
}
