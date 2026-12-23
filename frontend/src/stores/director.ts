import {visiting} from '@/api/experience'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '@/api'
import type { Plan } from '@/types'
import {
  buildDirectorDemo,
  type CharacterItem,
  type DirectorMeta,
  type DirectorShot,
  type SceneItem,
} from '@/data/directorDefs'

const storageKey = () => (visiting.value ? "guest-" : "") + 'ai-studio-director'

interface Persisted {
  brief: string
  shotCount: number
  ratio: string
  style: string
  plan: Plan | null
  shots: DirectorShot[]
  meta: DirectorMeta
  scenes: SceneItem[]
  characters: CharacterItem[]
}

function emptyMeta(): DirectorMeta {
  return { analysis: '', outline: '', music: '', productionPlan: [] }
}

function loadPersisted(): Persisted | null {
  try {
    const raw = localStorage.getItem(storageKey())
    return raw ? (JSON.parse(raw) as Persisted) : null
  } catch {
    return null
  }
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`
}

export const useDirectorStore = defineStore('director', () => {
  const saved = loadPersisted()

  const brief = ref(saved?.brief ?? '')
  const shotCount = ref(saved?.shotCount ?? 4)
  const ratio = ref(saved?.ratio ?? '16:9')
  const style = ref(saved?.style ?? '电影级光影')
  const plan = ref<Plan | null>(saved?.plan ?? null)
  const shots = ref<DirectorShot[]>(saved?.shots ?? [])
  const meta = ref<DirectorMeta>(saved?.meta ?? emptyMeta())
  const scenes = ref<SceneItem[]>(saved?.scenes ?? [])
  const characters = ref<CharacterItem[]>(saved?.characters ?? [])
  const loading = ref(false)

  /** 分镜来源：真实 AI（后端 /api/agent/plan）或演示项目 */
  const source = ref<'ai' | 'demo' | 'none'>(saved?.plan ? 'ai' : saved?.shots.length ? 'demo' : 'none')

  const totalDuration = computed(() => shots.value.reduce((s, x) => s + (x.duration || 0), 0))
  const selectedIndex = ref(0)
  const selectedShot = computed(() => shots.value[selectedIndex.value] ?? null)

  function persist() {
    try {
      const data: Persisted = {
        brief: brief.value,
        shotCount: shotCount.value,
        ratio: ratio.value,
        style: style.value,
        plan: plan.value,
        shots: shots.value,
        meta: meta.value,
        scenes: scenes.value,
        characters: characters.value,
      }
      localStorage.setItem(storageKey(), JSON.stringify(data))
    } catch {
      /* ignore */
    }
  }

  function renumber() {
    shots.value.forEach((s, i) => (s.index = i + 1))
  }

  /** 真实 AI 分镜：调后端 /api/agent/plan */
  async function runPlan() {
    const b = brief.value.trim()
    if (!b) return
    loading.value = true
    try {
      const p = await api.plan({
        brief: b,
        task_type: 'video',
        style: style.value,
        ratio: ratio.value,
        shot_count: shotCount.value,
      })
      plan.value = p
      const demo = buildDirectorDemo(b, p.shots)
      shots.value = demo.directorShots
      meta.value = demo.meta
      scenes.value = demo.scenes
      characters.value = demo.characters
      source.value = 'ai'
      selectedIndex.value = 0
      persist()
    } finally {
      loading.value = false
    }
  }

  /** 本地示例只用于编辑和预演，不提交生成任务。 */
  function loadDemo() {
    const beats = [
      ['海边拾信', '暮色里，旅人在海边拾起一封泛白的信', '那封信，来自天空。'],
      ['飞鱼引路', '银白飞鱼越过晨雾，朝云海深处游去', '它说，跟随发光的鱼。'],
      ['潮水倒映', '旅人的脚步在浅滩荡开层层涟漪', '海水映出另一个世界。'],
      ['穿过云海', '云层裂开一道光，远处群山苏醒', '原来云海也有潮汐。'],
    ]
    brief.value = '云海来信，旅人跟随飞鱼寻找寄信人'
    const demo = buildDirectorDemo(brief.value, beats.map(([title,prompt],i)=>({
      title,prompt,index:i+1,duration:[3,4,3,5][i],ratio:ratio.value,model_id:'',
    })))
    plan.value = null
    shotCount.value = beats.length
    shots.value = demo.directorShots.map((s,i)=>({...s,narration:beats[i][2]}))
    meta.value = demo.meta
    scenes.value = demo.scenes
    characters.value = demo.characters
    source.value = 'demo'
    selectedIndex.value = 0
    persist()
  }

  function clearAll() {
    plan.value = null
    shots.value = []
    meta.value = emptyMeta()
    scenes.value = []
    characters.value = []
    source.value = 'none'
    selectedIndex.value = 0
    persist()
  }

  /* ---------- 镜头编辑 ---------- */
  function updateShot(i: number, patch: Partial<DirectorShot>) {
    const s = shots.value[i]
    if (!s) return
    shots.value[i] = { ...s, ...patch }
    persist()
  }

  function updateDuration(i: number, val: number) {
    const v = Math.max(1, Math.min(30, Math.round(val) || 5))
    updateShot(i, { duration: v })
  }

  function addShot() {
    const last = shots.value[shots.value.length - 1]
    const s: DirectorShot = {
      index: shots.value.length + 1,
      title: `镜头 ${shots.value.length + 1}`,
      prompt: '',
      duration: last?.duration ?? 5,
      model_id: last?.model_id ?? '',
      ratio: ratio.value,
      camera: 'static',
      narration: '',
      sceneId: scenes.value[0]?.id ?? '',
    }
    shots.value.push(s)
    selectedIndex.value = shots.value.length - 1
    persist()
  }

  function removeShot(i: number) {
    if (shots.value.length <= 1) return
    shots.value.splice(i, 1)
    renumber()
    if (selectedIndex.value >= shots.value.length) selectedIndex.value = shots.value.length - 1
    persist()
  }

  function moveShot(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= shots.value.length) return
    const tmp = shots.value[i]
    shots.value[i] = shots.value[j]
    shots.value[j] = tmp
    renumber()
    persist()
  }

  function selectShot(i: number) {
    selectedIndex.value = Math.max(0, Math.min(i, shots.value.length - 1))
  }

  /* ---------- 元数据编辑 ---------- */
  function updateMeta(key: keyof DirectorMeta, val: string | string[]) {
    meta.value = { ...meta.value, [key]: val }
    persist()
  }

  function updateProductionPlan(idx: number, val: string) {
    const arr = [...meta.value.productionPlan]
    arr[idx] = val
    updateMeta('productionPlan', arr)
  }

  function addPlanLine() {
    updateMeta('productionPlan', [...meta.value.productionPlan, ''])
  }

  /* ---------- 场景管理 ---------- */
  function addScene() {
    scenes.value.push({
      id: uid('sc'),
      name: `场景 ${scenes.value.length + 1}`,
      location: '',
      time: '',
      desc: '',
      tone: scenes.value.length % 6,
    })
    persist()
  }

  function updateScene(id: string, patch: Partial<SceneItem>) {
    scenes.value = scenes.value.map((s) => (s.id === id ? { ...s, ...patch } : s))
    persist()
  }

  function removeScene(id: string) {
    scenes.value = scenes.value.filter((s) => s.id !== id)
    persist()
  }

  /* ---------- 角色参考 ---------- */
  function addCharacter() {
    characters.value.push({
      id: uid('ch'),
      name: `角色 ${characters.value.length + 1}`,
      role: '',
      desc: '',
      tone: characters.value.length % 6,
    })
    persist()
  }

  function updateCharacter(id: string, patch: Partial<CharacterItem>) {
    characters.value = characters.value.map((c) => (c.id === id ? { ...c, ...patch } : c))
    persist()
  }

  function removeCharacter(id: string) {
    characters.value = characters.value.filter((c) => c.id !== id)
    persist()
  }

  return {
    brief, shotCount, ratio, style, plan, shots, meta, scenes, characters, loading, source,
    totalDuration, selectedIndex, selectedShot,
    runPlan, loadDemo, clearAll,
    updateShot, updateDuration, addShot, removeShot, moveShot, selectShot,
    updateMeta, updateProductionPlan, addPlanLine,
    addScene, updateScene, removeScene,
    addCharacter, updateCharacter, removeCharacter,
  }
})
