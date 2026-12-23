<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { BuiltModel, LightPreset, EnvPreset } from '@/data/modelStudioDefs'

const emit = defineEmits<{
  (e: 'ready'): void
  (e: 'loading', v: boolean): void
  (e: 'error', msg: string): void
  (e: 'modelLoaded', info: BuiltModel['info'], name: string): void
}>()

const canvasRef = ref<HTMLDivElement | null>(null)
const status = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
const statusText = ref('')

let renderer: THREE.WebGLRenderer | null = null
let scene: THREE.Scene | null = null
let camera: THREE.PerspectiveCamera | null = null
let controls: OrbitControls | null = null
let rafId = 0
let currentGroup: THREE.Group | null = null
let mainMaterial: THREE.MeshStandardMaterial | null = null
let lightGroup: THREE.Group | null = null
let gridHelper: THREE.GridHelper | null = null
let envTexture: THREE.Texture | null = null
let pmrem: THREE.PMREMGenerator | null = null
let backgroundTex: THREE.Texture | null = null
let wireframeOn = false
let currentColor = '#8b5cf6'
let currentEnv: EnvPreset | null = null
let disposed = false

const resizeHandler = () => {
  if (!renderer || !camera || !canvasRef.value) return
  const w = canvasRef.value.clientWidth
  const h = canvasRef.value.clientHeight
  if (w === 0 || h === 0) return
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setSize(w, h)
}

function init() {
  const el = canvasRef.value
  if (!el) return
  const w = el.clientWidth || 1
  const h = el.clientHeight || 1

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(w, h)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.0
  renderer.outputColorSpace = THREE.SRGBColorSpace
  el.appendChild(renderer.domElement)

  scene = new THREE.Scene()
  scene.background = new THREE.Color('#0d0e11')

  camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100)
  camera.position.set(3.2, 2.2, 4.2)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.target.set(0, 0.7, 0)
  controls.minDistance = 0.6
  controls.maxDistance = 40
  controls.update()

  // 环境贴图（RoomEnvironment），让金属/玻璃材质有真实反射
  pmrem = new THREE.PMREMGenerator(renderer)
  envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envTexture

  lightGroup = new THREE.Group()
  scene.add(lightGroup)

  gridHelper = new THREE.GridHelper(8, 20, 0x2a3040, 0x1a2030)
  gridHelper.position.y = -0.01
  gridHelper.visible = true
  scene.add(gridHelper)

  applyLight('studio')
  window.addEventListener('resize', resizeHandler)
  animate()
  status.value = 'ready'
  emit('ready')
}

function animate() {
  if (disposed) return
  rafId = requestAnimationFrame(animate)
  controls?.update()
  if (renderer && scene && camera) renderer.render(scene, camera)
}

// ---------------------------------------------------------------------------
// 光照
// ---------------------------------------------------------------------------
function applyLight(presetId: string) {
  if (!lightGroup) return
  while (lightGroup.children.length) lightGroup.remove(lightGroup.children[0])

  const amb = new THREE.AmbientLight()
  const key = new THREE.DirectionalLight()
  key.position.set(4, 6, 3)
  key.intensity = 2.2
  const fill = new THREE.DirectionalLight()
  fill.position.set(-4, 2, 2)
  fill.intensity = 1.0
  const rim = new THREE.DirectionalLight()
  rim.position.set(0, 3, -5)
  rim.intensity = 1.4

  switch (presetId) {
    case 'warm':
      amb.color.set('#fff2e0'); amb.intensity = 0.9
      key.color.set('#ffd9a0'); key.intensity = 2.6
      fill.color.set('#ffb380'); fill.intensity = 1.2
      rim.color.set('#ff9e7a'); rim.intensity = 1.6
      break
    case 'cool':
      amb.color.set('#e0f0ff'); amb.intensity = 0.9
      key.color.set('#cfe4ff'); key.intensity = 2.6
      fill.color.set('#a8cfff'); fill.intensity = 1.2
      rim.color.set('#7ab8ff'); rim.intensity = 1.8
      break
    case 'dramatic':
      amb.color.set('#ffffff'); amb.intensity = 0.25
      key.color.set('#ffffff'); key.intensity = 4.0
      key.position.set(5, 2, 2)
      fill.intensity = 0.3
      rim.color.set('#c4b5fd'); rim.intensity = 2.0
      break
    case 'studio':
    default:
      amb.color.set('#ffffff'); amb.intensity = 0.7
      key.color.set('#ffffff'); key.intensity = 2.2
      fill.color.set('#dbeafe'); fill.intensity = 1.0
      rim.color.set('#e9d5ff'); rim.intensity = 1.4
      break
  }

  lightGroup.add(amb, key, fill, rim)
}

// ---------------------------------------------------------------------------
// 环境背景
// ---------------------------------------------------------------------------
function applyEnv(preset: EnvPreset) {
  if (!scene) return
  currentEnv = preset
  if (backgroundTex) {
    backgroundTex.dispose()
    backgroundTex = null
  }
  if (preset.type === 'gradient') {
    backgroundTex = makeGradientTexture(preset.color, preset.color2 || '#0ea5e9')
    scene.background = backgroundTex
  } else {
    scene.background = new THREE.Color(preset.color)
  }
}

function makeGradientTexture(c1: string, c2: string): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createLinearGradient(0, 0, 0, 512)
  grad.addColorStop(0, c1)
  grad.addColorStop(1, c2)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 16, 512)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// ---------------------------------------------------------------------------
// 模型加载
// ---------------------------------------------------------------------------
function clearModel() {
  if (currentGroup && scene) {
    scene.remove(currentGroup)
    disposeObject(currentGroup)
  }
  currentGroup = null
  mainMaterial = null
}

function disposeObject(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh) {
      mesh.geometry?.dispose()
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      mats.forEach((m) => {
        if (!m || Array.isArray(m)) return
        const sm = m as THREE.MeshStandardMaterial
        if (sm.map) sm.map.dispose()
        m.dispose()
      })
    }
  })
}

function fitToView(obj: THREE.Object3D) {
  if (!camera || !controls) return
  const box = new THREE.Box3().setFromObject(obj)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const maxDim = Math.max(size.x, size.y, size.z, 0.5)
  const dist = maxDim * 1.42
  camera.position.set(center.x + dist * 0.85, center.y + dist * 0.65, center.z + dist * 0.9)
  controls.target.copy(center)
  controls.minDistance = maxDim * 0.15
  controls.maxDistance = maxDim * 10
  controls.update()
}

function computeInfo(obj: THREE.Object3D): BuiltModel['info'] {
  let vertices = 0
  let triangles = 0
  const box = new THREE.Box3().setFromObject(obj)
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || !mesh.geometry) return
    const g = mesh.geometry as THREE.BufferGeometry
    const pos = g.getAttribute('position')
    if (pos) vertices += pos.count
    const idx = g.getIndex()
    triangles += (idx ? idx.count : pos ? pos.count : 0) / 3
  })
  const size = box.getSize(new THREE.Vector3())
  return { vertices, triangles: Math.round(triangles), size: { x: +size.x.toFixed(2), y: +size.y.toFixed(2), z: +size.z.toFixed(2) } }
}

function loadTemplate(built: BuiltModel) {
  if (!scene) return
  clearModel()
  currentGroup = built.group
  mainMaterial = built.mainMaterial
  if (mainMaterial && currentColor) mainMaterial.color.set(currentColor)
  scene.add(currentGroup)
  fitToView(currentGroup)
  // 内置模板名称由父组件（ModelStudio）持有，这里传空避免覆盖
  emit('modelLoaded', built.info, '')
}

async function loadFile(file: File) {
  if (!scene) return
  const name = file.name
  const ext = name.split('.').pop()?.toLowerCase() || ''
  emit('loading', true)
  status.value = 'loading'
  statusText.value = '正在解析模型…'
  try {
    let obj: THREE.Object3D | null = null
    if (ext === 'glb' || ext === 'gltf') {
      obj = await loadGLTF(file)
    } else if (ext === 'obj') {
      obj = await loadOBJ(file)
    } else {
      throw new Error('不支持的格式：仅支持 .glb / .gltf / .obj')
    }
    clearModel()
    // 包裹进 group 便于统一操作
    currentGroup = new THREE.Group()
    currentGroup.add(obj)
    // 上传模型默认给一个中性材质颜色，避免纯黑
    normalizeUploadedMaterials(obj)
    scene.add(currentGroup)
    fitToView(currentGroup)
    const info = computeInfo(currentGroup)
    emit('modelLoaded', info, name)
    status.value = 'ready'
  } catch (e) {
    const msg = e instanceof Error ? e.message : '模型加载失败'
    status.value = 'error'
    statusText.value = msg
    emit('error', msg)
  } finally {
    emit('loading', false)
  }
}

function loadGLTF(file: File): Promise<THREE.Object3D> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    new GLTFLoader().load(
      url,
      (gltf) => {
        URL.revokeObjectURL(url)
        resolve(gltf.scene)
      },
      undefined,
      (e: unknown) => {
        URL.revokeObjectURL(url)
        const msg = e instanceof Error ? e.message : '文件损坏'
        reject(new Error('GLTF/GLB 解析失败：' + msg))
      },
    )
  })
}

function loadOBJ(file: File): Promise<THREE.Object3D> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    new OBJLoader().load(
      url,
      (obj) => {
        URL.revokeObjectURL(url)
        resolve(obj)
      },
      undefined,
      (e: unknown) => {
        URL.revokeObjectURL(url)
        const msg = e instanceof Error ? e.message : '文件损坏'
        reject(new Error('OBJ 解析失败：' + msg))
      },
    )
  })
}

function normalizeUploadedMaterials(obj: THREE.Object3D) {
  obj.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh || !mesh.material) return
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    mats.forEach((m) => {
      const sm = m as THREE.MeshStandardMaterial
      if (sm && sm.isMeshStandardMaterial) {
        // 只保证材质类型，保留原贴图与颜色
        if (!sm.map && sm.color.getHex() === 0) sm.color.set('#94a3b8')
      }
    })
  })
}

// ---------------------------------------------------------------------------
// 交互 API（供父组件调用）
// ---------------------------------------------------------------------------
function setColor(color: string) {
  currentColor = color
  if (mainMaterial) {
    mainMaterial.color.set(color)
  } else {
    scene?.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (mesh.isMesh) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        mats.forEach((m) => {
          const sm = m as THREE.MeshStandardMaterial
          if (sm?.isMeshStandardMaterial && !sm.map) sm.color.set(color)
        })
      }
    })
  }
}

function setWireframe(v: boolean) {
  wireframeOn = v
  scene?.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      mats.forEach((m) => {
        const sm = m as THREE.MeshStandardMaterial
        if (sm) sm.wireframe = v
      })
    }
  })
}

function setGrid(v: boolean) {
  if (gridHelper) gridHelper.visible = v
}

function resetView() {
  if (!currentGroup) {
    camera?.position.set(3.2, 2.2, 4.2)
    controls?.target.set(0, 0.7, 0)
  } else {
    fitToView(currentGroup)
  }
  controls?.update()
}

function setLight(presetId: string) {
  applyLight(presetId)
}

function setEnv(preset: EnvPreset) {
  applyEnv(preset)
}

function getInfo() {
  if (!currentGroup) return null
  return computeInfo(currentGroup)
}

function dispose() {
  disposed = true
  cancelAnimationFrame(rafId)
  window.removeEventListener('resize', resizeHandler)
  clearModel()
  if (gridHelper) {
    gridHelper.geometry.dispose()
    gridHelper.material.dispose()
  }
  if (backgroundTex) backgroundTex.dispose()
  if (envTexture) envTexture.dispose()
  pmrem?.dispose()
  controls?.dispose()
  renderer?.dispose()
  if (renderer?.domElement.parentElement) renderer.domElement.parentElement.removeChild(renderer.domElement)
  renderer = null
  scene = null
  camera = null
  controls = null
}

onMounted(() => {
  try {
    init()
  } catch (e) {
    status.value = 'error'
    statusText.value = '当前浏览器不支持 WebGL，无法渲染 3D 场景'
    emit('error', statusText.value)
  }
})

onBeforeUnmount(() => dispose())

function capture(){
 if(!renderer||!camera||!scene)return
 renderer.render(scene,camera)
 const a=document.createElement('a')
 a.download='AI-Studio-3D.png'
 a.href=renderer.domElement.toDataURL('image/png')
 a.click()
}
function turntable(rotate:boolean){
 if(controls)controls.autoRotate=rotate
}
defineExpose({
 capture,turntable,
  loadTemplate,
  loadFile,
  setColor,
  setWireframe,
  setGrid,
  resetView,
  setLight,
  setEnv,
  getInfo,
  get wireframe() {
    return wireframeOn
  },
})
</script>

<template>
  <div ref="canvasRef" class="relative w-full h-full overflow-hidden bg-ink-950">
    <!-- 覆盖状态层 -->
    <div
      v-if="status !== 'ready'"
      class="absolute inset-0 z-10 grid place-items-center pointer-events-none"
    >
      <div v-if="status === 'idle'" class="text-center text-faint">
        <div class="w-12 h-12 mx-auto mb-3 rounded-2xl border border-line2 grid place-items-center">
          <span class="text-2xl">🧊</span>
        </div>
        <p class="text-[13px]">选择左侧模板或上传模型开始预览</p>
      </div>
      <div v-else-if="status === 'loading'" class="text-center">
        <div class="w-8 h-8 mx-auto mb-3 rounded-full border-2 border-line2 border-t-brand animate-spin" />
        <p class="text-[13px] text-muted">{{ statusText }}</p>
      </div>
      <div v-else class="text-center px-6">
        <div class="w-10 h-10 mx-auto mb-3 rounded-xl bg-bad/15 text-bad grid place-items-center text-xl">!</div>
        <p class="text-[13px] text-bad">{{ statusText }}</p>
      </div>
    </div>
  </div>
</template>
