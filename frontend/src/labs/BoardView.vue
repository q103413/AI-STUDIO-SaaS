<script setup lang="ts">
import { ref, computed, reactive, watch, onMounted, onBeforeUnmount } from 'vue';
import {
  PanelsTopLeft,
  Save,
  ImagePlus,
  ArrowUpRight,
  Download,
  RefreshCw,
  FolderOpen,
  Undo2,
  Redo2,
  Palette,
  SlidersHorizontal,
} from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import TopBar from '@/components/TopBar.vue';
import { paletteOf, settings, filters, papers, layouts, compose, type Box, type Frame } from './collage';
import { savePNG, saveWork, snapshot, openCanvas } from './local';
import { copyText } from '@/copyText';
import './lab.css';
const ui = useUiStore();
const photos = [
  ['/heroes/eclipse.webp', '赤日远征'],
  ['/heroes/sky.webp', '云海来信'],
  ['/thumbs/music-1.jpg', '海边暮色'],
  ['/thumbs/music-2.jpg', '夜色'],
  ['/thumbs/portrait-3.jpg', '庭院'],
  ['/heroes/comic.jpg', '竹影'],
  ['/heroes/guochao.jpg', '东方造物'],
  ['/thumbs/portrait-1.jpg', '氛围写真'],
  ['/heroes/ecom.jpg', '橱窗'],
  ['/heroes/music.jpg', '声波'],
  ['/thumbs/guochao-1.jpg', '冬至'],
  ['/thumbs/pet-1.jpg', '日光'],
];
const config = reactive({ ...settings });
const surface = ref<HTMLCanvasElement>(),
  picker = ref<HTMLInputElement>();
const frames = ref<Frame[]>([]),
  active = ref(0),
  loading = ref(true);
const current = computed(() => frames.value[active.value]);
const count = computed(() => layouts[config.layout].boxes.length);
const tones = computed(() => (frames.value[0] ? paletteOf(frames.value[0].image) : []));
const name = computed(() => config.headline.trim() || '灵感拼贴');
const fileURLs: string[] = [];
const imports = ref<string[]>([]);
const source = ui.labImport;
ui.labImport = '';
const title = photos.find((p) => p[0] === source)?.[1];
if (source && source !== photos[0][0]) {
  config.headline = title || '光影手记';
  config.kicker = 'COLOR    /    VISUAL STUDY';
}
const prev = ref<State[]>([]),
  next = ref<State[]>([]);
type State = { config: typeof settings; frames: Frame[]; active: number };
function state(): State {
  return { config: { ...config }, frames: frames.value.map((f) => ({ ...f })), active: active.value };
}
function remember() {
  if (!current.value) return;
  prev.value.push(state());
  if (prev.value.length > 25) prev.value.shift();
  next.value = [];
}
function restore(from: State[], to: State[]) {
  const s = from.pop();
  if (!s) return;
  to.push(state());
  Object.assign(config, s.config);
  frames.value = s.frames;
  active.value = s.active;
}
function switchLayout(i: number) {
  remember();
  config.layout = i;
  active.value = Math.min(active.value, count.value - 1);
}
function swap(step: number) {
  remember();
  const i = active.value,
    j = (i + step + count.value) % count.value;
  [frames.value[i], frames.value[j]] = [frames.value[j], frames.value[i]];
  active.value = j;
}
let boxes: Box[] = [];
let paintId = 0;
function draw() {
  if (!surface.value || !frames.value.length) return;
  boxes = compose(surface.value, frames.value, config, tones.value, 1248);
}
watch(
  [frames, config],
  () => {
    cancelAnimationFrame(paintId);
    paintId = requestAnimationFrame(draw);
  },
  { deep: true },
);
function artwork() {
  const c = document.createElement('canvas');
  compose(c, frames.value, config, tones.value);
  return c;
}
async function save() {
  try {
    await saveWork(snapshot(artwork()), name.value, '拼贴');
  } catch {
    ui.err('导出失败，请检查图片');
  }
}
async function color(value: string) {
  try {
    await copyText(value);
    ui.ok('已复制 ' + value);
  } catch {
    ui.info(value);
  }
}
async function load(src: string): Promise<Frame> {
  const image = new Image();
  if (/^https?:/i.test(src)) image.crossOrigin = 'anonymous';
  image.src = src;
  await image.decode();
  return {
    image,
    src,
    x: src.endsWith('eclipse.webp') ? 0.71 : 0.5,
    y: 0.5,
    zoom: 100,
    fit: false,
    filter: 0,
  };
}
let token = 0;
async function replace(sources: string[]) {
  if (loading.value) return;
  const t = ++token;
  const start = active.value;
  try {
    const incoming = await Promise.all(sources.slice(0, count.value).map(load));
    if (t !== token) return;
    remember();
    incoming.forEach((f, i) => (frames.value[(start + i) % count.value] = f));
    active.value = start;
  } catch {
    ui.err('图片载入失败，请使用常见静态图片格式');
  }
}
function importFiles(files: FileList | null) {
  if (!files) return;
  const chosen = Array.from(files).slice(0, count.value);
  if (!chosen.length) return;
  if (
    chosen.some(
      (f) => !['image/png', 'image/jpeg', 'image/webp'].includes(f.type) || f.size > 20 * 1024 * 1024,
    )
  ) {
    ui.err('请选择 20 MB 内的 PNG、JPEG 或 WebP');
    return;
  }
  const urls = chosen.map((f) => URL.createObjectURL(f));
  imports.value.unshift(...urls);
  fileURLs.push(...urls);
  void replace(urls);
}
function selectFiles(e: Event) {
  const el = e.target as HTMLInputElement;
  importFiles(el.files);
  el.value = '';
}
let drag: { x: number; y: number; anchorX: number; anchorY: number; w: number; h: number } | undefined;
function start(e: PointerEvent) {
  const c = surface.value!,
    rect = c.getBoundingClientRect();
  const x = ((e.clientX - rect.left) * c.width) / rect.width,
    y = ((e.clientY - rect.top) * c.height) / rect.height;
  const slot = boxes.findIndex(([l, t, w, h]) => x >= l && x <= l + w && y >= t && y <= t + h);
  if (slot < 0) return;
  active.value = slot;
  const f = frames.value[slot];
  const [, , w, h] = boxes[slot];
  const scale = ((f.fit ? Math.min : Math.max)(w / f.image.width, h / f.image.height) * f.zoom) / 100;
  drag = {
    x: e.clientX,
    y: e.clientY,
    anchorX: f.x,
    anchorY: f.y,
    w: ((scale * f.image.width - w) * rect.width) / c.width,
    h: ((scale * f.image.height - h) * rect.height) / c.height,
  };
  c.setPointerCapture(e.pointerId);
}
function move(e: PointerEvent) {
  if (!drag || (drag.w <= 1 && drag.h <= 1)) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) < 1) return;
  if (current.value.x === drag.anchorX && current.value.y === drag.anchorY) remember();
  if (drag.w > 1) current.value.x = Math.min(1, Math.max(0, drag.anchorX - dx / drag.w));
  if (drag.h > 1) current.value.y = Math.min(1, Math.max(0, drag.anchorY - dy / drag.h));
}
async function initial() {
  loading.value = true;
  try {
    const src = source || photos[0][0];
    const choices = [
      src,
      ...[photos[2][0], photos[1][0], photos[3][0], photos[4][0]].filter((v) => v !== src),
    ];
    frames.value = await Promise.all(choices.slice(0, 4).map(load));
  } catch {
    ui.err('示例未能载入，请重新加载');
  } finally {
    loading.value = false;
  }
}
onMounted(initial);
onBeforeUnmount(() => {
  token++;
  fileURLs.forEach((s) => URL.revokeObjectURL(s));
  cancelAnimationFrame(paintId);
});
</script>
<template>
  <div class="lab collage" style="--tint: #c3efa5">
    <TopBar />
    <div class="lab-bar">
      <h1><PanelsTopLeft :size="18" />灵感拼贴 <span>MOODBOARD</span></h1>
      <button class="act" @click="ui.localWorks"><FolderOpen />本机作品</button>
      <button class="act" :disabled="!current" @click="save"><Save />保存到本机</button>
      <button class="act" :disabled="!current" @click="openCanvas(artwork())">
        <ArrowUpRight />带入画布
      </button>
      <button class="act solid" :disabled="!current" @click="savePNG(artwork(), name)">
        <Download />导出 PNG
      </button>
    </div>
    <div class="lab-body">
      <aside>
        <h2 class="row">
          图片素材<span class="muted">第 {{ active + 1 }} 格</span>
        </h2>
        <button class="act w-full mb-3" @click="picker?.click()"><ImagePlus />导入本地图片</button>
        <input
          type="file"
          ref="picker"
          hidden
          accept="image/jpeg,image/png,image/webp"
          multiple
          @change="selectFiles"
        />
        <div class="source-grid">
          <button
            v-for="(src, i) of imports"
            :key="src"
            :title="'本地图片 ' + (i + 1)"
            @click="replace([src])"
          >
            <img :src="src" alt="" />
          </button>
          <button v-for="[src, label] of photos" :key="src" :title="label" @click="replace([src])">
            <img :src="src" :alt="label" />
          </button>
        </div>
        <p class="muted mt-3">选择图片替换当前格，也可以将多张图片拖到画板。文件只在本机处理。</p>
      </aside>
      <main @dragover.prevent @drop.prevent="importFiles($event.dataTransfer?.files || null)">
        <div class="row px-5 pt-4">
          <div class="compact">
            <button class="act" :disabled="!prev.length" title="撤销" @click="restore(prev, next)">
              <Undo2 /></button
            ><button class="act" :disabled="!next.length" title="重做" @click="restore(next, prev)">
              <Redo2 />
            </button>
          </div>
          <div class="switch">
            <button
              v-for="f in ['4:3', '1:1', '3:4', '16:9']"
              :key="f"
              :aria-pressed="config.format === f"
              @click="
                remember();
                config.format = f;
              "
            >
              {{ f }}
            </button>
          </div>
        </div>
        <div class="stage">
          <canvas
            ref="surface"
            v-show="frames.length"
            @pointerdown="start"
            @pointermove="move"
            @lostpointercapture="drag = undefined"
            aria-label="选择图片并拖动调整取景"
          />
          <p v-if="loading">正在载入图片…</p>
          <button v-else-if="!frames.length" class="act" @click="initial">重新加载</button>
        </div>
        <div v-if="current" class="strip">
          <div class="compact slots">
            <button
              v-for="i in count"
              :key="i"
              :aria-label="'选中第 ' + i + ' 格'"
              :aria-pressed="active === i - 1"
              @click="active = i - 1"
            >
              <img :src="frames[i - 1].src" alt="" /><small>{{ i }}</small>
            </button>
          </div>
          <button class="act" @click="swap(1)"><RefreshCw />与下一格交换</button>
          <span class="muted ml-auto">拖动画面调整取景</span>
        </div>
      </main>
      <aside v-if="current">
        <h2><PanelsTopLeft :size="15" />拼贴布局</h2>
        <div class="layouts">
          <button
            v-for="({ label, boxes }, i) in layouts"
            :key="label"
            :aria-pressed="i === config.layout"
            @click="switchLayout(i)"
          >
            <div>
              <i
                v-for="([x, y, w, h], j) of boxes"
                :key="j"
                :style="{
                  left: x * 100 + '%',
                  top: y * 100 + '%',
                  width: w * 100 + '%',
                  height: h * 100 + '%',
                }"
              />
            </div>
            {{ label }}
          </button>
        </div>
        <label class="range"
          ><div class="row">
            图片间隙<span>{{ config.gutter }}</span>
          </div>
          <input
            v-model.number="config.gutter"
            aria-label="图片间隙"
            type="range"
            min="0"
            max="40"
            @pointerdown="remember"
            @keydown="remember"
        /></label>
        <h2>
          <SlidersHorizontal :size="15" />第 {{ active + 1 }} 格　<span class="muted"
            >{{ current.image.naturalWidth }} × {{ current.image.naturalHeight }}</span
          >
        </h2>
        <div class="switch">
          <button
            v-for="([label], i) in filters"
            :key="label"
            :aria-pressed="current.filter === i"
            @click="
              remember();
              current.filter = i;
            "
          >
            {{ label }}
          </button>
        </div>
        <div class="switch mt-3">
          <button
            :aria-pressed="!current.fit"
            @click="
              remember();
              current.fit = false;
            "
          >
            铺满裁切
          </button>
          <button
            :aria-pressed="current.fit"
            @click="
              remember();
              current.fit = true;
              current.x = current.y = 0.5;
              current.zoom = 100;
            "
          >
            完整显示
          </button>
        </div>
        <label class="range"
          ><div class="row">
            画面缩放<span>{{ current.zoom }}%</span>
          </div>
          <input
            type="range"
            aria-label="画面缩放"
            min="100"
            max="250"
            v-model.number="current.zoom"
            @pointerdown="remember"
            @keydown="remember"
        /></label>
        <h2 class="row">
          <label for="type">标题排版</label
          ><input type="checkbox" id="type" v-model="config.label" @click="remember" />
        </h2>
        <template v-if="config.label">
          <input
            aria-label="拼贴标题"
            type="text"
            v-model="config.headline"
            placeholder="拼贴标题"
            maxlength="24"
            @focus="remember" />
          <input
            aria-label="拼贴副标题"
            type="text"
            v-model="config.kicker"
            placeholder="副标题"
            maxlength="45"
            @focus="remember"
        /></template>
        <div class="switch">
          <button
            v-for="([name, bg], i) of papers"
            :key="name"
            :aria-pressed="config.theme === i"
            @click="
              remember();
              config.theme = i;
            "
          >
            <i :style="{ background: bg }" class="rounded-full w-2 h-2" />{{ name }}
          </button>
        </div>
        <h2 class="row">
          <label class="compact" for="swatch"><Palette :size="15" />附上主图配色</label
          ><input id="swatch" v-model="config.palette" type="checkbox" @click="remember" />
        </h2>
        <div class="compact colors">
          <button
            v-for="c in tones"
            :key="c"
            :style="{ background: c }"
            :title="c"
            :aria-label="'复制 ' + c"
            @click="color(c)"
          />
        </div>
        <p class="muted mt-2">取自第一格原图，点击色块复制色值。</p>
      </aside>
    </div>
  </div>
</template>
<style scoped>
.source-grid,
.layouts {
  display: grid;
  gap: 8px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.source-grid button,
.slots button {
  border-radius: 9px;
  overflow: hidden;
  border: 1px solid #ffffff1a;
}
.source-grid img,
.slots img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 65% center;
}
.source-grid button {
  aspect-ratio: 1.04;
}
.layouts {
  grid-template-columns: repeat(3, 1fr);
}
.layouts button {
  background: #1c1c25;
  color: #a9a9bf;
  border-radius: 8px;
  border: 1px solid #ffffff0d;
  font-size: 11px;
  padding: 9px 5px;
}
.layouts button[aria-pressed='true'] {
  color: var(--tint);
}
.layouts button div {
  width: 38px;
  height: 26px;
  position: relative;
  margin: 0 auto 5px;
}
.layouts i {
  position: absolute;
  border: 1px solid #1c1c25;
  background: currentColor;
  border-radius: 2px;
}
.slots button {
  position: relative;
  width: 52px;
  height: 40px;
}
.slots small {
  position: absolute;
  bottom: 1px;
  left: 4px;
  color: white;
  text-shadow: 0 1px 5px #080812;
}
.colors button {
  flex: 1;
  border-radius: 8px;
  height: 34px;
  border: 1px solid #ffffff29;
}
@media (max-width: 900px) {
  .source-grid {
    display: flex;
    overflow: auto;
  }
  .source-grid button {
    min-width: 68px;
    height: 68px;
  }
  .strip .muted {
    display: none;
  }
  .slots button {
    width: 38px;
    height: 34px;
  }
}
</style>
