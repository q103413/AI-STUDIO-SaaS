/**
 * AI Director —— 专业 AI 导演工作站的数据定义。
 *
 * 诚实边界：
 * - 「镜头拆解 / 分镜画面 / 镜头时长」由后端 /api/agent/plan 真实生成（真实 AI 分镜）。
 * - 「创意分析 / 故事大纲 / 场景设计 / 角色参考 / 镜头运动 / 旁白 / 背景音乐建议 / 视频生成计划」
 *   后端暂未返回，由前端组织成**可编辑的演示编排**（明确标注，非 AI 生成，用户可自由改写）。
 */
import type { Shot } from '@/types'

/** 场景 */
export interface SceneItem {
  id: string
  name: string
  location: string
  time: string
  desc: string
  tone: number
}

/** 角色 / 出镜主体参考 */
export interface CharacterItem {
  id: string
  name: string
  role: string
  desc: string
  tone: number
}

/** 导演镜头：后端真实分镜字段 + 前端可编辑的导演增强字段 */
export interface DirectorShot {
  index: number
  title: string
  prompt: string
  duration: number
  model_id: string
  ratio: string
  /** 镜头运动 key（演示编排，可编辑） */
  camera: string
  /** 旁白（演示编排，可编辑） */
  narration: string
  /** 关联场景 id（可编辑） */
  sceneId: string
}

/** 导演级元数据（可编辑演示编排） */
export interface DirectorMeta {
  analysis: string
  outline: string
  music: string
  productionPlan: string[]
}

/** 镜头运动参考库 */
export interface CameraMove {
  key: string
  label: string
  en: string
  desc: string
}

export const CAMERA_MOVEMENTS: CameraMove[] = [
  { key: 'static', label: '固定镜头', en: 'Static', desc: '机位不动，主体运动或静止' },
  { key: 'push', label: '推镜头', en: 'Push In', desc: '由远及近，聚焦主体' },
  { key: 'pull', label: '拉镜头', en: 'Pull Out', desc: '由近及远，交代环境' },
  { key: 'pan', label: '摇镜头', en: 'Pan', desc: '水平横扫，展现场面' },
  { key: 'tilt', label: '俯仰', en: 'Tilt', desc: '垂直扫动，交代高度' },
  { key: 'dolly', label: '移镜头', en: 'Dolly', desc: '沿轨道平移，跟随空间' },
  { key: 'tracking', label: '跟拍', en: 'Tracking', desc: '锁定主体，保持相对位置' },
  { key: 'crane', label: '升降', en: 'Crane', desc: '垂直升降，扩展视野' },
  { key: 'orbit', label: '环绕', en: 'Orbit', desc: '围绕主体旋转，360° 展示' },
  { key: 'handheld', label: '手持', en: 'Handheld', desc: '轻微晃动，纪实感' },
  { key: 'zoom', label: '变焦', en: 'Zoom', desc: '推拉焦距，快速强调' },
]

export function cameraLabel(key: string): string {
  return CAMERA_MOVEMENTS.find((c) => c.key === key)?.label ?? key
}

/** 场景 / 角色色板（循环分配） */
export const PANEL_TONES = [
  { dot: 'bg-brand', chip: 'bg-brand/15 border-brand/40 text-brand-soft' },
  { dot: 'bg-aqua', chip: 'bg-aqua/15 border-aqua/40 text-aqua' },
  { dot: 'bg-ok', chip: 'bg-ok/15 border-ok/40 text-ok' },
  { dot: 'bg-warn', chip: 'bg-warn/15 border-warn/40 text-warn' },
  { dot: 'bg-bad', chip: 'bg-bad/15 border-bad/40 text-bad' },
  { dot: 'bg-violet-500', chip: 'bg-violet-500/15 border-violet-500/40 text-violet-400' },
]

const CAMERA_CYCLE = ['static', 'push', 'tracking', 'orbit', 'pan', 'pull', 'crane', 'zoom']

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`
}

/** 从创意里粗判一个出镜主体，用于演示场景 / 角色 */
function guessSubject(brief: string): string {
  if (/车|汽车|轿车|SUV|跑车|摩托/i.test(brief)) return '汽车'
  if (/鞋|球鞋|靴|服饰|穿搭|服装|衣/i.test(brief)) return '服饰单品'
  if (/手机|耳机|电脑|数码|相机|家电|家具/i.test(brief)) return '数码产品'
  if (/人|女生|男生|女性|男性|模特|女孩|男孩|情侣/i.test(brief)) return '人物'
  return '主体'
}

/**
 * 基于后端真实分镜，生成「导演级演示编排」默认值。
 * 明确为演示：内容只是结构化模板，帮助用户理解工作台，可任意改写。
 */
export function buildDirectorDemo(brief: string, shots: Shot[]) {
  const subject = guessSubject(brief)
  const clean = brief.trim()

  const meta: DirectorMeta = {
    analysis: `【创意分析 · 演示编排】\n诉求：${clean}\n调性建议：电影级光影、低饱和色彩、大景深虚化，突出${subject}质感与高级感。\n节奏：开场建立氛围 → 中段推进主体 → 高潮动作 → 收尾定格。`,
    outline: `【故事大纲 · 演示编排】\n起：建立${subject}所处场景与情绪基调。\n承：逐步推进镜头，聚焦${subject}核心细节。\n转：${shots.length >= 3 ? '在镜头中段制造节奏变化与情绪转折。' : '保持节奏连贯推进。'}\n合：定格收尾，回归品牌 / 主题意象。`,
    music: `【背景音乐建议 · 演示编排】\n情绪：${/高端|豪华|商务|宣传|品牌/i.test(brief) ? '大气弦乐 + 低频铺底，节奏稳重。' : '轻快电子 / 氛围钢琴，节奏舒缓。'}\n建议配乐风格：${/汽车|跑车/i.test(brief) ? 'Cinematic Orchestral（电影管弦）' : /鞋|服饰|穿搭/i.test(brief) ? 'Lo-fi / Beat（潮流节拍）' : 'Ambient / Cinematic（氛围电影感）'}。\n卡点：按镜头时长 ${shots[0]?.duration ?? 5}s 对齐剪辑节奏。`,
    productionPlan: [
      '1. 依 Storyboard 生成每个分镜画面（图生图）。',
      '2. 逐镜头图生视频，按 Camera Movement 施加镜头运动。',
      '3. 依 Timeline 顺序与镜头时长拼接成片。',
      '4. 叠加旁白与背景音乐，统一调色导出。',
    ],
  }

  const scenes: SceneItem[] = [
    { id: uid('sc'), name: '场景一 · 开场', location: '待定', time: '日景', desc: `建立${subject}的整体氛围。`, tone: 0 },
    { id: uid('sc'), name: '场景二 · 主体', location: '待定', time: '待定', desc: `聚焦${subject}的细节与质感。`, tone: 1 },
  ]
  if (shots.length >= 5) {
    scenes.push({ id: uid('sc'), name: '场景三 · 高潮', location: '待定', time: '夜景', desc: '节奏最强的动作段落。', tone: 2 })
  }

  const characters: CharacterItem[] = [
    { id: uid('ch'), name: subject, role: '主角 / 出镜主体', desc: `贯穿全片的${subject}，${/车|汽车/i.test(brief) ? '强调流线车身与金属质感。' : '强调轮廓、材质与光影。'}`, tone: 0 },
  ]

  const directorShots: DirectorShot[] = shots.map((s, i) => ({
    ...s,
    camera: CAMERA_CYCLE[i % CAMERA_CYCLE.length],
    narration: `（旁白 · 演示）镜头 ${s.index}：${s.title.replace(/^镜头 \d+ · /, '')}`,
    sceneId: scenes[i % scenes.length].id,
  }))

  return { meta, scenes, characters, directorShots }
}

/** 空演示项目（无真实分镜时的占位，供「加载演示项目」使用） */
export function buildEmptyDemo(): { meta: DirectorMeta; scenes: SceneItem[]; characters: CharacterItem[] } {
  const meta: DirectorMeta = {
    analysis: '【创意分析 · 演示编排】\n在此填写创意后点击「AI 导演拆解」，或直接编辑本模板。',
    outline: '【故事大纲 · 演示编排】\n起承转合结构，可自由改写。',
    music: '【背景音乐建议 · 演示编排】\n按情绪与风格给出配乐方向。',
    productionPlan: ['1. 生成分镜画面', '2. 图生视频', '3. 拼接成片', '4. 配音配乐导出'],
  }
  const scenes: SceneItem[] = [{ id: uid('sc'), name: '场景一', location: '', time: '', desc: '', tone: 0 }]
  const characters: CharacterItem[] = [{ id: uid('ch'), name: '主体', role: '主角', desc: '', tone: 0 }]
  return { meta, scenes, characters }
}

// 仅作为预演用的静帧参考，和真实输出分开。
export function frameStill(brief:string,index:number){
 const list=/剑|武侠|竹林/.test(brief)?['/heroes/comic.jpg','/thumbs/comic-1.jpg','/thumbs/comic-2.jpg','/thumbs/portrait-3.jpg']:
 /产品|品牌|护肤|广告|球鞋/.test(brief)?['/heroes/ecom.jpg','/thumbs/ecom-1.jpg','/thumbs/ecom-2.jpg','/thumbs/ecom-3.jpg']:
 /云海|飞鱼|旅人|天空/.test(brief)?['/thumbs/music-1.jpg','/heroes/sky.webp','/thumbs/music-1.jpg','/heroes/sky.webp']:
 ['/thumbs/music-2.jpg','/heroes/finance.jpg','/heroes/portrait.jpg','/thumbs/music-1.jpg']
 return list[index%list.length]
}
