/**
 * 3D World Studio（Gaussian Splatting）数据定义。
 */

export type GaussianFormat = 'ply' | 'splat' | 'ksplat'

export interface GaussianScene {
  id: string
  name: string
  /** demo = 内置演示（程序化生成，有明确来源）；upload = 用户上传 */
  source: 'demo' | 'upload'
  /** 可加载的 URL（demo 走 /splats/*，upload 走 blob:） */
  path: string
  format: GaussianFormat
  /** 文件字节数 */
  size?: number
  /** 加载完成后回填的高斯点数 */
  splatCount?: number
  favorite: boolean
  addedAt: number
}

export interface GaussianSettings {
  /** 高斯点大小缩放（传给 setSplatScale） */
  splatScale: number
  autoRotate: boolean
  /** 渲染质量：对应 devicePixelRatio 上限 */
  quality: 'high' | 'medium' | 'low'
  /** 视角预设 key（复位用） */
  preset: string
}

export interface ViewPreset {
  key: string
  label: string
  position: [number, number, number]
  lookAt: [number, number, number]
}

export const VIEW_PRESETS: ViewPreset[] = [
  { key: 'angle', label: '斜 45°', position: [5, 4, 5], lookAt: [0, 0, 0] },
  { key: 'front', label: '正面', position: [0, 0.3, 6.5], lookAt: [0, 0, 0] },
  { key: 'top', label: '俯视', position: [0, 6.5, 0.01], lookAt: [0, 0, 0] },
  { key: 'side', label: '侧面', position: [6.5, 0.3, 0], lookAt: [0, 0, 0] },
]

export const QUALITY_LABEL: Record<GaussianSettings['quality'], string> = {
  high: '高质量',
  medium: '均衡',
  low: '性能优先',
}

export const QUALITY_PIXEL_RATIO: Record<GaussianSettings['quality'], number> = {
  high: 1.5,
  medium: 1,
  low: 0.6,
}

/** 上传大小上限（第十三部分：大文件上传必须限制大小） */
export const UPLOAD_MAX_BYTES = 200 * 1024 * 1024 // 200 MB

export const ACCEPTED_EXTENSIONS = ['.ply', '.splat', '.ksplat'] as const

/** 内置演示场景（程序化生成，非照片扫描重建） */
export const DEMO_SCENES: GaussianScene[] = [
  {
    id:'demo-saturn',name:'鎏金星环 · 行星',source:'demo',path:'/splats/saturn.splat',
    format:'splat',size:1107200,favorite:false,addedAt:0,
  },
  {
    id: 'demo-nebula',
    name: '环形星云 · 演示场景',
    source: 'demo',
    path: '/splats/demo.splat',
    format: 'splat',
    size: 960000,
    favorite: false,
    addedAt: 0,
  },
]

export function formatLabel(f: GaussianFormat): string {
  return f.toUpperCase()
}

export function fmtBytes(n?: number): string {
  if (!n) return '—'
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

/** 估算高斯点数：.splat 每点固定 32 字节；.ply/.ksplat 无法仅凭大小估算，返回 undefined */
export function estimateSplatCount(format: GaussianFormat, size?: number): number | undefined {
  if (!size || format !== 'splat') return undefined
  return Math.round(size / 32)
}
