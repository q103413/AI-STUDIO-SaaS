<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import {
  Box,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  Cuboid,
  Download,
  Grid3x3,
  Images,
  Layers3,
  Maximize2,
  Minimize2,
  Paintbrush,
  Pause,
  Rotate3d,
  RotateCcw,
  SunMedium,
  Upload,
  PanelLeft,
  PanelRight,
  ScanLine,
} from 'lucide-vue-next';
import TopBar from '@/components/TopBar.vue';
import ModelViewer from '@/components/modelstudio/ModelViewer.vue';
import { useUiStore } from '@/stores/ui';
import {
  ENV_PRESETS,
  LIGHT_PRESETS,
  MATERIAL_COLORS,
  PRODUCT_TEMPLATES as cases,
  VIEWS,
  FINISHES,
} from '@/data/modelStudioDefs';
import { discard, readModel, type StudioScene } from '@/components/modelstudio/scene';

const ui = useUiStore();
let scene: StudioScene | undefined;
let requestId = 0;
const current = ref(0),
  item = computed(() => cases[current.value]);
const imported = ref(''),
  loaded = ref<ReturnType<StudioScene['template']>>();
const focus = ref(-1);
const spin = ref(false),
  wire = ref(false),
  grid = ref(false),
  angle = ref(0),
  explosion = ref(0);
const light = ref(0),
  env = ref(0),
  ev = ref(1),
  paint = ref(''),
  finish = ref(0);
const upload = ref<HTMLInputElement>(),
  stage = ref<HTMLElement>(),
  rail = ref<HTMLElement>();
const loading = ref(false),
  over = ref(false),
  fullscreen = ref(false),
  failed = ref(false);
const left = ref(true),
  right = ref(true);
const title = computed(() => item.value?.series || imported.value);
function ready(instance: StudioScene) {
  scene = instance;
  const start = ui.featuredModel;
  ui.featuredModel = null;
  choose(start?.index ?? 0);
  if (start?.color) surface(start.color, 0);
  if (start?.expanded) spread(100);
}
function spinning(on: boolean) {
  spin.value = on;
  if (on) angle.value = -1;
  scene?.rotate(on);
}
function view(i: number) {
  spinning(false);
  angle.value = i;
  scene?.view(i);
}
function apply(index: number, detail: ReturnType<StudioScene['template']>) {
  focus.value = -1;
  current.value = index;
  loaded.value = detail;
  angle.value = explosion.value = finish.value = 0;
  paint.value = item.value?.defaultColor || '';
  wire.value = false;
  scene?.wireframe(false);
}
function choose(i: number) {
  ++requestId;
  loading.value = false;
  if (scene) {
    spinning(false);
    apply(i, scene.template(cases[i]));
  } else current.value = i;
  const button = rail.value?.querySelectorAll('button')[i];
  if (button && rail.value && !fullscreen.value) {
    const list = rail.value;
    const rect = button.getBoundingClientRect(),
      edge = list.getBoundingClientRect();
    if (rect.bottom > edge.bottom) list.scrollTop += rect.bottom - edge.bottom;
    if (rect.top < edge.top) list.scrollTop += rect.top - edge.top;
    if (rect.right > edge.right) list.scrollLeft += rect.right - edge.right;
    if (rect.left < edge.left) list.scrollLeft += rect.left - edge.left;
  }
}
function step(d: number) {
  choose(
    current.value < 0 ? (d === 1 ? 0 : cases.length - 1) : (current.value + cases.length + d) % cases.length,
  );
}
function key(e: KeyboardEvent) {
  if (
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    e.repeat ||
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLTextAreaElement ||
    document.querySelector('[role="dialog"]')
  )
    return;
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    step(e.key === 'ArrowLeft' ? -1 : 1);
  }
}
function changed() {
  angle.value = -1;
  spinning(false);
}
function inspectPart(i: number) {
  spinning(false);
  angle.value = 0;
  focus.value = focus.value === i ? -1 : i;
  scene?.isolate(focus.value);
}
function spread(value: number) {
  if (focus.value !== -1) inspectPart(-1);
  explosion.value = value;
  scene?.explode(value / 100, angle.value === 0);
}
function surface(color: string, index: number) {
  paint.value = color;
  finish.value = index;
  scene?.surface(color, index);
}
function resetSurface() {
  surface(item.value?.defaultColor || '', 0);
}
function resetLight() {
  light.value = env.value = 0;
  ev.value = 1;
  scene?.lighting(0);
  scene?.backdrop(0);
  scene?.expose(1);
}
function onFile(e: Event) {
  const input = e.target as HTMLInputElement;
  open(input.files?.[0]);
  input.value = '';
}
async function open(file?: File) {
  over.value = false;
  if (!file || !scene) return;
  const request = ++requestId;
  loading.value = true;
  try {
    const built = await readModel(file);
    if (request !== requestId) {
      discard(built.group);
      return;
    }
    spinning(false);
    apply(-1, scene.upload(built));
    imported.value = file.name;
  } catch (err) {
    if (request === requestId) ui.err('模型加载失败', err instanceof Error ? err.message : '请检查文件格式');
  } finally {
    if (request === requestId) loading.value = false;
  }
}
function output(board = false) {
  if (!scene) return;
  try {
    const url = scene.snapshot();
    if (board) {
      ui.openBoard(url);
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download =
      title.value +
      '-' +
      (loaded.value?.parts[focus.value] || (explosion.value ? '结构拆解' : '产品图')) +
      '.png';
    link.click();
  } catch {
    ui.err('画面导出失败', '请检查浏览器的 WebGL 支持');
  }
}
async function toggleScreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await stage.value!.requestFullscreen();
  } catch {
    ui.info('当前浏览器不支持全屏');
  }
}
function syncScreen() {
  fullscreen.value = !!document.fullscreenElement;
}
onMounted(() => {
  document.addEventListener('fullscreenchange', syncScreen);
  window.addEventListener('keydown', key);
});
onBeforeUnmount(() => {
  ++requestId;
  document.removeEventListener('fullscreenchange', syncScreen);
  window.removeEventListener('keydown', key);
});
</script>

<template>
  <div class="model-workspace">
    <TopBar />
    <div class="showroom">
      <div class="mast">
        <h1><Box />3D 模型工坊</h1>
        <span class="kicker">PRODUCT STUDIO</span>
        <span class="space" />
        <input ref="upload" type="file" hidden accept=".glb,.gltf,.obj" @change="onFile" />
        <button
          class="action"
          :disabled="failed"
          title="从本地打开 GLB、GLTF 或 OBJ"
          @click="upload?.click()"
        >
          <Upload />导入<span>模型</span>
        </button>
        <button
          class="action board"
          :disabled="!loaded"
          title="把当前视角发送到拼贴画板"
          @click="output(true)"
        >
          <Images /><span>去拼贴</span>
        </button>
        <button class="action primary" :disabled="!loaded" @click="output()"><Download />导出 PNG</button>
      </div>
      <div class="layout">
        <aside class="library" :class="{ folded: !left }">
          <h2>
            <Cuboid />精选案例<span class="space" /><small>0{{ cases.length }}</small>
          </h2>
          <div ref="rail" class="rail">
            <button
              v-for="(t, i) in cases"
              :key="t.id"
              :data-case="t.id"
              :aria-pressed="i === current"
              @click="choose(i)"
            >
              <img :src="'/models/' + t.id + '.webp'" alt="" />
              <span
                >{{ t.name }}<small>{{ t.series }}</small></span
              >
              <i v-if="i === current"><Check /></i>
            </button>
          </div>
          <button class="local" :disabled="failed" @click="upload?.click()">
            <Upload />打开本地文件<small>GLB · GLTF · OBJ</small>
          </button>
        </aside>
        <main>
          <div
            ref="stage"
            class="product"
            :class="{ night: env === 1 }"
            @dragover.prevent="over = true"
            @dragleave="over = false"
            @drop.prevent="open($event.dataTransfer?.files?.[0])"
          >
            <ModelViewer @ready="ready" @interact="changed" @unavailable="failed = true" />
            <img v-if="failed" class="fallback" :src="'/models/' + item.id + '.webp'" alt="案例静态预览" />

            <div class="status" v-if="failed">静态预览 · 请开启浏览器硬件加速并使用支持 WebGL 2 的浏览器</div>
            <div class="caption">
              <small>{{
                item ? '0' + (current + 1) + '　/　0' + cases.length + '　·　' + item.category : '导入模型'
              }}</small>
              <h3>{{ title }}</h3>
              <button class="solo" v-if="focus >= 0" @click="inspectPart(-1)">
                <ChevronLeft />{{ loaded?.parts[focus] }} · 查看全部
              </button>
            </div>
            <div class="arrows">
              <button title="上一件 (←)" @click="step(-1)"><ChevronLeft /></button>
              <button title="下一件 (→)" @click="step(1)"><ChevronRight /></button>
              <button :title="fullscreen ? '退出全屏' : '全屏预览'" @click="toggleScreen">
                <Minimize2 v-if="fullscreen" /><Maximize2 v-else />
              </button>
            </div>
            <div v-if="over || loading" class="overlay">
              {{ loading ? '正在读取模型…' : '松开以导入模型' }}
            </div>
            <div v-if="loaded" class="floatbar">
              <button @click="spinning(!spin)" :aria-pressed="spin">
                <Pause v-if="spin" /><Rotate3d v-else />{{ spin ? '暂停旋转' : '自动旋转' }}
              </button>
              <button v-if="item" @click="spread(explosion ? 0 : 100)" :aria-pressed="!!explosion">
                <Layers3 />{{ explosion ? '合拢模型' : '结构拆解' }}
              </button>
              <button title="恢复推荐视角" @click="view(0)"><RotateCcw />复位</button>
            </div>
          </div>
          <div class="camera-tools">
            <button class="collapse" title="切换案例栏" :aria-pressed="left" @click="left = !left">
              <PanelLeft />
            </button>
            <div class="views">
              <button
                v-for="(v, i) in VIEWS"
                :key="v"
                :disabled="failed"
                :aria-pressed="angle === i"
                @click="view(i)"
              >
                {{ v }}
              </button>
            </div>
            <button class="collapse" title="切换设置栏" :aria-pressed="right" @click="right = !right">
              <PanelRight />
            </button>
          </div>
          <div class="detail">
            <span>{{ item?.description || '本地模型仅在当前浏览器中预览。' }}</span
            ><small>拖动旋转 · 滚轮缩放 · 右键平移</small>
          </div>
        </main>
        <aside class="settings" :class="{ folded: !right }" v-if="!failed">
          <section v-if="item">
            <h2>
              <Layers3 />结构拆解<span class="space" /><button
                class="link"
                @click="spread(explosion ? 0 : 100)"
              >
                {{ explosion ? '合拢' : '全部展开' }}<ChevronDown />
              </button>
            </h2>
            <label class="slider"
              >分离距离<input
                type="range"
                min="0"
                max="100"
                :value="explosion"
                @input="spread(+($event.target as HTMLInputElement).value)"
              /><output>{{ explosion }}%</output></label
            >
            <div class="parts" aria-label="单独查看部件">
              <span>部件特写</span
              ><button
                v-for="(part, i) in loaded?.parts"
                :key="part"
                :title="'单独查看' + part"
                :aria-pressed="focus === i"
                @click="inspectPart(i)"
              >
                {{ part }}
              </button>
            </div>
          </section>
          <section v-if="loaded?.recolor">
            <h2>
              <Paintbrush />主体材质<span class="space" /><button
                class="link"
                title="还原材质"
                @click="resetSurface"
              >
                <RotateCcw />还原
              </button>
            </h2>
            <div v-if="loaded.canFinish" class="segmented">
              <button
                v-for="(f, i) in FINISHES"
                :key="f.name"
                :aria-pressed="finish === i"
                @click="surface(paint, i)"
              >
                {{ f.name }}
              </button>
            </div>
            <div class="palette">
              <button
                v-for="c in MATERIAL_COLORS"
                :key="c"
                :title="c"
                :aria-pressed="paint === c"
                :style="{ background: c }"
                @click="surface(c, finish)"
              />
            </div>
            <label class="custom"
              >自定义颜色<span class="space" /><span class="hex"
                >{{ paint.toUpperCase() || '原色'
                }}<input
                  aria-label="自定义主体色"
                  type="color"
                  :value="paint || '#ffffff'"
                  @input="surface(($event.target as HTMLInputElement).value, finish)" /></span
            ></label>
          </section>
          <section>
            <h2>
              <SunMedium />影棚环境<span class="space" /><button
                class="link"
                title="还原环境"
                @click="resetLight"
              >
                <RotateCcw />还原
              </button>
            </h2>
            <div class="segmented">
              <button
                v-for="(l, i) in LIGHT_PRESETS"
                :key="l.id"
                :aria-pressed="light === i"
                @click="
                  light = i;
                  scene?.lighting(i);
                "
              >
                {{ l.name }}
              </button>
            </div>
            <label class="slider"
              >曝光<input
                v-model.number="ev"
                type="range"
                min=".35"
                max="1.8"
                step=".05"
                @input="scene?.expose(+($event.target as HTMLInputElement).value)"
              /><output>{{ ev.toFixed(2) }}</output></label
            >
            <div class="environments">
              <button
                v-for="(e, i) in ENV_PRESETS"
                :key="e.id"
                :aria-pressed="env === i"
                @click="
                  env = i;
                  scene?.backdrop(i);
                "
              >
                <span :style="{ background: 'linear-gradient(150deg,' + e.color + ',' + e.color2 + ')' }" />{{
                  e.name
                }}
              </button>
            </div>
          </section>
          <section>
            <div class="toggles">
              <button
                :aria-pressed="wire"
                @click="
                  wire = !wire;
                  scene?.wireframe(wire);
                "
              >
                <ScanLine />线框
              </button>
              <button
                :aria-pressed="grid"
                @click="
                  grid = !grid;
                  scene?.showGrid(grid);
                "
              >
                <Grid3x3 />网格
              </button>
            </div>
            <div class="stats" v-if="loaded">
              <span>顶点 {{ loaded.info.vertices.toLocaleString() }}</span
              ><span>三角面 {{ loaded.info.triangles.toLocaleString() }}</span>
            </div>
            <div v-if="loaded" class="stats">
              <span>原始尺寸</span
              ><span>{{ loaded.info.size.x }} × {{ loaded.info.size.y }} × {{ loaded.info.size.z }}</span>
            </div>
          </section>
        </aside>
      </div>
    </div>
  </div>
</template>
<style scoped>
.model-workspace {
  display: flex;
  flex-direction: column;
  height: 100dvh;
  background: #0e0f15;
  color: #eceef6;
  overflow: hidden;
}
.showroom {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
  font-size: 13px;
  --line: #ffffff12;
  --muted: #999caf;
  --accent: #bdabff;
  --card: #191a25;
}
.showroom button,
.showroom h1,
.showroom h2,
.mast,
.action,
.arrows,
.camera-tools,
.detail,
.floatbar,
.slider,
.link,
.custom,
.hex,
.stats {
  display: flex;
  align-items: center;
}
.showroom button {
  justify-content: center;
  gap: 7px;
  transition:
    background 0.2s,
    color 0.2s,
    border-color 0.2s;
}
.showroom button:disabled {
  opacity: 0.55;
  cursor: default;
}
.showroom button:focus-visible,
.showroom input:focus-visible {
  outline: 2px solid #997eff;
  outline-offset: 3px;
}
.showroom svg {
  width: 16px;
  height: 16px;
  flex: none;
}
.mast {
  padding: 0 22px;
  gap: 10px;
  height: 62px;
  flex: none;
  border-bottom: 1px solid var(--line);
}
.mast h1 {
  font-size: 16px;
  gap: 10px;
  font-weight: 650;
}
.mast h1 svg {
  width: 20px;
  height: 20px;
  color: var(--accent);
}
.kicker,
.caption small,
.rail small,
.hex,
.library h2 small {
  font:
    11px ui-monospace,
    Consolas,
    monospace;
  letter-spacing: 0.09em;
}
.kicker {
  color: var(--muted);
  margin-left: 6px;
  border-left: 1px solid #ffffff26;
  padding-left: 16px;
}
.space {
  flex: 1;
}
.showroom .action {
  font-size: 12px;
  border-radius: 9px;
  height: 34px;
  border: 1px solid var(--line);
  padding: 0 13px;
  background: #1c1d27;
  gap: 0;
}
.action svg {
  margin-right: 7px;
  width: 15px;
}
.showroom .primary {
  background: linear-gradient(110deg, #936fff, #7653ea);
  color: white;
}
.action:hover {
  filter: brightness(1.18);
}
.layout {
  display: flex;
  flex: 1;
  min-height: 0;
}
aside {
  background: #13141d;
  flex: none;
}

.library {
  width: clamp(208px, 16.5vw, 270px);
  border-right: 1px solid var(--line);
  display: flex;
  flex-direction: column;
  padding: 0 14px 14px;
}
.settings {
  width: clamp(274px, 20vw, 340px);
  border-left: 1px solid var(--line);
  overflow: auto;
}
.folded {
  display: none;
}
.showroom h2 {
  font-size: 14px;
  font-weight: 600;
  gap: 9px;
}
.showroom h2 > svg {
  color: var(--accent);
}
.library h2 {
  padding: 19px 5px;
}
.library h2 small {
  color: var(--muted);
  background: #222431;
  padding: 3px 7px;
  border-radius: 5px;
}
.rail {
  overflow: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-bottom: 8px;
}
.rail button,
.showroom .local {
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--card);
  flex: none;
}
.rail button {
  padding: 8px;
  text-align: left;
  justify-content: start;
  gap: 12px;
  position: relative;
}
.rail img {
  width: 43%;
  aspect-ratio: 1.24;
  object-fit: cover;
  border-radius: 7px;
  background: #9299a7;
}
.rail span {
  font-weight: 550;
}
.rail small {
  display: block;
  color: var(--muted);
  font-size: 10px;
  margin-top: 4px;
}
.rail button:hover,
.showroom .local:hover {
  background: #222330;
  border-color: #ffffff24;
}
.rail button[aria-pressed='true'] {
  background: linear-gradient(110deg, #392d56, #251f3b);
  border-color: #a288ff;
}
.rail button[aria-pressed='true'] small {
  color: var(--accent);
}
.rail i {
  position: absolute;
  right: 6px;
  top: 6px;
  background: #a589ff;
  color: #18122b;
  border-radius: 50%;
  padding: 2px;
}
.rail i svg {
  width: 10px;
  height: 10px;
  stroke-width: 3;
}
.showroom .local {
  margin-top: auto;
  border-style: dashed;
  padding: 12px;
  color: #c6c6d8;
  flex-wrap: wrap;
  row-gap: 4px;
  font-size: 12px;
}
.local small {
  width: 100%;
  font-size: 10px;
  color: var(--muted);
  letter-spacing: 0.1em;
}
main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  padding: 16px;
  gap: 12px;
}
.product {
  position: relative;
  flex: 1;
  overflow: hidden;
  border-radius: 16px;
  color: #1f2333;
  isolation: isolate;
  background: #b4b8c6;
}
.product:fullscreen {
  border-radius: 0;
}
.product.night {
  color: #f6f6fd;
}
.caption,
.arrows {
  position: absolute;
  top: clamp(18px, 2vw, 32px);
}
.caption {
  left: clamp(18px, 2.3vw, 36px);
  pointer-events: none;
  max-width: 65%;
}
.caption small {
  font-size: 12px;
  opacity: 0.76;
  font-weight: 600;
}
.caption h3 {
  font-size: clamp(22px, 2.3vw, 44px);
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 1.15;
  margin-top: 6px;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.arrows {
  right: 22px;
  gap: 6px;
}
.arrows button {
  border-radius: 50%;
  width: 33px;
  height: 33px;
  background: #fff4;
  border: 1px solid #ffffff52;
  backdrop-filter: blur(12px);
}
.arrows button:hover {
  background: #fff8;
  color: #171626;
}
.arrows button:last-child {
  margin-left: 6px;
}
.floatbar {
  position: absolute;
  bottom: 25px;
  left: 50%;
  transform: translateX(-50%);
  padding: 5px;
  border-radius: 30px;
  white-space: nowrap;
  background: #191b27e8;
  border: 1px solid #ffffff42;
  color: white;
  box-shadow: 0 12px 26px #1c1f392f;
  backdrop-filter: blur(16px);
}
.floatbar button {
  border-radius: 22px;
  padding: 10px 15px;
  font-size: 12px;
}
.floatbar button:hover {
  background: #ffffff1a;
}
.floatbar button[aria-pressed='true'] {
  background: #8361ea;
}
.overlay,
.status {
  position: absolute;
  inset: 12px;
  display: grid;
  place-items: center;
  background: #1a163ada;
  color: #fff;
  border-radius: 12px;
  border: 2px dashed var(--accent);
  pointer-events: none;
}
.fallback {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.status {
  top: auto;
  border: none;
  padding: 10px;
}
.camera-tools,
.detail,
.stats {
  justify-content: space-between;
}
.camera-tools .collapse {
  width: 32px;
  height: 32px;
  color: #8c8ea7;
  background: #181922;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.collapse[aria-pressed='true'],
.collapse:hover {
  color: var(--accent);
}
.views,
.segmented,
.toggles {
  display: flex;
  align-items: center;
}
.views,
.segmented {
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  padding: 3px;
}
.views button,
.segmented button,
.toggles button {
  border-radius: 7px;
  color: #a4a6ba;
  font-size: 12px;
  height: 30px;
  padding: 0 clamp(9px, 1.1vw, 20px);
}
.views button:hover,
.segmented button:hover,
.toggles button:hover {
  color: white;
}
.views button[aria-pressed='true'],
.segmented button[aria-pressed='true'],
.toggles button[aria-pressed='true'] {
  background: #3b3258;
  color: #dbcfff;
}
.detail {
  font-size: 12px;
  color: #b6b9c9;
  gap: 16px;
  margin: 0 2px;
}
.detail small {
  color: var(--muted);
  font-size: 11px;
}

.settings section {
  padding: 19px 18px;
  border-bottom: 1px solid var(--line);
}
.settings section > * + * {
  margin-top: 15px;
}
.link {
  font-size: 11px;
  font-weight: 400;
  color: var(--accent);
}
.link svg {
  width: 12px;
  height: 12px;
}
.slider,
.custom {
  font-size: 12px;
  color: #c0c4d5;
  gap: 10px;
}
.slider input {
  accent-color: #b29aff;
  height: 4px;
  min-width: 0;
  flex: 1;
  cursor: pointer;
}
.slider output {
  width: 34px;
  font: 12px monospace;
  color: #e0dcff;
  text-align: right;
}
.parts {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}
.parts span {
  color: var(--muted);
  line-height: 24px;
  font-size: 11px;
  margin-right: 3px;
}
.parts button {
  font-size: 11px;
  line-height: 24px;
  padding: 0 7px;
  background: #ffffff0b;
  border-radius: 5px;
  color: #b9bbca;
}
.parts button:hover,
.parts button[aria-pressed='true'] {
  background: #3b3258;
  color: #dbcfff;
}
.caption .solo {
  pointer-events: auto;
  gap: 2px;
  background: #282639e8;
  color: white;
  padding: 5px 10px 5px 5px;
  font-size: 11px;
  border-radius: 24px;
  margin-top: 8px;
}

.segmented {
  background: #0d0e15;
}
.segmented button {
  padding: 0;
  flex: 1;
}
.palette,
.environments {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 9px;
}
.palette button,
.environments span {
  border-radius: 7px;
  height: 27px;
  border: 1px solid #ffffff20;
  width: 100%;
}
.palette button[aria-pressed='true'],
.palette button:hover,
.environments button[aria-pressed='true'] span,
.environments button:hover span {
  outline: 1.5px solid var(--accent);
  outline-offset: 2px;
}
.hex {
  background: #0c0d14;
  border: 1px solid var(--line);
  border-radius: 7px;
  gap: 8px;
  cursor: pointer;
  padding: 4px 6px 4px 10px;
}
.hex input {
  width: 22px;
  height: 20px;
  cursor: pointer;
  background: none;
}
.hex input::-webkit-color-swatch-wrapper {
  padding: 0;
}
.hex input::-webkit-color-swatch {
  border: none;
  border-radius: 4px;
}
.environments {
  grid-template-columns: repeat(5, 1fr);
}
.environments button {
  color: var(--muted);
  font-size: 11px;
  flex-direction: column;
}
.environments button[aria-pressed='true'] {
  color: var(--accent);
}
.toggles {
  gap: 8px;
}
.toggles button {
  flex: 1;
  border: 1px solid var(--line);
  background: var(--card);
  height: 34px;
}
.stats {
  color: var(--muted);
  font-size: 11px;
}
.stats + .stats {
  margin-top: 5px;
}
@media (min-width: 1001px) and (max-height: 850px) {
  .library {
    padding: 0 10px 10px;
  }
  .library h2 {
    padding: 13px 6px;
  }
  .rail {
    gap: 7px;
  }
  .rail button {
    padding: 6px 8px;
  }
  .rail img {
    width: min(39%, 9vh);
  }

  .settings section {
    padding: 14px 16px;
  }
  .settings section > * + * {
    margin-top: 12px;
  }
  .local small,
  .detail small {
    display: none;
  }
}
@media (max-width: 1190px) {
  .detail small {
    display: none;
  }
  .rail i {
    display: none;
  }
  .caption h3 {
    font-size: 22px;
  }
}
@media (max-width: 1000px) {
  .showroom {
    overflow: auto;
    display: block;
  }
  .layout {
    display: block;
  }
  .mast {
    height: 54px;
    padding: 0 14px;
    gap: 7px;
  }
  .library,
  .settings {
    width: 100%;
    border: 0;
    display: flex;
  }
  .library {
    padding: 10px 12px 0;
    background: transparent;
  }
  .rail {
    flex-direction: row;
    gap: 8px;
    scrollbar-width: none;
    padding: 0;
  }
  .rail button {
    width: 146px;
    padding: 5px;
    gap: 9px;
    border-radius: 9px;
  }
  .rail img {
    width: 56px;
  }
  .rail span {
    font-size: 12px;
  }
  .library h2,
  .showroom .local,
  .camera-tools .collapse,
  .kicker {
    display: none;
  }
  main {
    padding: 12px;
    gap: 10px;
  }
  .product {
    flex: none;
    height: clamp(380px, 55dvh, 720px);
  }
  .product:fullscreen {
    height: 100%;
  }
  .camera-tools {
    justify-content: center;
  }
  .views {
    width: 100%;
    max-width: 480px;
  }
  .views button {
    padding: 0;
    flex: 1;
  }
  .detail {
    justify-content: center;
    font-size: 11px;
  }
  .settings {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: start;
  }
  .settings section {
    border: 0;
  }
}
@media (max-width: 660px) {
  .mast h1 {
    font-size: 14px;
    gap: 6px;
  }
  .showroom .action {
    padding: 0 10px;
    font-size: 11px;
    height: 31px;
  }
  .action span {
    display: none;
  }
  .showroom .board {
    padding: 0 8px;
  }
  .board svg {
    margin-right: 0;
  }
  .caption,
  .arrows {
    top: 16px;
  }
  .caption {
    left: 16px;
    max-width: 55%;
  }
  .caption h3 {
    font-size: 21px;
  }
  .caption small {
    font-size: 10px;
  }
  .arrows {
    right: 12px;
  }
  .arrows button {
    height: 29px;
    width: 29px;
  }
  .floatbar {
    bottom: 16px;
  }
  .floatbar button {
    font-size: 11px;
    padding: 9px 11px;
    gap: 5px;
  }
  .settings {
    display: block;
  }
  .settings section {
    border-bottom: 1px solid var(--line);
    padding: 17px;
  }
  .palette button,
  .environments span {
    height: 32px;
  }
}
@media (max-width: 365px) {
  .showroom .board {
    display: none;
  }
  .mast {
    padding: 0 8px;
    gap: 4px;
  }
  .showroom .action {
    padding: 0 6px;
  }
}
@media (max-height: 550px) {
  .caption h3 {
    font-size: 18px;
  }
  .floatbar {
    bottom: 10px;
  }
  .caption,
  .arrows {
    top: 12px;
  }
  .detail {
    display: none;
  }
}
</style>
