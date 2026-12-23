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
  { label: '运行模式', value: '本地静态示例' },
  { label: '类型', value: '推理 + 多模态理解' },
  { label: '输入模态', value: '文本 / 图片 / 音频 / 视频' },
  { label: '输出模态', value: '文本（Markdown / 代码）' },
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
export const questions=[
 {name:'广告脚本',caption:'创意策划',src:'/heroes/ecom.jpg',prompt:'为一瓶白茶香水设计一条 15 秒的短片脚本。'},
 {name:'电影分镜',caption:'镜头设计',src:'/heroes/sky.webp',prompt:'用三个镜头，拍出一个旅人遇见天空巨兽的故事。'},
 {name:'人像布光',caption:'拍摄指导',src:'/heroes/portrait.jpg',prompt:'如何用窗边自然光拍出柔和的电影感人像？'}
]
export function buildDemoResponse(content:string){
 const note='> 静态示例 · 仅供创作参考，附件未做分析。\\n\\n'
 if(/白茶|香水|广告/.test(content))return note+'## 白茶的午后 · 15 秒广告脚本\\n\\n|时间|画面|声音设计|\\n|---|---|---|\\n|0–4 秒|逆光下，茶叶在水中舒展|水流渐轻|\\n|4–10 秒|转焦至桌面的玻璃瓶，手指轻按喷头|短促喷雾声|\\n|10–15 秒|雾气散去，一束光扫过瓶身|留白|\\n\\n**片尾文案**　把午后留在衣领上。'
 if(/巨兽|旅人|天空|分镜/.test(content))return note+'## 云海来信 · 三镜头设计\\n\\n1. **远景 / 5 秒**　固定机位。旅人沿山脊走入画面，在右下角停步。\\n2. **近景 / 3 秒**　一片巨大的阴影掠过面庞，他抬头，披风被气流卷起。\\n3. **主观镜头 / 6 秒**　顺着视线向上摇，白色飞鱼穿出云层，金色晨光透过半透明的鳍。\\n\\n剪辑时让风声先于第二个镜头出现。'
 if(/人像|窗边|布光/.test(content))return note+'## 一扇窗的柔光人像\\n\\n- **主光**　让人物侧对窗户约 45°，用白纱帘柔化直射光。\\n- **补光**　在暗侧竖一张白卡，靠近面部直到眼窝有细节。\\n- **背景**　人离墙约一米，压低背景亮度，用眼神光引导视线。\\n\\n先锁定脸部曝光，再请人物缓慢转向窗外。'
 return note+'## 创意提案模板\\n\\n从一句话开始，依次写下 **主角、目标、障碍和转折**。\\n\\n| 镜头 | 要回答的问题 |\\n|---|---|\\n|开场|主角身处什么环境？|\\n|推进|哪个细节会改变观众的判断？|\\n|收束|最后一个画面要留下什么情绪？|\\n\\n可以试试「广告脚本」「电影分镜」或「人像布光」示例。'
}
