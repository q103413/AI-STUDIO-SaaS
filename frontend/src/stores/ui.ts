import type { Lab } from '@/labs/suite/catalog'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { api } from '@/api'
import type { PublicSettings } from '@/types'

export interface Toast {
  id: number
  type: 'ok' | 'err' | 'info'
  title: string
  msg?: string
}

export const useUiStore = defineStore('ui', () => {
  const toasts = ref<Toast[]>([])
  // 积分充值面板是全局弹窗：顶栏、积分不足提示都能打开它
  const sharedIdea=ref('')
  const featuredModel=ref<{index:number;color:string;expanded:boolean}|null>(null)
  const motionRecipe=ref('')
  const labImport=ref('')
  const openShelf=ref(false)
  function openBoard(image=''){labImport.value=image;view.value='board'}
  function localWorks(){openShelf.value=true;view.value='gallery'}
  const canvasImport=ref('')
  const pointsOpen = ref(false)
  // 命令面板（Ctrl+K）：顶栏按钮、全局快捷键共用
  const paletteOpen = ref(false)
  // 成就墙（我的创作）：顶栏头像菜单、命令面板共用
  const achievementsOpen = ref(false)
  // 顶层视图：首页 / 工作台 / 管理后台 / Agent Studio / 作品画廊 / 3D 模型工坊 / AI 画布 / Astra 体验 / 多模态实验室 / AI 导演工作站 / 3D 世界工坊
  const lab = ref<Lab>('host')
  const briefIndex = ref(-1)
  function openLab(id:Lab,index=-1){
    briefIndex.value=index
    lab.value=id
    view.value='suite'
    window.scrollTo(0,0)
  }
  const view = ref<'suite' | 'home' | 'workbench' | 'admin' | 'agent' | 'gallery' | 'modelstudio' | 'canvas' | 'astra' | 'multimodal' | 'director' | 'gaussian' | 'motion' | 'board'>('home')
  // 站点公开配置（后台可改）：公告、是否开放注册、注册赠送积分
  const site = ref<PublicSettings | null>(null)
  const siteName = computed(() => site.value?.site_name || 'AI Studio Workbench')
  const announcement = computed(() => site.value?.announcement || '')
  const registerEnabled = computed(() => site.value?.register_enabled !== false)
  const signupBonus = computed(() => site.value?.signup_bonus_points ?? 300)
  let seed = 1

  function push(type: Toast['type'], title: string, msg?: string) {
    const id = seed++
    toasts.value.push({ id, type, title, msg })
    setTimeout(() => dismiss(id), 4200)
  }

  function dismiss(id: number) {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }

  /** 拉取公开站点配置；失败时静默用默认值，不阻塞主流程 */
  async function loadSite() {
    try {
      site.value = await api.publicSettings()
    } catch {
      /* 后端未启动 / 老版本后端时保持默认 */
    }
    return site.value
  }

  return {
    lab,openLab,briefIndex,toasts,
    sharedIdea,featuredModel,motionRecipe,localWorks,openShelf,openBoard,labImport,canvasImport,pointsOpen,
    paletteOpen,
    achievementsOpen,
    view,
    site,
    siteName,
    announcement,
    registerEnabled,
    signupBonus,
    push,
    dismiss,
    loadSite,
    openPoints: () => (pointsOpen.value = true),
    closePoints: () => (pointsOpen.value = false),
    openPalette: () => (paletteOpen.value = true),
    closePalette: () => (paletteOpen.value = false),
    togglePalette: () => (paletteOpen.value = !paletteOpen.value),
    openAchievements: () => (achievementsOpen.value = true),
    closeAchievements: () => (achievementsOpen.value = false),
    goWorkbench: () => {
      view.value = 'workbench'
      // 后台可能改过公告 / 注册开关，回来时重新拉一次公开配置
      loadSite()
    },
    goHome: () => {
      view.value = 'home'
      loadSite()
    },
    goAdmin: () => (view.value = 'admin'),
    goAgent: () => {
      view.value = 'agent'
      loadSite()
    },
    goGallery: () => {
      view.value = 'gallery'
      loadSite()
    },
    goModelStudio: () => {
      view.value = 'modelstudio'
      loadSite()
    },
    goCanvas: () => {
      view.value = 'canvas'
      loadSite()
    },
    goAstra: () => {
      view.value = 'astra'
      loadSite()
    },
    goMultimodal: () => {
      view.value = 'multimodal'
      loadSite()
    },
    goDirector: () => {
      view.value = 'director'
      loadSite()
    },
    goGaussian: () => {
      view.value = 'gaussian'
      loadSite()
    },
    ok: (t: string, m?: string) => push('ok', t, m),
    err: (t: string, m?: string) => push('err', t, m),
    info: (t: string, m?: string) => push('info', t, m),
  }
})
