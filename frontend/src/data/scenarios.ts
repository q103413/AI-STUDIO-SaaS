import type { TaskType } from '@/types'

export interface ScenarioTemplate {
  title: string
  /** 单条模板可以覆盖场景默认类型，比如「漫剧」场景里既有图也有视频和剧本 */
  kind?: TaskType
  prompt: string
  ratio?: string
  style?: string
  params?: Record<string, unknown>
  /** 单条模板可以指定优先模型，缺省用场景级 models */
  modelIds?: string[]
  /** 一句话说明这条模板适合什么场景 */
  note?: string
  /** 语义标签，用于示例库筛选（与场景名/类型/风格/比例标签叠加） */
  tags?: string[]
  /** 预览图，放在 public/thumbs/<场景id>-<序号>.jpg；文档型模板留空走 HTML 小样卡 */
  thumb?: string
}

export interface Scenario {
  id: string
  name: string
  emoji: string
  kind: TaskType
  tagline: string
  /** 卡片渐变（Tailwind 类名） */
  accent: string
  /** 优先尝试的模型 id，找不到就按类型自动挑 ready 的 */
  models?: string[]
  templates: ScenarioTemplate[]
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'ecom',
    name: '电商',
    emoji: '🛍️',
    kind: 'image',
    tagline: '主图 / 详情图 / 场景种草图',
    accent: 'from-rose-500/25 via-orange-400/15 to-transparent',
    models: ['seedream-4', 'flux-1.1-pro', 'mock-image'],
    templates: [
      {
        title: '白底电商主图',
        prompt:
          '电商主图：一瓶磨砂质感的护肤精华放在纯白无缝背景中央，柔和顶光 + 右侧轮廓光，瓶身高光干净，底部有极淡投影，产品占比 70%，超清产品摄影，无文字无水印',
        ratio: '1:1',
        style: '极简产品图',
        note: '适合上架主图，留白足够后期加文案',
        tags: ['主图', '白底', '产品摄影'],
        thumb: '/thumbs/ecom-1.jpg',
      },
      {
        title: '场景种草图',
        prompt:
          '生活方式场景图：晨光洒在木质餐桌，一杯手冲咖啡与一本翻开的书，旁边是产品，浅景深，暖调色调，画面干净有呼吸感，杂志级构图',
        ratio: '4:5',
        style: '日系胶片',
        note: '小红书 / 种草地内容',
        tags: ['种草', '生活方式', '咖啡'],
        thumb: '/thumbs/ecom-2.jpg',
      },
      {
        title: '卖点拆解图',
        prompt:
          '产品卖点拆解图：黑色背景上的运动耳机悬浮，四道细光带从不同角度打亮耳挂与网罩，右下角留出干净留白区用于放卖点文字，科技感，暗调高对比',
        ratio: '3:4',
        style: '3D 渲染',
        tags: ['卖点图', '暗调', '科技感'],
        thumb: '/thumbs/ecom-3.jpg',
      },
      {
        title: '详情页文案',
        kind: 'doc',
        prompt:
          '为「云感记忆棉护颈枕」写电商详情页文案：目标人群是长期伏案、睡眠浅的 25-40 岁上班族；要求先打痛点再给卖点，包含 5 个卖点短句、使用场景、材质参数表、以及一句可直接做 banner 的主标题',
        params: { length: 'standard', tone: '轻松种草', audience: '潜在买家' },
        note: 'AI 直接产出可编辑的 Markdown 文案',
        tags: ['详情页', '转化文案'],
      },
    ],
  },
  {
    id: 'pet',
    name: '萌宠',
    emoji: '🐾',
    kind: 'image',
    tagline: '萌宠写真 / 变装 / 短视频',
    accent: 'from-amber-400/25 via-lime-300/15 to-transparent',
    models: ['seedream-4', 'kling-image-v2', 'mock-image'],
    templates: [
      {
        title: '治愈系写真',
        prompt:
          '一只橘色英短猫窝在奶油色针织毯上，午后阳光透过纱帘形成柔和光斑，猫眼半睁，毛发光泽细腻，浅景深，柔和暖调，治愈感，胶片质感',
        ratio: '4:5',
        style: '日系胶片',
        tags: ['写真', '治愈', '猫'],
        thumb: '/thumbs/pet-1.jpg',
      },
      {
        title: '拟人变装',
        prompt:
          '柯基犬穿着英伦风小风衣站在雨后的石板路上，脖子上有小领结，微湿的毛发有细节，背景是虚化的红色电话亭，电影感光线，可爱但不滑稽',
        ratio: '3:4',
        style: '电影级光影',
        tags: ['变装', '拟人', '电影感'],
        thumb: '/thumbs/pet-2.jpg',
      },
      {
        title: '宠物短片镜头',
        kind: 'video',
        prompt:
          '一只布偶猫从窗台跳下，慢动作落地，阳光中的浮尘被照亮，镜头跟随轻微推近，治愈氛围，自然光',
        ratio: '9:16',
        params: { duration: 4 },
        note: '竖屏短视频开头 3 秒钩子',
        tags: ['短视频', '慢动作', '猫'],
        thumb: '/thumbs/pet-3.jpg',
      },
    ],
  },
  {
    id: 'finance',
    name: '财经',
    emoji: '📈',
    kind: 'image',
    tagline: '行情封面 / 数据插画 / 解读简报',
    accent: 'from-emerald-400/25 via-teal-300/15 to-transparent',
    models: ['seedream-4', 'flux-1.1-pro', 'mock-image'],
    templates: [
      {
        title: '行情封面图',
        prompt:
          '财经栏目封面：深色背景上悬浮的立体 K 线图与上升箭头，青绿色与金色数据光线，玻璃质感，极简高级，右侧留出标题区域，无任何文字与数字',
        ratio: '16:9',
        style: '3D 渲染',
        note: '公众号 / 视频号封面，右侧留白放标题',
        tags: ['封面', '行情', 'K 线'],
        thumb: '/thumbs/finance-1.jpg',
      },
      {
        title: '数据可视化插画',
        prompt:
          '抽象数据插画：由发光粒子组成的资金流向网络，节点向中心汇聚，深蓝到青色的渐变，画面干净有科技感，适合作为报告首图',
        ratio: '21:9',
        style: '赛博朋克',
        tags: ['数据插画', '科技感'],
        thumb: '/thumbs/finance-2.jpg',
      },
      {
        title: '收盘解读简报',
        kind: 'doc',
        prompt:
          '写一份收盘解读简报：市场缩量震荡、题材轮动加快、北向资金小幅净流入的背景下，面向个人投资者，要求结论先行，给出 3 个关键变量、2 个风险点和一份明日观察清单，不要给具体买卖建议',
        params: { length: 'short', tone: '沉稳克制', audience: '投资 / 决策者' },
        note: '只用公开信息做结构化梳理，不构成投资建议',
        tags: ['简报', '收盘', '风险提示'],
      },
    ],
  },
  {
    id: 'music',
    name: '音乐',
    emoji: '🎧',
    kind: 'image',
    tagline: '专辑封面 / MV 氛围 / 企划案',
    accent: 'from-violet-500/25 via-fuchsia-400/15 to-transparent',
    models: ['seedream-4', 'flux-1.1-pro', 'mock-image'],
    templates: [
      {
        title: '专辑封面',
        prompt:
          '独立音乐专辑封面：一个人在空旷的盐湖上背对镜头站立，远处是渐变紫粉色的黄昏，画面有轻微的颗粒感与漏光，情绪化，方形构图，极简',
        ratio: '1:1',
        style: '日系胶片',
        tags: ['专辑封面', '情绪'],
        thumb: '/thumbs/music-1.jpg',
      },
      {
        title: 'MV 情绪镜头',
        kind: 'video',
        prompt:
          '霓虹雨夜的城市街头，镜头缓慢横移，路灯在积水里拉出长长的倒影，一名穿风衣的人走过画面，电影级景深，冷调',
        ratio: '21:9',
        params: { duration: 4 },
        tags: ['MV', '霓虹夜'],
        thumb: '/thumbs/music-2.jpg',
      },
      {
        title: '音乐企划案',
        kind: 'doc',
        prompt:
          '写一份单曲企划案：主题是「凌晨四点的城市」，曲风为 synthwave 与城市民谣混合，面向 18-28 岁听众，包含企划概念、编曲方向、歌词主题结构、封面视觉方向、发行节奏与三条短视频物料创意',
        params: { length: 'standard', tone: '热血燃向', audience: '创作者同行' },
        tags: ['企划案', 'synthwave'],
      },
    ],
  },
  {
    id: 'comic',
    name: '漫剧',
    emoji: '🎬',
    kind: 'video',
    tagline: '角色设定 / 分镜 / 剧本',
    accent: 'from-cyan-400/25 via-sky-400/15 to-transparent',
    models: ['seedance-1-pro', 'kling-video-v2', 'mock-video'],
    templates: [
      {
        title: '角色三视图',
        kind: 'image',
        prompt:
          '国漫风格角色设定：少年剑客，束发，深青色长袍带破损下摆，左臂缠布，腰间挂着断鞘短刀，正面 / 侧面 / 背面三视图并排，纯灰背景，干净的赛璐璐上色，全身',
        ratio: '16:9',
        style: '二次元',
        note: '先定角色，再拿去做分镜图生视频',
        tags: ['角色设定', '三视图'],
        thumb: '/thumbs/comic-1.jpg',
      },
      {
        title: '分镜镜头',
        kind: 'video',
        prompt:
          '漫剧镜头：雨夜竹林，少年剑客拔刀瞬间，雨滴被刀光切开，镜头从侧面快速推近，动作节奏凌厉，赛璐璐渲染加强',
        ratio: '9:16',
        params: { duration: 4 },
        tags: ['分镜', '动作', '雨夜'],
        thumb: '/thumbs/comic-2.jpg',
      },
      {
        title: '本集剧本',
        kind: 'doc',
        prompt:
          '写漫剧第一集剧本：世界观是「修真世界被数据化」，主角是能看见数值的杂役弟子；要求 3 分钟内单集，包含冷开场钩子、两次反转、结尾悬念，台词简短口语化，附分镜要点表',
        params: { length: 'standard', tone: '热血燃向', audience: '创作者同行' },
        tags: ['剧本', '单集'],
      },
      {
        title:'云海来信',
        kind:'image',
        prompt:'云海之上，一只巨大的半透明蝠鲼迎着晨光游向山巅。身披橙色斗篷的旅人独立在峭壁上，金色光点散落在靛蓝色云雾之间，超广角电影构图。',
        ratio:'16:9',
        style:'电影级光影',
        tags:['云海','幻想','电影海报'],
        note:'以旅人与巨兽的尺度对比，营造奇幻世界的辽阔感。',
        thumb:'/heroes/sky.webp',
        modelIds:['mock-image','seedream-4'],
      },
      {
        title: '赤日远征', kind: 'image',
        prompt:'黑色火山群与一轮巨大的朱红色落日。身穿珍珠白航天服的亚洲女飞行员侧脸望向远方，橙色薄纱在背后迎风飘扬，逆光勾勒发丝，电影宽银幕，暗调胶片颗粒。',
        ratio:'16:9',style:'电影级光影',tags:['日蚀','科幻','人像','电影'],
        note:'用大面积暗场衬托红日与透明织物，人物位于画面右侧。',thumb:'/heroes/eclipse.webp',
        modelIds:['mock-image','seedream-4'],
      },
    ],
  },
  {
    id: 'portrait',
    name: '人像',
    emoji: '🧑‍🎨',
    kind: 'image',
    tagline: '写真 / 证件 / 头像',
    accent: 'from-pink-400/25 via-rose-300/15 to-transparent',
    models: ['seedream-4', 'kling-image-v2', 'mock-image'],
    templates: [
      {
        title: '氛围写真',
        prompt:
          '人像写真：25 岁亚洲女性，白衬衫，侧脸看向窗外，柔和的阴天自然光，发丝有细节，浅景深，肤色自然不过曝，中景，安静的情绪',
        ratio: '3:4',
        style: '电影级光影',
        tags: ['写真', '情绪人像', '自然光'],
        thumb: '/thumbs/portrait-1.jpg',
      },
      {
        title: '职业形象照',
        prompt:
          '职业形象照：深灰背景，正面半身，柔和三点布光，深色西装，表情自信克制，适合简历与官网使用，画面干净',
        ratio: '3:4',
        style: '极简产品图',
        tags: ['形象照', '职场'],
        thumb: '/thumbs/portrait-2.jpg',
      },
      {
        title: '国风人像',
        prompt:
          '国风人像：女子身着月白襦裙立于朱红廊柱间，手持团扇，光影斑驳，妆容清透，工笔画质感与现代摄影结合，画面留白',
        ratio: '3:4',
        style: '国潮插画',
        tags: ['国风', '古风'],
        thumb: '/thumbs/portrait-3.jpg',
      },
    ],
  },
  {
    id: 'guochao',
    name: '国潮',
    emoji: '🏮',
    kind: 'image',
    tagline: '节气海报 / 品牌国潮 / IP',
    accent: 'from-red-500/25 via-amber-400/15 to-transparent',
    models: ['seedream-4', 'flux-1.1-pro', 'mock-image'],
    templates: [
      {
        title: '节气海报',
        prompt:
          '二十四节气海报：冬至，画面中央是一碗热汤圆与飘落雪花，背景为靛蓝宣纸质感，右上角留出竖排标题区，国潮插画风格，金线描边细节',
        ratio: '3:4',
        style: '国潮插画',
        note: '留出文字区，后期加标题即可发',
        tags: ['节气', '海报', '冬至'],
        thumb: '/thumbs/guochao-1.jpg',
      },
      {
        title: '品牌国潮主视觉',
        prompt:
          '品牌国潮主视觉：祥云与机械齿轮融合的抽象图形，朱红与墨黑配色，局部烫金质感，构图对称，适合做礼盒与围挡主画面',
        ratio: '16:9',
        style: '国潮插画',
        tags: ['主视觉', '品牌', '对称构图'],
        thumb: '/thumbs/guochao-2.jpg',
      },
    ],
  },
  {
    id: 'writing',
    name: '文案',
    emoji: '📝',
    kind: 'doc',
    tagline: '周报 / 脚本 / 合同要点 / 大纲',
    accent: 'from-indigo-400/25 via-blue-300/15 to-transparent',
    models: ['llm-doc', 'mock-doc'],
    templates: [
      {
        title: '结构化周报',
        kind: 'doc',
        prompt:
          '写一份技术团队周报：本周完成 AI Studio 工作台的文档任务接入与场景库上线，修复 3 个前端布局问题，下周计划做权限与计费；要求结论先行、量化产出、问题带解决方案，最后给风险提示',
        params: { length: 'short', tone: '沉稳克制', audience: '通用读者' },
        tags: ['周报', '团队管理'],
      },
      {
        title: '短视频口播脚本',
        kind: 'doc',
        prompt:
          '写一条 60 秒抖音口播脚本：主题是「用 AI 把一张产品图变成整套电商素材」，开头 3 秒必须抓人，中段给 3 个具体操作，结尾给行动号召，标注停顿与镜头提示',
        params: { length: 'short', tone: '口语化', audience: '潜在买家' },
        tags: ['口播', '抖音', '脚本'],
      },
      {
        title: '合同要点梳理',
        kind: 'doc',
        prompt:
          '把一份「横向科研项目开发合同」的要点梳理成说明文档：主体与标的、价款与支付节点、交付与验收标准、知识产权归属、违约与争议解决，每项给出签约时要注意的风险点，用表格汇总',
        params: { length: 'standard', tone: '专业', audience: '投资 / 决策者' },
        note: '结构化梳理，不替代法律意见',
        tags: ['合同', '风险点'],
      },
      {
        title: '课程大纲',
        kind: 'doc',
        prompt:
          '设计一门 32 学时的《AI 图像与视频生成实战》课程大纲：面向高职大二学生，包含教学目标、8 个模块的课时分配、每模块的实训任务与考核方式、所需软件环境，最后附参考资源',
        params: { length: 'long', tone: '专业', audience: '通用读者' },
        tags: ['课程', '教学大纲'],
      },
    ],
  },
]

export function scenarioById(id: string) {
  return SCENARIOS.find((s) => s.id === id)
}

/** 类型标签 */
export const KIND_LABEL: Record<TaskType, string> = {
  image: '图像',
  video: '视频',
  doc: '文档',
}

export interface ExampleItem {
  /** 稳定 id，形如 ecom-1 */
  id: string
  scenarioId: string
  scenarioName: string
  scenarioEmoji: string
  accent: string
  index: number
  template: ScenarioTemplate
  /** 该条最终生效的任务类型 */
  kind: TaskType
  /** 全部标签：场景名 + 类型 + 风格 + 比例 + 语义标签 */
  tags: string[]
  thumb?: string
}

/** 扁平化出示例库条目：一条模板 = 一张卡 */
export const EXAMPLES: ExampleItem[] = SCENARIOS.flatMap((s) =>
  s.templates.map((t, i) => {
    const kind = t.kind ?? s.kind
    const tags = [
      s.name,
      KIND_LABEL[kind],
      ...(t.style ? [t.style] : []),
      ...(t.ratio ? [t.ratio] : []),
      ...(t.tags ?? []),
    ]
    return {
      id: `${s.id}-${i + 1}`,
      scenarioId: s.id,
      scenarioName: s.name,
      scenarioEmoji: s.emoji,
      accent: s.accent,
      index: i + 1,
      template: t,
      kind,
      tags,
      thumb: t.thumb,
    }
  }),
)

/**
 * 筛选分组：场景 / 类型 / 风格 / 比例。
 * 组内取示例库里真实出现过的值，避免出现空结果标签。
 */
export function buildTagGroups() {
  const sceneGroup = SCENARIOS.filter((s) => EXAMPLES.some((e) => e.scenarioId === s.id)).map(
    (s) => s.name,
  )
  const kindGroup = (['image', 'video', 'doc'] as TaskType[])
    .filter((k) => EXAMPLES.some((e) => e.kind === k))
    .map((k) => KIND_LABEL[k])
  const styles = Array.from(
    new Set(EXAMPLES.map((e) => e.template.style).filter((v): v is string => !!v)),
  )
  const ratios = Array.from(
    new Set(EXAMPLES.map((e) => e.template.ratio).filter((v): v is string => !!v)),
  ).sort((a, b) => parseFloat(a) - parseFloat(b))
  return [
    { key: 'scene' as const, label: '场景', tags: sceneGroup },
    { key: 'kind' as const, label: '类型', tags: kindGroup },
    { key: 'style' as const, label: '风格', tags: styles },
    { key: 'ratio' as const, label: '比例', tags: ratios },
  ]
}
