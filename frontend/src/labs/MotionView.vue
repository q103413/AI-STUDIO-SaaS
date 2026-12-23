<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch, reactive } from 'vue';
import {
  Link2,
  Blend,
  Download,
  Play,
  Pause,
  Expand,
  RotateCcw,
  Shuffle,
  FolderOpen,
  Save,
  Film,
  ArrowUpRight,
  Move3D,
  Image,
} from 'lucide-vue-next';
import TopBar from '@/components/TopBar.vue';
import { useUiStore } from '@/stores/ui';
import { defaults, forms, palettes, paint, dimensions, type Scene } from './sculpture';
import { encodeLoop } from './encode';
import { snapshot, saveWork, openCanvas, savePNG, download } from './local';
import { copyText } from '@/copyText';
import { recipe, restoreRecipe } from './recipe';
import './lab.css';
const ui = useUiStore();
const scene = reactive(restoreRecipe(ui.motionRecipe));
ui.motionRecipe = '';
async function share() {
  try {
    await copyText(location.origin + location.pathname + '#motion?' + recipe(scene));
    ui.ok('同款链接已复制', '链接含当前视觉参数和可见标题，打开即可编辑。');
  } catch {
    ui.err('无法复制，请检查浏览器剪贴板权限');
  }
}
const surface = ref<HTMLCanvasElement>(),
  stage = ref<HTMLElement>(),
  modal = ref<HTMLDialogElement>();
const playing = ref(!matchMedia('(prefers-reduced-motion: reduce)').matches),
  phase = ref(0.12);
const movie = ref(''),
  busy = ref(false),
  progress = ref(0),
  movieTitle = ref('');
let raf = 0,
  last = 0,
  session = 0;
const slides = [
  ['zoom', '画面缩放', 45, 155, '％'],
  ['volume', '曲面起伏', 5, 105, ''],
  ['density', '线条密度', 8, 100, ''],
  ['glow', '发光强度', 15, 110, ''],
  ['roll', '画面旋转', -180, 180, '°'],
] as const;
const looks = [
  ['日冕之心', 1, -18, -20],
  ['蓝色引力', 0, 18, -25],
  ['花火', 4, -9, 15],
  ['星际跃迁', 2, 0, 12],
  ['生命回响', 3, 14, 28],
  ['极地微光', 5, 28, -15],
] as const;
function choose(i: number) {
  const [title, palette, tilt, roll] = looks[i];
  Object.assign(scene, {
    form: i,
    palette,
    tilt,
    roll,
    title,
    caption:
      ['S O L A R', 'O R B I T', 'B L O O M', 'N E X U S', 'H E L I X', 'A U R O R A'][i] +
      '   /   0' +
      (i + 1),
    yaw: 0,
    zoom: 100,
  });
}
function randomize() {
  const pick = (n: number) => Math.floor(Math.random() * n);
  choose(pick(forms.length));
  Object.assign(scene, {
    palette: pick(palettes.length),
    tilt: pick(100) - 50,
    roll: pick(160) - 80,
    volume: 25 + pick(70),
    density: 20 + pick(81),
  });
}
function draw() {
  const canvas = surface.value;
  if (!canvas) return;
  const [w, h] = dimensions(scene.format, 1280);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  paint(canvas, scene, phase.value);
}
function loop(now: number) {
  if (playing.value && now - last >= 1000 / 32) {
    phase.value = (phase.value + Math.min(110, now - last) / (scene.seconds * 1000)) % 1;
    last = now;
    draw();
  }
  raf = requestAnimationFrame(loop);
}
function stopStart() {
  if (!playing.value) last = performance.now();
  playing.value = !playing.value;
}
function seek() {
  playing.value = false;
  draw();
}
const posterName = computed(() => scene.title.trim() || forms[scene.form]);
const tiles = ref<string[]>([]);
function previewCards() {
  const tmp = document.createElement('canvas');
  tmp.width = 220;
  tmp.height = 120;
  tiles.value = forms.map((_, i) => {
    paint(
      tmp,
      {
        ...defaults,
        form: i,
        palette: looks[i][1],
        tilt: looks[i][2],
        roll: looks[i][3],
        density: 42,
        showTitle: false,
      },
      0.12,
    );
    return tmp.toDataURL('image/webp', 0.85);
  });
}
let drag: undefined | { x: number; y: number; tilt: number; yaw: number };
function begin(e: PointerEvent) {
  drag = { x: e.clientX, y: e.clientY, tilt: scene.tilt, yaw: scene.yaw };
  surface.value?.setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
  if (!drag) return;
  scene.yaw = drag.yaw + (e.clientX - drag.x) * 0.55;
  scene.tilt = drag.tilt - (e.clientY - drag.y) * 0.55;
}
function artwork(config: Scene = { ...scene }, side = 1920) {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = dimensions(config.format, side);
  paint(canvas, config, phase.value);
  return canvas;
}
async function storeImage() {
  try {
    const params = recipe(scene);
    await saveWork(snapshot(artwork()), posterName.value, '光影', params);
  } catch {
    ui.err('快照失败，请重试');
  }
}
async function storeVideo() {
  const blob = fetch(movie.value).then((r) => r.blob());
  await saveWork(blob, movieTitle.value, '动效', recipe(scene));
}
function clean() {
  session++;
  busy.value = false;
  if (movie.value) URL.revokeObjectURL(movie.value);
  movie.value = '';
}
async function renderMovie() {
  if (busy.value) return;
  const current = ++session;
  progress.value = 0;
  busy.value = true;
  movieTitle.value = posterName.value;
  const resume = playing.value;
  playing.value = false;
  modal.value?.showModal();
  const config = { ...scene };
  try {
    const canvas = artwork(config, 960);
    const url = await encodeLoop(canvas, config.seconds, (t) => paint(canvas, config, t), {
      cancelled: () => session !== current,
      progress: (f) => (progress.value = Math.round(f * 100)),
    });
    if (current !== session) {
      URL.revokeObjectURL(url);
      return;
    }
    movie.value = url;
  } catch (e) {
    if (current === session) {
      modal.value?.close();
      ui.err('动效导出未完成', (e as Error).message);
    }
  } finally {
    if (current === session) busy.value = false;
    if (resume && !busy.value) playing.value = true;
  }
}
function hotkey(e: KeyboardEvent) {
  if (
    e.code !== 'Space' ||
    modal.value?.open ||
    document.querySelector('dialog[open]') ||
    (e.target as HTMLElement).closest('input,textarea,select,button')
  )
    return;
  e.preventDefault();
  stopStart();
}
async function enlarge() {
  try {
    await stage.value?.requestFullscreen();
  } catch {
    ui.info('当前设备不支持全屏');
  }
}
onMounted(() => {
  draw();
  previewCards();
  raf = requestAnimationFrame(loop);
  window.addEventListener('keydown', hotkey);
});
watch(scene, draw);
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  clean();
  window.removeEventListener('keydown', hotkey);
});
</script>
<template>
  <div class="lab kinetics" :style="{ '--tint': palettes[scene.palette][2] }">
    <TopBar />
    <div class="lab-bar">
      <h1><Blend :size="20" />光影实验室 <span>MOTION LAB</span></h1>
      <button class="act" @click="ui.localWorks"><FolderOpen />本机作品</button>
      <button class="act" title="复制含当前参数和可见标题的链接" @click="share"><Link2 />分享同款</button>
      <button class="act" @click="storeImage"><Save />保存到本机</button>
      <button class="act" @click="savePNG(artwork(), posterName)"><Image />导出 PNG</button>
      <button class="act solid" @click="renderMovie"><Film />导出动效</button>
    </div>
    <div class="lab-body">
      <aside>
        <h2 class="row">
          空间形态<button title="随机组合" @click="randomize"><Shuffle :size="16" /></button>
        </h2>
        <div class="preset-list">
          <button v-for="(name, i) in forms" :key="name" :aria-pressed="scene.form === i" @click="choose(i)">
            <img :src="tiles[i]" alt="" /><span>0{{ i + 1 }}　{{ name }}</span>
          </button>
        </div>
      </aside>
      <main>
        <div class="viewport-info row">
          <span><i /> 实时预览</span><span>{{ scene.format }}　/　{{ scene.seconds }} 秒</span>
          <button title="全屏预览" @click="enlarge"><Expand :size="16" /></button>
        </div>
        <div class="stage" ref="stage">
          <canvas
            ref="surface"
            aria-label="按住拖动旋转作品"
            @pointerdown="begin"
            @pointermove="move"
            @lostpointercapture="drag = undefined"
          />
        </div>
        <div class="view-hint"><Move3D :size="15" />拖动画面旋转视角　·　空格播放或暂停</div>
        <div class="strip transport">
          <button :title="playing ? '暂停' : '播放'" @click="stopStart">
            <component :is="playing ? Pause : Play" :size="17" />
          </button>

          <input
            aria-label="动效时间"
            type="range"
            min="0"
            max="1"
            step=".001"
            v-model.number="phase"
            @input="seek"
          />
          <span>{{ (phase * scene.seconds).toFixed(1) }} / {{ scene.seconds }}s</span>
          <select v-model.number="scene.seconds" aria-label="动效长度">
            <option v-for="s in [2, 4, 6]" :key="s" :value="s">{{ s }} 秒</option>
          </select>
        </div>
      </main>
      <aside>
        <h2 class="row">
          视觉设计
          <button class="compact" @click="Object.assign(scene, defaults)">
            <RotateCcw :size="13" /> 重置
          </button>
        </h2>
        <div class="switch">
          <button
            v-for="f in ['16:9', '1:1', '9:16', '4:3']"
            :key="f"
            :aria-pressed="scene.format === f"
            @click="scene.format = f"
          >
            {{ f }}
          </button>
        </div>
        <h2>
          光谱　<span class="muted">{{ palettes[scene.palette][0] }}</span>
        </h2>
        <div class="row spectra">
          <button
            v-for="([name, a, b, c], i) in palettes"
            :title="name"
            :aria-label="name"
            :key="name"
            :aria-pressed="scene.palette === i"
            :style="{ background: 'linear-gradient(130deg,' + a + ',' + b + ',' + c + ')' }"
            @click="scene.palette = i"
          />
        </div>
        <label v-for="[key, name, min, max, unit] in slides" class="range" :key="key">
          <div class="row">
            {{ name }}<span>{{ scene[key] }}{{ unit }}</span>
          </div>
          <input :aria-label="name" type="range" v-model.number="scene[key]" :min="min" :max="max" />
        </label>
        <h2 class="row">
          循环频率
          <span class="switch"
            ><button
              v-for="v in [1, 2, 3]"
              :key="v"
              :aria-pressed="v === scene.speed"
              @click="scene.speed = v"
            >
              {{ v }}×
            </button></span
          >
        </h2>
        <h2 class="row">
          <label for="typo">标题排版</label><input id="typo" type="checkbox" v-model="scene.showTitle" />
        </h2>
        <template v-if="scene.showTitle"
          ><input
            type="text"
            placeholder="作品名"
            aria-label="作品名"
            v-model="scene.title"
            maxlength="24" /><input
            type="text"
            placeholder="副标题"
            aria-label="副标题"
            v-model="scene.caption"
            maxlength="50"
        /></template>
        <button class="act w-full mt-3" @click="openCanvas(artwork())">带入无限画布 <ArrowUpRight /></button>
        <button
          class="act w-full mt-2"
          @click="ui.openBoard(artwork({ ...scene, showTitle: false }).toDataURL('image/png'))"
        >
          制作灵感拼贴 <ArrowUpRight />
        </button>
      </aside>
    </div>
    <dialog ref="modal" @close="clean">
      <h2 class="row">
        {{ busy ? '逐帧生成中' : '动效已就绪' }}<span class="muted">WebM　·　24 fps　·　无声</span>
      </h2>
      <div v-if="busy">
        <progress class="w-full my-4" :value="progress" max="100" />
        <p class="muted">{{ progress }}%　视频在当前浏览器中生成，请保持页面打开。</p>
      </div>
      <video
        v-if="movie"
        :src="movie"
        autoplay
        muted
        loop
        playsinline
        controls
        class="max-h-[53dvh] mx-auto rounded-lg"
      />
      <div class="compact mt-5 flex-wrap">
        <button class="act" @click="modal?.close()">{{ busy ? '取消导出' : '关闭' }}</button>
        <template v-if="movie"
          ><button class="act ml-auto" @click="storeVideo"><Save />保存到本机</button
          ><button class="act solid" @click="download(movie, movieTitle + '.webm')">
            <Download />下载 WebM
          </button></template
        >
      </div>
    </dialog>
  </div>
</template>
<style scoped>
.preset-list {
  display: grid;
  gap: 13px;
}
.preset-list button {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  background: #06060b;
  border: 1px solid #ffffff18;
  text-align: left;
}
.preset-list img {
  width: 100%;
  height: clamp(78px, 11vh, 128px);
  object-fit: cover;
}
.preset-list span {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  padding: 22px 10px 8px;
  background: linear-gradient(transparent, #06060ae6);
  font-size: 12px;
}
.viewport-info,
.view-hint {
  font-size: 12px;
  color: #aaacbc;
}
.viewport-info {
  padding: 18px 22px 0;
  font-variant-numeric: tabular-nums;
}
.viewport-info span:first-child {
  margin-right: auto;
  display: flex;
  align-items: center;
  gap: 8px;
}
.viewport-info i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #aeffda;
  box-shadow: 0 0 8px #69febb;
}
.view-hint {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  margin-bottom: 19px;
}
.spectra button {
  width: 14%;
  height: 34px;
  border-radius: 9px;
  border: 3px solid #15151c;
}
.transport input {
  flex: 1;
  min-width: 65px;
}
.transport span {
  font: 12px monospace;
  color: #dcddeb;
  white-space: nowrap;
}
.transport select {
  font-size: 12px;
  padding: 6px;
}
.transport button {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--tint);
  color: #14151a;
  display: grid;
  place-items: center;
}
@media (max-width: 900px) {
  .preset-list {
    display: flex;
    overflow-x: auto;
    padding: 3px;
  }
  .preset-list button {
    min-width: 126px;
    flex: 1;
  }
  .view-hint {
    margin-bottom: 12px;
  }
  .preset-list img {
    height: 78px;
  }
}
</style>
