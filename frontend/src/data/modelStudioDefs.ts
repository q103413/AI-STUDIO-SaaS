import * as THREE from 'three'

/** 单个 3D 产品模板的构建结果 */
export interface BuiltModel {
  group: THREE.Group
  /** 参与材质颜色切换的主体材质（颜色选择只改它） */
  mainMaterial: THREE.MeshStandardMaterial | null
  /** 模型信息：顶点 / 三角面 / 包围盒尺寸 */
  info: { vertices: number; triangles: number; size: { x: number; y: number; z: number } }
}

/** 产品展示模板定义（5 类：电子 / 汽车 / 鞋服 / 家居 / 建筑） */
export interface ProductTemplate {
  id: string
  name: string
  icon: string
  category: string
  description: string
  defaultColor: string
  build: () => BuiltModel
}

/** 光照预设 */
export interface LightPreset {
  id: string
  name: string
  icon: string
  desc: string
}

/** 环境背景预设 */
export interface EnvPreset {
  id: string
  name: string
  icon: string
  desc: string
  /** color = 纯色背景；gradient = 渐变背景 */
  type: 'color' | 'gradient'
  color: string
  /** 渐变时的第二色 */
  color2?: string
}

/** 材质色板 */
export const MATERIAL_COLORS = [
  '#8b5cf6', '#6c8cff', '#22d3ee', '#34d399',
  '#f59e0b', '#ef4444', '#ec4899', '#f8fafc',
  '#0d0e11', '#c084fc', '#94a3b8', '#b45309',
]

/** 光照预设（ModelViewer 里按 id 应用） */
export const LIGHT_PRESETS: LightPreset[] = [
  { id: 'studio', name: '影棚三灯', icon: '💡', desc: '主光 + 补光 + 轮廓光，均衡展示' },
  { id: 'warm', name: '暖光', icon: '🟠', desc: '偏暖色调，适合家居 / 鞋服' },
  { id: 'cool', name: '冷光', icon: '🔵', desc: '偏冷色调，适合电子 / 汽车' },
  { id: 'dramatic', name: '戏剧光', icon: '🌗', desc: '强侧光 + 高对比，突出轮廓' },
]

/** 环境背景预设 */
export const ENV_PRESETS: EnvPreset[] = [
  { id: 'dark', name: '深空黑', icon: '⬛', desc: '纯黑背景，突出产品本体', type: 'color', color: '#0d0e11' },
  { id: 'studio', name: '影棚灰', icon: '🩶', desc: '中性灰，专业影棚感', type: 'color', color: '#1f2430' },
  { id: 'light', name: '纯净白', icon: '⬜', desc: '亮色背景，电商主图风格', type: 'color', color: '#e7eaf0' },
  { id: 'gradient', name: '紫蓝渐变', icon: '🌌', desc: '科技感渐变背景', type: 'gradient', color: '#312e81', color2: '#0ea5e9' },
]

function countInfo(group: THREE.Group): BuiltModel['info'] {
  let vertices = 0
  let triangles = 0
  const box = new THREE.Box3().setFromObject(group)
  group.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    const g = mesh.geometry as THREE.BufferGeometry
    const pos = g.getAttribute('position')
    if (pos) vertices += pos.count
    const idx = g.getIndex()
    triangles += (idx ? idx.count : pos ? pos.count : 0) / 3
  })
  const size = box.getSize(new THREE.Vector3())
  return {
    vertices,
    triangles: Math.round(triangles),
    size: { x: +size.x.toFixed(2), y: +size.y.toFixed(2), z: +size.z.toFixed(2) },
  }
}

function finish(group: THREE.Group, main: THREE.MeshStandardMaterial | null): BuiltModel {
  return { group, mainMaterial: main, info: countInfo(group) }
}

// ---------------------------------------------------------------------------
// 1. 电子产品 · 智能手机
// ---------------------------------------------------------------------------
function buildGadget(): BuiltModel {
  const g = new THREE.Group()
  const main = new THREE.MeshStandardMaterial({ color: '#8b5cf6', metalness: 0.35, roughness: 0.38 })

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.9, 0.09), main)
  g.add(body)

  const screenMat = new THREE.MeshStandardMaterial({ color: '#0b0d12', metalness: 0.6, roughness: 0.15 })
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.66, 0.02), screenMat)
  screen.position.z = 0.052
  g.add(screen)

  const lensMat = new THREE.MeshStandardMaterial({ color: '#111827', metalness: 0.9, roughness: 0.15 })
  const camRing = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 32), lensMat)
  camRing.rotation.x = Math.PI / 2
  camRing.position.set(0.28, 0.74, 0.052)
  g.add(camRing)
  const cam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 24), lensMat)
  cam.rotation.x = Math.PI / 2
  cam.position.set(0.28, 0.74, 0.062)
  g.add(cam)

  g.rotation.y = -0.35
  return finish(g, main)
}

// ---------------------------------------------------------------------------
// 2. 汽车 · 低多边形跑车
// ---------------------------------------------------------------------------
function buildCar(): BuiltModel {
  const g = new THREE.Group()
  const main = new THREE.MeshStandardMaterial({ color: '#ef4444', metalness: 0.65, roughness: 0.28 })

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 1.05), main)
  body.position.y = 0.5
  g.add(body)

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.42, 0.95), main)
  cabin.position.set(-0.15, 0.93, 0)
  g.add(cabin)

  const glassMat = new THREE.MeshStandardMaterial({ color: '#0f172a', metalness: 0.85, roughness: 0.08 })
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.32, 0.88), glassMat)
  glass.position.set(-0.15, 0.95, 0)
  g.add(glass)

  const wheelGeom = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 24)
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#0b0d12', roughness: 0.9 })
  const hubMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.2 })
  ;([0.62, -0.62] as const).forEach((x) => {
    ;([0.58, -0.58] as const).forEach((z) => {
      const w = new THREE.Mesh(wheelGeom, wheelMat)
      w.rotation.z = Math.PI / 2
      w.position.set(x, 0.28, z)
      g.add(w)
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.24, 16), hubMat)
      hub.rotation.z = Math.PI / 2
      hub.position.set(x, 0.28, z)
      g.add(hub)
    })
  })

  const lightMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fde68a', emissiveIntensity: 0.7 })
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.5), lightMat)
  head.position.set(1.0, 0.5, 0.3)
  g.add(head)
  const head2 = head.clone()
  head2.position.z = -0.3
  g.add(head2)

  g.rotation.y = 0.3
  return finish(g, main)
}

// ---------------------------------------------------------------------------
// 3. 鞋服 · 运动鞋
// ---------------------------------------------------------------------------
function buildSneaker(): BuiltModel {
  const g = new THREE.Group()
  const main = new THREE.MeshStandardMaterial({ color: '#22d3ee', metalness: 0.05, roughness: 0.6 })

  const sole = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.28, 2.4), main)
  sole.position.y = 0.14
  g.add(sole)

  const mid = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.3, 2.0), main)
  mid.position.y = 0.4
  g.add(mid)

  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 1.4), main)
  upper.position.set(0, 0.72, -0.25)
  g.add(upper)

  const toe = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.5), main)
  toe.position.set(0, 0.42, 1.05)
  g.add(toe)

  const soleMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.35 })
  const outsole = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 2.5), soleMat)
  outsole.position.y = -0.02
  g.add(outsole)

  const laceMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 })
  for (let i = -0.3; i <= 0.3; i += 0.2) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.08), laceMat)
    lace.position.set(0, 0.98, -0.3 + i * 1.2)
    g.add(lace)
  }

  g.rotation.y = 0.5
  return finish(g, main)
}

// ---------------------------------------------------------------------------
// 4. 家居 · 三人沙发
// ---------------------------------------------------------------------------
function buildSofa(): BuiltModel {
  const g = new THREE.Group()
  const main = new THREE.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.02, roughness: 0.85 })

  const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 1.1), main)
  base.position.y = 0.35
  g.add(base)

  const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.0, 0.3), main)
  back.position.set(0, 1.0, -0.4)
  g.add(back)

  const cushionMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.9 })
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 0.9), cushionMat)
  seat.position.set(0, 0.7, 0.05)
  g.add(seat)

  ;([-1.15, 1.15] as const).forEach((x) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.75, 1.1), main)
    arm.position.set(x, 0.75, 0)
    g.add(arm)
  })

  const legMat = new THREE.MeshStandardMaterial({ color: '#1f2937', metalness: 0.7, roughness: 0.3 })
  ;([-1.0, 1.0] as const).forEach((x) => {
    ;([-0.4, 0.4] as const).forEach((z) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.15, 12), legMat)
      leg.position.set(x, 0.08, z)
      g.add(leg)
    })
  })

  g.rotation.y = -0.4
  return finish(g, main)
}

// ---------------------------------------------------------------------------
// 5. 建筑 · 现代塔楼群
// ---------------------------------------------------------------------------
function buildBuilding(): BuiltModel {
  const g = new THREE.Group()
  const main = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.45, roughness: 0.5 })
  const glassMat = new THREE.MeshStandardMaterial({ color: '#1e3a5f', metalness: 0.85, roughness: 0.1 })

  const t1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.2, 1.3), main)
  t1.position.y = 1.6
  g.add(t1)
  const g1 = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.5, 1.35), glassMat)
  g1.position.y = 2.9
  g.add(g1)

  const t2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 1.0), main)
  t2.position.set(1.45, 1.1, 0.25)
  g.add(t2)
  const g2 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.4, 1.05), glassMat)
  g2.position.set(1.45, 1.9, 0.25)
  g.add(g2)

  const t3 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.4, 0.85), main)
  t3.position.set(-1.4, 0.7, -0.3)
  g.add(t3)

  const t4 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.8, 0.7), main)
  t4.position.set(-0.4, 0.9, 1.5)
  g.add(t4)

  const roofMat = new THREE.MeshStandardMaterial({ color: '#334155', metalness: 0.6, roughness: 0.4 })
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 1.15), roofMat)
  roof.position.y = 3.24
  g.add(roof)

  g.rotation.y = 0.2
  return finish(g, main)
}

/** 5 个产品展示模板 */
export const PRODUCT_TEMPLATES: ProductTemplate[] = [
  {
    id: 'gadget', name: '智能手机', icon: '📱', category: '电子产品',
    description: '圆润机身 + 屏幕 + 双摄，适合演示产品外观与材质',
    defaultColor: '#8b5cf6', build: buildGadget,
  },
  {
    id: 'car', name: '跑车', icon: '🚗', category: '汽车',
    description: '低多边形跑车 + 四轮 + 玻璃座舱 + 头灯',
    defaultColor: '#ef4444', build: buildCar,
  },
  {
    id: 'sneaker', name: '运动鞋', icon: '👟', category: '鞋服',
    description: '鞋底 / 鞋面 / 鞋带分层，适合鞋服类产品陈列',
    defaultColor: '#22d3ee', build: buildSneaker,
  },
  {
    id: 'sofa', name: '三人沙发', icon: '🛋️', category: '家居',
    description: '底座 + 靠背 + 扶手 + 坐垫 + 四腿，家居软装展示',
    defaultColor: '#f59e0b', build: buildSofa,
  },
  {
    id: 'building', name: '现代塔楼', icon: '🏢', category: '建筑',
    description: '高低塔楼群 + 玻璃幕墙，建筑方案可视化',
    defaultColor: '#94a3b8', build: buildBuilding,
  },
]
