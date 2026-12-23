<script setup lang="ts">
import {paletteOf} from '@/labs/collage'
import StartCards from '@/components/StartCards.vue'
import {copyText} from '@/copyText'
import {useUiStore} from '@/stores/ui'
import { computed, ref, watch } from 'vue'
import {
  FileAudio,
  FileVideo,
  Image as ImageIcon,
  Pause,
  Play,
  Sparkles,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-vue-next'
import TopBar from '@/components/TopBar.vue'
import AudioWaveform from '@/components/multimodal/AudioWaveform.vue'
import MediaTimeline from '@/components/multimodal/MediaTimeline.vue'
import { useMultimodalStore } from '@/stores/multimodal'
import type { MediaKind } from '@/data/multimodalDefs'

const store = useMultimodalStore()

const imgInput = ref<HTMLInputElement | null>(null)
const videoInput = ref<HTMLInputElement | null>(null)
const audioInput = ref<HTMLInputElement | null>(null)
const videoRef = ref<HTMLVideoElement | null>(null)
const audioRef = ref<HTMLAudioElement | null>(null)
const playing = ref(false)
const currentTime = ref(0)
const duration = ref(0)

const isVideo = computed(() => store.activeFile?.kind === 'video')
const isImage = computed(() => store.activeFile?.kind === 'image')
const isAudio = computed(() => store.activeFile?.kind === 'audio')

function onUpload(e: Event, kind: MediaKind) {
  const input = e.target as HTMLInputElement
  const f = input.files?.[0]
  if (!f) return
  const url = URL.createObjectURL(f)
  store.addFile(kind, f.name, url, f.size)
  currentTime.value = 0
  playing.value = false
  input.value = ''
}

function togglePlay() {
  if (isVideo.value && videoRef.value) {
    if (videoRef.value.paused) videoRef.value.play()
    else videoRef.value.pause()
  } else if (isAudio.value && audioRef.value) {
    if (audioRef.value.paused) audioRef.value.play()
    else audioRef.value.pause()
  }
}

function onTimeUpdate() {
  if (isVideo.value && videoRef.value) currentTime.value = videoRef.value.currentTime
  else if (isAudio.value && audioRef.value) currentTime.value = audioRef.value.currentTime
}

function onLoadedMeta() {
  if (isVideo.value && videoRef.value) duration.value = Number.isFinite(videoRef.value.duration) ? videoRef.value.duration : 0
  else if (isAudio.value && audioRef.value) duration.value = Number.isFinite(audioRef.value.duration) ? audioRef.value.duration : 0
}

function seek(t: number) {
  if (isVideo.value && videoRef.value) videoRef.value.currentTime = t
  else if (isAudio.value && audioRef.value) audioRef.value.currentTime = t
  currentTime.value = t
}

function fmtSize(n: number): string {
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

function fmtTime(t: number): string {
  const m = Math.floor(t / 60)
  const s = Math.floor(t % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

function kindIcon(k: MediaKind) {
  if (k === 'image') return ImageIcon
  if (k === 'audio') return FileAudio
  return FileVideo
}
const drawer = ref<'left'|'right'|''>('')
const samples=[
 {name:'云海来信',caption:'琥珀与深蓝',src:'/heroes/sky.webp'},
 {name:'国风绘卷',caption:'东方色彩',src:'/heroes/guochao.jpg'},
 {name:'雨夜街头',caption:'霓虹光影',src:'/thumbs/music-2.jpg'}
]
const ui=useUiStore()
const colors=ref<string[]>([])
const dimensions=ref('')
watch(()=>store.activeFileId,()=>{
 colors.value=[]
 dimensions.value=''
 drawer.value=''
 currentTime.value=duration.value=0
 playing.value=false
})
async function useSample(i:number){
 const {name,src}=samples[i]
 const found=store.files.find(f=>f.url===src)
 if(found){store.selectFile(found.id);return}
 try{
  const res=await fetch(src)
  if(!res.ok)throw Error()
  store.addFile('image',name,src,(await res.blob()).size)
 }catch{ui.err('示例加载失败')}
}
function extract(event:Event){
 const img=event.target as HTMLImageElement
 dimensions.value=img.naturalWidth+' × '+img.naturalHeight
 colors.value=paletteOf(img)
}
async function copyColor(color:string){
 try{await copyText(color);ui.ok('已复制 '+color)}catch{ui.info(color)}
}
</script>

<template>
  <div class="h-screen w-full flex flex-col overflow-hidden bg-ink-950">
    <TopBar />

    <div class="dock-tools"><button type="button" :aria-expanded="drawer==='left'" @click="drawer=drawer==='left'?'':'left'">媒体库 {{drawer==='left'?'×':'＋'}}</button><button type="button" :aria-expanded="drawer==='right'" @click="drawer=drawer==='right'?'':'right'">分析示例 {{drawer==='right'?'×':'＋'}}</button></div>
    <div class="panel-dock flex-1 flex min-h-0 " :data-drawer="drawer" @keydown.esc="drawer=''">
    <button v-if="drawer" aria-label="关闭面板" class="dock-cover" @click="drawer=''" />
      <!-- 左栏：上传 + 文件列表 -->
      <aside class="w-[220px] shrink-0 border-r border-line/70 bg-ink-900 flex flex-col">
        <div class="p-2.5 space-y-1.5 border-b border-line/70">
          <p class="text-[11px] font-medium text-faint">上传媒体</p>
          <button class="btn-ghost w-full h-8 justify-start text-[12px] gap-2" @click="imgInput?.click()">
            <ImageIcon class="w-3.5 h-3.5" />上传图片
          </button>
          <button class="btn-ghost w-full h-8 justify-start text-[12px] gap-2" @click="videoInput?.click()">
            <FileVideo class="w-3.5 h-3.5" />上传视频
          </button>
          <button class="btn-ghost w-full h-8 justify-start text-[12px] gap-2" @click="audioInput?.click()">
            <FileAudio class="w-3.5 h-3.5" />上传音频
          </button>
          <input ref="imgInput" type="file" accept="image/*" class="hidden" @change="onUpload($event, 'image')" />
          <input ref="videoInput" type="file" accept="video/*" class="hidden" @change="onUpload($event, 'video')" />
          <input ref="audioInput" type="file" accept="audio/*" class="hidden" @change="onUpload($event, 'audio')" />
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto p-2 space-y-1">
          <p class="text-[10px] text-faint px-1">已上传（{{ store.files.length }}）</p>
          <div
            v-for="f in store.files"
            :key="f.id"
            class="group flex items-center gap-2 rounded-lg px-2 py-1.5 cursor-pointer transition"
            :class="store.activeFileId === f.id ? 'bg-brand/15 border border-brand/40' : 'border border-transparent hover:bg-ink-850'"
            @click="store.selectFile(f.id)"
          >
            <component :is="kindIcon(f.kind)" class="w-3.5 h-3.5 shrink-0 text-muted" />
            <div class="flex-1 min-w-0">
              <p class="text-[11px] text-txt truncate">{{ f.name }}</p>
              <p class="text-[9.5px] text-faint">{{ fmtSize(f.size) }}</p>
            </div>
            <button class="btn-icon !w-5 !h-5 shrink-0 opacity-0 group-hover:opacity-100" title="移除" @click.stop="store.removeFile(f.id)">
              <Trash2 class="w-3 h-3" />
            </button>
          </div>
          <p v-if="!store.files.length" class="text-[10px] text-faint text-center py-6 leading-relaxed">
            上传图片 / 视频 / 音频<br />体验多模态理解
          </p>
        </div>
      </aside>

      <!-- 中央：媒体播放器 + 时间轴 -->
      <main class="flex-1 flex flex-col min-w-0">
        <!-- 媒体区 -->
        <div class="flex-1 min-h-0 flex items-center justify-center p-4 relative">
          <!-- 空态 -->
          <div v-if="!store.activeFile" class="w-full h-full overflow-y-auto flex md:p-6">
<StartCards title="从画面中提取灵感" note="打开图片提取主色，点击色卡复制色值。也可以导入视频或音频，编辑时间轴并导出字幕。" :entries="samples" @select="useSample">
<div class="flex gap-2 flex-wrap"><button class="btn-primary" @click="imgInput?.click()">导入图片</button>
<button class="btn-ghost" @click="videoInput?.click()">导入视频</button><button class="btn-ghost" @click="audioInput?.click()">导入音频</button></div>
</StartCards>
</div>
<div v-else-if="isImage" class="w-full h-full min-h-0 flex flex-col gap-4 items-center justify-center">
<img :key="store.activeFile.id" :src="store.activeFile.url" @load="extract" class="min-h-0 object-contain max-w-full rounded-xl" :alt="store.activeFile.name"/>
<div class="max-w-full"><div class="text-xs text-muted mb-3">{{dimensions}}　{{fmtSize(store.activeFile.size)}}　·　点击复制主色</div>
<div class="flex gap-1.5"><button v-for="color in colors" :key="color" class="flex-1 min-w-0 text-[10px] sm:text-xs text-muted hover:text-white font-mono" @click="copyColor(color)"><span class="block h-10 w-full sm:w-24 rounded-lg mb-1 border border-white/10" :style="{background:color}"/>{{ color }}</button></div>
</div></div>
<div v-else-if="isVideo" class="relative max-w-full max-h-full w-full h-full flex flex-col items-center justify-center">
            <video
              ref="videoRef"
              :src="store.activeFile.url"
              class="max-w-full max-h-[calc(100%-40px)] rounded-xl border border-line/70 bg-black"
              controls
              @timeupdate="onTimeUpdate"
              @loadedmetadata="onLoadedMeta" @durationchange="onLoadedMeta"
              @play="playing = true"
              @pause="playing = false"
            ></video>
          </div>

          <!-- 音频 -->
          <div v-else-if="isAudio" class="w-full max-w-xl">
            <div class="rounded-xl border border-line/70 bg-ink-900 p-4">
              <div class="flex items-center gap-3 mb-3">
                <button class="btn-primary !w-10 !h-10 rounded-full grid place-items-center" @click="togglePlay">
                  <Pause v-if="playing" class="w-4 h-4" />
                  <Play v-else class="w-4 h-4 translate-x-[1px]" />
                </button>
                <div class="min-w-0">
                  <p class="text-[12px] text-txt truncate">{{ store.activeFile.name }}</p>
                  <p class="text-[10px] text-faint tabular-nums">{{ fmtTime(currentTime) }} / {{ fmtTime(duration) }}</p>
                </div>
              </div>
              <div class="h-16 rounded-lg overflow-hidden border border-line/70 bg-ink-950">
                <AudioWaveform :src="store.activeFile.url" />
              </div>
              <audio ref="audioRef" :src="store.activeFile.url" class="hidden" @timeupdate="onTimeUpdate" @loadedmetadata="onLoadedMeta" @durationchange="onLoadedMeta" @play="playing = true" @pause="playing = false"></audio>
            </div>
          </div>
        </div>

        <!-- 底部时间轴 -->
        <div v-if="store.activeFile && !isImage" class="h-[190px] shrink-0 border-t border-line/70 bg-ink-900/60">
          <MediaTimeline
            :subtitles="store.subtitles"
            :duration="duration"
            :current-time="currentTime"
            @seek="seek"
            @update="store.updateSubtitle"
            @add="store.addSubtitle"
            @remove="store.removeSubtitle"
          />
        </div>
      </main>

      <!-- 右栏：AI 分析示例 -->
      <aside class="w-[280px] shrink-0 border-l border-line/70 bg-ink-900 flex flex-col">
        <div class="h-10 px-3 flex items-center gap-1.5 border-b border-line/70 shrink-0">
          <Sparkles class="w-3.5 h-3.5 text-brand-soft" />
          <span class="text-[12px] font-medium text-txt">AI 分析示例</span>
          <span class="ml-auto chip text-[10px] bg-warn/15 text-warn border border-warn/30 gap-1">
            <WifiOff class="w-3 h-3" />未接入
          </span>
        </div>

        <div class="flex-1 min-h-0 overflow-y-auto p-3 space-y-3">
          <template v-if="store.analysis">
            <div class="rounded-xl border border-line/70 bg-ink-850/50 p-3">
              <p class="text-[11px] font-medium text-txt mb-1.5">示例摘要 · 非当前媒体解析结果</p>
              <p class="text-[11.5px] text-muted leading-relaxed">{{ store.analysis.summary }}</p>
            </div>
            <div class="rounded-xl border border-line/70 overflow-hidden">
              <div v-for="(item, i) in store.analysis.items" :key="i" class="flex gap-2 px-3 py-2.5" :class="i ? 'border-t border-line/70' : ''">
                <span class="text-faint text-[11px] shrink-0 w-[60px]">{{ item.label }}</span>
                <span
                  class="text-[11px] min-w-0 break-words"
                  :class="item.level === 'ok' ? 'text-ok' : item.level === 'warn' ? 'text-warn' : 'text-muted'"
                >
                  {{ item.value }}
                </span>
              </div>
            </div>
            <p class="text-[10px] text-faint leading-relaxed">
              以上为「未接入」演示数据。接入真实多模态模型 API 后，这里展示图片理解 / 视频理解 / 镜头与场景识别 / 视频摘要 / 语音转录的真实结果。
            </p>
          </template>
          <p v-else class="text-[11px] text-faint text-center py-8">上传媒体后展示分析结果</p>
        </div>
      </aside>
    </div>
  </div>
</template>
