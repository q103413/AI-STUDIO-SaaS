import { camera, phone } from '@/components/modelstudio/optics';
import { coupe, sneaker } from '@/components/modelstudio/road';
import { sofa, towers } from '@/components/modelstudio/living';
import type { finish } from '@/components/modelstudio/geometry';

export type BuiltModel = ReturnType<typeof finish>;
export type Angle = [number, number];
export interface ProductTemplate {
  id: string;
  name: string;
  category: string;
  series: string;
  description: string;
  defaultColor: string;
  view: Angle;
  build: (color: string) => BuiltModel;
  expandedView?: Angle;
}
export const PRODUCT_TEMPLATES: ProductTemplate[] = [
  {
    id: 'camera',
    name: '复古相机',
    category: '影像设备',
    series: 'AURA  M35',
    description: '金属顶盖与颗粒皮革，展开查看镜头卡口和光学镜组。',
    defaultColor: '#db572a',
    build: camera,
    view: [-31, 18],
    expandedView: [-64, 17],
  },
  {
    id: 'car',
    name: '跑车',
    category: '交通工具',
    series: 'STRATA  GT',
    description: '流线型车身、全景座舱和独立轮组，适合侧面展示。',
    defaultColor: '#f33b19',
    build: coupe,
    view: [34, 15],
    expandedView: [36, 27],
  },
  {
    id: 'sneaker',
    name: '运动鞋',
    category: '运动装备',
    series: 'PACE  07',
    description: '织物鞋面搭配交叉系带和分层缓震鞋底。',
    defaultColor: '#1975d0',
    build: sneaker,
    view: [29, 19],
  },
  {
    id: 'gadget',
    name: '智能手机',
    category: '消费电子',
    series: 'MIST  01',
    description: '磨砂后盖和三摄影像模组，转到正面查看屏幕。',
    defaultColor: '#82aaa7',
    build: phone,
    view: [149, 11],
    expandedView: [115, 16],
  },
  {
    id: 'sofa',
    name: '三人沙发',
    category: '软装家居',
    series: 'NEST  03',
    description: '圆角布面坐垫、细滚边与实木底框。暖光下可看清织物纹理。',
    defaultColor: '#be7442',
    build: sofa,
    view: [-27, 17],
    expandedView: [-33, 21],
  },
  {
    id: 'building',
    name: '现代塔楼',
    category: '建筑空间',
    series: 'VERTEX  16',
    description: '错层双塔、旋转挑檐与空中花园。俯瞰可见园区布局。',
    defaultColor: '#dfcca3',
    build: towers,
    view: [31, 23],
  },
];
export const MATERIAL_COLORS = [
  '#db572a',
  '#ef3951',
  '#f3b867',
  '#dedacc',
  '#85b6aa',
  '#248675',
  '#1975d0',
  '#b3a0fc',
  '#56498e',
  '#282938',
  '#81909f',
  '#f4f6f8',
];
export const LIGHT_PRESETS = [
  { id: 'studio', name: '影棚柔光' },
  { id: 'warm', name: '暖阳' },
  { id: 'cool', name: '冷调' },
  { id: 'dramatic', name: '轮廓光' },
];
export const ENV_PRESETS = [
  { id: 'studio', name: '雾灰', color: '#d4d6dc', color2: '#818697' },
  { id: 'dark', name: '深空', color: '#3b4051', color2: '#10121d' },
  { id: 'light', name: '纯白', color: '#ffffff', color2: '#ebeae9' },
  { id: 'gradient', name: '暮紫', color: '#ddd9ff', color2: '#7877bb' },
  { id: 'sand', name: '暖砂', color: '#ffe7c9', color2: '#af8b74' },
];
export type EnvPreset = (typeof ENV_PRESETS)[number];
export const VIEWS = ['推荐', '正面', '侧面', '背面', '俯瞰'];
export const FINISHES = [
  { name: '原材质' },
  { name: '哑光', metalness: 0.08, roughness: 0.83 },
  { name: '漆面', metalness: 0.36, roughness: 0.19 },
  { name: '金属', metalness: 0.91, roughness: 0.26 },
];
