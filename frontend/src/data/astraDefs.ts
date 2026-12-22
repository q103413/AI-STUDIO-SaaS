// GPT-6.3 Astra 体验页数据定义（第 12 轮）
// 当前后端未配置 gpt-6.3-astra Key，本页为「未接入」态：交互式 UI Demo，不伪装真实响应。

export type AstraCapabilityId =
  | 'reasoning'
  | 'visual'
  | 'audio'
  | 'video'
  | 'coding'
  | 'research'
  | 'agentic'

export interface AstraCapability {
  id: AstraCapabilityId
  name: string
  zh: string
  desc: string
  icon: string // emoji，保持零依赖
}

export const ASTRA_CAPABILITIES: AstraCapability[] = [
  { id: 'reasoning', name: 'Reasoning', zh: '深度推理', desc: '多步逻辑推演与复杂问题分解', icon: '🧠' },
  { id: 'visual', name: 'Visual Intelligence', zh: '视觉智能', desc: '图像理解、图表解读、视觉问答', icon: '👁️' },
  { id: 'audio', name: 'Audio Understanding', zh: '音频理解', desc: '语音转录、语义与情绪分析', icon: '🎧' },
  { id: 'video', name: 'Video Understanding', zh: '视频理解', desc: '画面/镜头/场景识别与视频摘要', icon: '🎬' },
  { id: 'coding', name: 'Coding', zh: '编程', desc: '代码生成、审查、调试与重构', icon: '💻' },
  { id: 'research', name: 'Research', zh: '研究', desc: '信息检索、综合归纳与引用', icon: '🔬' },
  { id: 'agentic', name: 'Agentic Workflow', zh: 'Agent 工作流', desc: '多步工具调用与任务编排', icon: '🤖' },
]

export interface AstraModelParam {
  label: string
  value: string
}

export const ASTRA_MODEL_PARAMS: AstraModelParam[] = [
  { label: '模型 ID', value: 'gpt-6.3-astra' },
  { label: '类型', value: '推理 + 多模态理解' },
  { label: '输入模态', value: '文本 / 图片 / 音频 / 视频' },
  { label: '输出模态', value: '文本（Markdown / 代码）' },
  { label: '上下文窗口', value: '长上下文（以官方文档为准）' },
  { label: '定位', value: '理解与分析，不生成图片 / 视频' },
]

export interface AstraUploadMode {
  id: 'text' | 'image' | 'audio' | 'video'
  name: string
  icon: string
  accept: string
  hint: string
}

export const ASTRA_UPLOAD_MODES: AstraUploadMode[] = [
  { id: 'text', name: '文本', icon: '✍️', accept: '', hint: '直接输入问题' },
  { id: 'image', name: '图片', icon: '🖼️', accept: 'image/*', hint: '上传图片进行视觉理解' },
  { id: 'audio', name: '音频', icon: '🎙️', accept: 'audio/*', hint: '上传音频进行转录与分析' },
  { id: 'video', name: '视频', icon: '🎞️', accept: 'video/*', hint: '上传视频进行画面理解' },
]

// 未接入状态下的交互式 Demo 响应：明确标注非真实模型输出，仅演示 Markdown 渲染与代码高亮。
export function buildDemoResponse(question: string): string {
  const q = question.trim() || '这张图里有什么？'
  return `> ⚠️ **交互演示**：后端尚未配置 \`gpt-6.3-astra\` API Key，以下内容为静态演示，**不是**真实模型响应。

## 你的输入

${q}

## 演示：能力示意

GPT-6.3 Astra 是一个**推理 + 多模态理解**模型，擅长对文本、图片、音频、视频进行理解与结构化分析。接入真实 Key 后，这里会返回模型的真实流式响应。

### 能力覆盖

| 能力 | 说明 |
| --- | --- |
| 🧠 Reasoning | 多步逻辑推演、复杂问题分解 |
| 👁️ Visual Intelligence | 图像理解、图表解读、视觉问答 |
| 🎧 Audio Understanding | 语音转录、语义与情绪分析 |
| 🎬 Video Understanding | 镜头 / 场景识别、视频摘要 |
| 💻 Coding | 代码生成、审查、调试与重构 |
| 🔬 Research | 信息检索、综合归纳与引用 |
| 🤖 Agentic Workflow | 多步工具调用与任务编排 |

### 代码高亮演示

\`\`\`python
def analyze_image(pixels):
    """GPT-6.3 Astra 视觉理解示意（非真实响应）"""
    objects = detect_objects(pixels)
    return {
        "summary": summarize(objects),
        "confidence": 0.98,
    }
\`\`\`

\`\`\`typescript
interface AstraResponse {
  reasoning: string
  answer: string
  citations?: string[]
}
\`\`\`

接入 Key 后，本区域将展示真实的 Markdown 结果与代码高亮。
`
}
