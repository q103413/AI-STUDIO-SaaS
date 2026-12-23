import { AudioLines, Scissors, Camera, PanelsTopLeft, Film, LayoutGrid } from 'lucide-vue-next';
export const labs = [
  {
    id: 'host',
    name: '数字人工作室',
    sub: '中文播报 · 声音驱动',
    cover: '/heroes/portrait.jpg',
    icon: AudioLines,
    color: '#ffabc4',
  },
  {
    id: 'cut',
    name: '视频剪辑台',
    sub: '多轨剪辑 · 运镜转场',
    cover: '/heroes/sky.webp',
    icon: Scissors,
    color: '#73dcff',
  },
  {
    id: 'photo',
    name: '产品摄影棚',
    sub: '3D 布光 · 批量出图',
    cover: '/models/camera.webp',
    icon: Camera,
    color: '#ffbb81',
  },
  {
    id: 'arena',
    name: '模型竞技场',
    sub: '四路对比 · 滑动看差异',
    cover: '/heroes/guochao.jpg',
    icon: PanelsTopLeft,
    color: '#c6adff',
  },
  {
    id: 'drama',
    name: '短剧创作',
    sub: '故事改编 · 分镜成片',
    cover: '/heroes/comic.jpg',
    icon: Film,
    color: '#82ebc6',
  },
  {
    id: 'cases',
    name: '行业方案',
    sub: '八个案例 · 直接套用',
    cover: '/models/building.webp',
    icon: LayoutGrid,
    color: '#a6bfff',
  },
] as const;
export type Lab = (typeof labs)[number]['id'] | 'tour';
export const briefs = [
  ['电商零售', '复古相机上新', 'photo', '/models/camera.webp', '记录每一刻', 'AURA  /  35 MM'],
  [
    '影视传媒',
    '云端奇遇记',
    'drama',
    '/heroes/sky.webp',
    '一封寄往云海的信被退回了。少女乘坐飞鱼，逆着风向追赶落日。在天边，她遇到了小时候的自己。',
    '小满 · 云端邮差',
  ],
  [
    '广告营销',
    '晨光护肤系列',
    'cut',
    '/heroes/ecom.jpg',
    '早晨，留一点时间给自己。轻盈润泽，唤醒肌肤。把晨光带在身边。',
    '品牌短片',
  ],
  ['建筑设计', '山居设计提案', 'photo', '/models/building.webp', '山间留白', 'FORM  /  住宅设计'],
  [
    '教育培训',
    '一分钟摄影课',
    'host',
    '/thumbs/portrait-2.jpg',
    '今天我们来学习三分法。把画面分成九格，试试把主体移到交点上。现在，拿起相机试一试。',
    '林夏',
  ],
  [
    '游戏动漫',
    '竹林剑客',
    'drama',
    '/heroes/comic.jpg',
    '剑客在竹林深处醒来。风穿过竹叶，传来熟悉的剑鸣。她拔剑回身，失散的师父正立在桥头。',
    '阿青 · 寻师的剑客',
  ],
  ['自媒体', '个人封面选片', 'arena', '/heroes/portrait.jpg', '自然光人像，电影特写，干净背景', '人像'],
  [
    '企业办公',
    '新品发布会开场',
    'host',
    '/heroes/finance.jpg',
    '欢迎来到年度新品发布会。今天，我们将和大家一起，探索创意工具的新可能。',
    '星澜',
  ],
] as const;
export function tour() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
}
