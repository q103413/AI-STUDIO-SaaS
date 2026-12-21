/**
 * 场景主视觉（顶部大图）文案配置。
 * 图片资源放在 public/heroes/<sceneId>.jpg，由 Vite 直接按静态路径提供。
 */
export interface SceneHeroMeta {
  /** 大标题，短句，控制在 4-8 个字 */
  slogan: string
  /** 一句话说明，最多两行 */
  sub: string
  /** 三步流程，展示在大图左下 */
  steps: string[]
}

export const SCENE_HERO: Record<string, SceneHeroMeta> = {
  ecom: {
    slogan: '电商整套素材',
    sub: '商品主图、种草图、卖点拆解图到详情页文案，模型与比例都已配好，改两句就能出片。',
    steps: ['选商品图模板', '改卖点 / 传实拍', '出图入资产库'],
  },
  pet: {
    slogan: '萌宠治愈出片',
    sub: '治愈系写真、拟人变装、竖屏短片，毛发质感与自然光的提示词已经调好。',
    steps: ['挑写真或短片', '写宠物特征', '出片入资产库'],
  },
  finance: {
    slogan: '财经封面与简报',
    sub: '行情封面、数据插画、收盘解读，右侧留白方便后期加标题，文档可直接编辑。',
    steps: ['选封面或简报', '填行情要点', '出图 / 出简报'],
  },
  music: {
    slogan: '音乐视觉企划',
    sub: '专辑封面、MV 情绪镜头与单曲企划案，视觉和文档一次配齐。',
    steps: ['选封面或 MV', '写情绪关键词', '出图 / 出镜头'],
  },
  comic: {
    slogan: '漫剧分镜成片',
    sub: '角色三视图 → 分镜镜头 → 单集剧本，从设定到成片的完整链路。',
    steps: ['定角色三视图', '写分镜提示词', '图生视频成片'],
  },
  portrait: {
    slogan: '影棚级人像',
    sub: '氛围写真、职业形象照、国风人像，布光与镜头提示词可直接改用。',
    steps: ['挑写真风格', '描述人物光线', '出图直接可用'],
  },
  guochao: {
    slogan: '国潮主视觉',
    sub: '节气海报与品牌主视觉，朱红烫金配色，留好标题区后期加字。',
    steps: ['选节气 / 品牌', '填主题与配色', '出图待排版'],
  },
  writing: {
    slogan: '结构化文档',
    sub: '周报、口播脚本、合同要点、课程大纲，结论先行、可直接编辑的 Markdown。',
    steps: ['选文档类型', '填背景与受众', '导出 Markdown'],
  },
}

export function heroImage(id: string) {
  return `/heroes/${id}.jpg`
}

export function heroMeta(id: string, fallback: { name: string; tagline: string }): SceneHeroMeta {
  return SCENE_HERO[id] ?? { slogan: fallback.name, sub: fallback.tagline, steps: [] }
}
