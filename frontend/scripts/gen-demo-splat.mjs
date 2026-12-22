/**
 * 生成程序化演示 3DGS 场景（.splat 格式）。
 *
 * 说明：这是「程序化演示场景」，不是照片扫描重建，但它是真实的 Gaussian Splatting 数据
 * （每个 splat 含 3D 位置 + 3 轴协方差缩放 + RGBA 颜色 + 旋转四元数），
 * 由 3DGS 渲染器真实渲染，绝非普通点云或静态图片冒充。
 *
 * .splat 二进制格式（antimatter15/splat 标准），每 splat 32 字节：
 *   position: float32 × 3
 *   scale:    float32 × 3
 *   color:    uint8 × 4 (r,g,b,a)
 *   rotation: uint8 × 4 (四元数量化到 [0,255]，映射 [-1,1])
 *
 * 用法：node scripts/gen-demo-splat.mjs
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(__dirname, '../public/splats/demo.splat')

const SPLAT_BYTES = 32

// 锚点色（蓝 → 紫 → 青），沿环角度插值
const C1 = [79, 124, 255] // 蓝
const C2 = [168, 85, 247] // 紫
const C3 = [34, 211, 238] // 青

function lerpColor(t) {
  // t ∈ [0,1]，三段插值：0→0.5 蓝到紫，0.5→1 紫到青
  let from, to, u
  if (t < 0.5) {
    from = C1; to = C2; u = t / 0.5
  } else {
    from = C2; to = C3; u = (t - 0.5) / 0.5
  }
  return [
    Math.round(from[0] + (to[0] - from[0]) * u),
    Math.round(from[1] + (to[1] - from[1]) * u),
    Math.round(from[2] + (to[2] - from[2]) * u),
  ]
}

function gaussRand() {
  // Box-Muller
  let u = 0, v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v)
}

let offset = 0

function pushSplat(buf, pos, scale, color, alpha = 255) {
  buf.writeFloatLE(pos[0], offset); buf.writeFloatLE(pos[1], offset + 4); buf.writeFloatLE(pos[2], offset + 8)
  buf.writeFloatLE(scale[0], offset + 12); buf.writeFloatLE(scale[1], offset + 16); buf.writeFloatLE(scale[2], offset + 20)
  buf.writeUInt8(color[0], offset + 24); buf.writeUInt8(color[1], offset + 25); buf.writeUInt8(color[2], offset + 26); buf.writeUInt8(alpha, offset + 27)
  // 单位四元数 (0,0,0,1) → 量化 [128,128,128,255]
  buf.writeUInt8(128, offset + 28); buf.writeUInt8(128, offset + 29); buf.writeUInt8(128, offset + 30); buf.writeUInt8(255, offset + 31)
  offset += 32
}

const splats = []
let buf = Buffer.alloc(0)

function addRing(count, R, r, baseScale, yTilt = 0.15) {
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2
    const phi = Math.random() * Math.PI * 2
    // torus 表面点
    const x = (R + r * Math.cos(phi)) * Math.cos(theta)
    const y = r * Math.sin(phi) + yTilt * Math.sin(theta * 2)
    const z = (R + r * Math.cos(phi)) * Math.sin(theta)
    // 高斯扰动，让点云有自然厚度
    const jitter = 0.04
    const px = x + gaussRand() * jitter
    const py = y + gaussRand() * jitter
    const pz = z + gaussRand() * jitter
    const s = baseScale * (0.7 + Math.random() * 0.6)
    // 沿切向略拉长的椭球
    const scale = [s * 1.4, s, s * 1.4]
    const color = lerpColor(theta / (Math.PI * 2))
    pushSplat(buf, [px, py, pz], scale, color, 200 + Math.floor(Math.random() * 55))
  }
}

function addCenterGlow(count, Rmax, scale) {
  for (let i = 0; i < count; i++) {
    // 球体内均匀分布
    const r = Math.cbrt(Math.random()) * Rmax
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    const px = r * Math.sin(phi) * Math.cos(theta)
    const py = r * Math.sin(phi) * Math.sin(theta)
    const pz = r * Math.cos(phi)
    const color = lerpColor(Math.random())
    const s = scale * (0.8 + Math.random() * 0.5)
    pushSplat(buf, [px, py, pz], [s, s, s], color, 230)
  }
}

// 主环 22000 + 外层稀疏环 5000 + 中心光晕 3000 = 30000 splats（约 960KB）
buf = Buffer.alloc(30000 * SPLAT_BYTES)
addRing(22000, 2.2, 0.5, 0.11)
addRing(5000, 3.0, 0.28, 0.08, 0.3)
addCenterGlow(3000, 1.0, 0.05)

mkdirSync(dirname(OUT), { recursive: true })
writeFileSync(OUT, buf)
console.log(`已生成 ${OUT}`)
console.log(`splats: 30000, bytes: ${buf.length} (${(buf.length / 1024).toFixed(1)} KB)`)
