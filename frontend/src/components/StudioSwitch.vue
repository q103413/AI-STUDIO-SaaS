<script setup lang="ts">
import { labs } from '@/labs/suite/catalog';
import { Blend, PanelsTopLeft } from 'lucide-vue-next';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Search,
  X,
  Aperture,
  PenTool,
  Images,
  Clapperboard,
  Orbit,
  Box,
  Workflow,
  Scan,
  Sparkles,
  House,
  Image,
  Film,
  PenLine,
  Pin,
  PinOff,
} from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { useWorkbenchStore } from '@/stores/workbench';
import { useAuthStore } from '@/stores/auth';
const ui = useUiStore();
const auth = useAuthStore();
const menu = ref<HTMLDialogElement>(),
  search = ref<HTMLInputElement>();
const query = ref(''),
  focus = ref(0);
const workbench = useWorkbenchStore();
const mainPages = [
  ['home', '创作首页', '浏览主题与灵感模板', House, '首页 Home', '首页'],
  ['workbench', '创作工作台', '图片、视频与写作', Aperture, '生成 文档 Workbench', '工作台'],
  ['gallery', '作品库', '查看、比较并管理素材', Images, '画廊 资产 Gallery', '作品库'],
] as const;
// Full and compact labels share a single destination, icon and search description.
const studios = [
  ['modelstudio', '3D 模型', '拆解六款产品，调色布光', Box, 'GLB OBJ Model', '3D 模型', '#89baff'],
  ['director', '导演台', '拆解剧本与预演分镜', Clapperboard, '分镜 Director', '导演台', '#f5a2ce'],
  ['gaussian', '3D 世界', '漫游高斯泼溅场景', Orbit, 'Gaussian Splatting', '3D 世界', '#5ddde6'],
  ['agent', '创作工作流', '组合节点与运行任务', Workflow, '编排 Agent', '工作流', '#ffc07e'],
  [
    'motion',
    '光影实验室',
    '设计粒子雕塑，导出循环动效',
    Blend,
    '动效 海报 Motion Lab',
    '光影实验室',
    '#bca2ff',
  ],
  ['canvas', '无限画布', '排版、蒙版与图层', PenTool, '绘图 Canvas', '无限画布', '#78c7ff'],
  [
    'board',
    '灵感拼贴',
    '拼贴图片，提取色板与排版',
    PanelsTopLeft,
    '设计板 情绪板 Moodboard',
    '灵感拼贴',
    '#bde594',
  ],
  ['multimodal', '多模态实验室', '图像与音视频分析示例', Scan, 'Lab', '多模态', '#ffa380'],
  ['astra', 'Astra 对话', '体验创作问答', Sparkles, '聊天 chat', 'Astra', '#caadff'],
] as const;
const starters = [
  ['image', '图片创作', '从电商图片模板进入工作台', Image, '图像 image', '图片创作', '#ac93ff'],
  ['video', '视频生成', '从分镜示例进入工作台', Film, '视频 video', '视频生成', '#72c9ff'],
  ['doc', '文案写作', '从文案模板进入工作台', PenLine, '写作 doc', '文案写作', '#69e3c2'],
] as const;
const extra = labs.map((l) => [l.id, l.name, l.sub, l.icon, '工作区 ' + l.id] as const);
const tools = [...mainPages, ...studios, ...starters, ...extra];
type Destination = (typeof tools)[number][0];
const starts = {
  image: { sceneId: 'ecom', taskFilter: 'image', applyTemplate: true },
  video: { sceneId: 'comic', taskFilter: 'video', exampleId: 'comic-2' },
  doc: { sceneId: 'writing', taskFilter: 'doc', applyTemplate: true },
} as const;
const home = computed(() => ui.view === 'home');
const defaults = [...studios, ...starters];
const order = ref<string[]>([]);
const orderKey = 'studio-deck-' + auth.user?.id;
try {
  const ids = JSON.parse(localStorage.getItem(orderKey) || '[]');
  if (Array.isArray(ids)) order.value = ids;
  document.documentElement.classList.toggle('deck-small', localStorage.getItem('studio-density') === 'small');
} catch {}
const visibleTools = computed(() =>
  (home.value ? [...defaults] : [...studios]).sort((a, b) => {
    const rank = (id: string) => (order.value.includes(id) ? order.value.indexOf(id) : defaults.length);
    return rank(a[0]) - rank(b[0]);
  }),
);
const covers: Record<string, string> = {
  modelstudio: '/models/camera.webp',
  director: '/heroes/comic.jpg',
  gaussian: '/heroes/sky.webp',
  agent: '/heroes/finance.jpg',
  motion: '/heroes/music.jpg',
  canvas: '/heroes/guochao.jpg',
  board: '/thumbs/guochao-1.jpg',
  multimodal: '/thumbs/finance-2.jpg',
  astra: '/heroes/eclipse.webp',
  image: '/heroes/ecom.jpg',
  video: '/thumbs/comic-2.jpg',
  doc: '/heroes/writing.jpg',
};
const preview = ref<{ x: number; y: number; id: string; name: string; desc: string }>();
let dragging = '',
  timer = 0;
function hidePreview() {
  clearTimeout(timer);
  preview.value = undefined;
}
function hint(e: MouseEvent, id: string, name: string, desc: string) {
  hidePreview();
  if (dragging || !matchMedia('(hover:hover) and (min-width:1001px)').matches) return;
  const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
  timer = window.setTimeout(
    () =>
      (preview.value = {
        id,
        name,
        desc,
        x: Math.max(10, Math.min(innerWidth - 248, box.x + box.width / 2 - 119)),
        y: box.bottom + 7,
      }),
    330,
  );
}
function reorder(id: string) {
  if (!dragging || id === dragging) return;
  const ids: string[] = visibleTools.value.map((v) => v[0]);
  const target = ids.indexOf(id);
  ids.splice(ids.indexOf(dragging), 1);
  ids.splice(target, 0, dragging);
  order.value = ids;
  dragging = '';
  try {
    localStorage.setItem(orderKey, JSON.stringify(ids));
  } catch {
    ui.info('排序仅本次有效');
  }
}
const key = 'studio-pinned-' + auth.user?.id;
const pins = ref<string[]>([]);
try {
  const v = JSON.parse(localStorage.getItem(key) || '[]');
  if (Array.isArray(v)) pins.value = v;
} catch {}
function pin(id: string) {
  pins.value = pins.value.includes(id) ? pins.value.filter((v) => v !== id) : [id, ...pins.value];
  try {
    localStorage.setItem(key, JSON.stringify(pins.value));
  } catch {
    ui.info('仅本次有效');
  }
}
const matching = computed(() =>
  tools
    .filter(
      ([id, name, desc, , tags]) =>
        !(ui.view === 'workbench' && (id === 'image' || id === 'video' || id === 'doc')) &&
        (name + desc + tags + id)
          .toLowerCase()
          .replace(/\s/g, '')
          .includes(query.value.toLowerCase().replace(/\s/g, '')),
    )
    .sort((a, b) => Number(pins.value.includes(b[0])) - Number(pins.value.includes(a[0]))),
);

async function launch() {
  query.value = '';
  focus.value = 0;
  menu.value?.showModal();
  await nextTick();
  search.value?.focus();
}
function go(id: Destination) {
  menu.value?.close();
  hidePreview();
  if (id === 'host' || id === 'arena' || id === 'drama' || id === 'cases' || id === 'cut' || id === 'photo') {
    ui.openLab(id);
    return;
  }
  if (id === 'image' || id === 'video' || id === 'doc') {
    if (ui.view === 'workbench') return;
    workbench.pendingEntry = starts[id];
    ui.goWorkbench();
    return;
  }
  if (id === 'home' && home.value) {
    window.scrollTo({
      top: 0,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
    return;
  }
  if (ui.view === id) return;
  ui.view = id;
}
function step(delta: number) {
  if (!matching.value.length) return;
  focus.value = (focus.value + delta + matching.value.length) % matching.value.length;
  menu.value?.querySelectorAll('article')[focus.value]?.scrollIntoView({ block: 'nearest' });
}
function keys(e: KeyboardEvent) {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === 'k' &&
    ui.view !== 'workbench' &&
    !document.querySelector('dialog[open]')
  ) {
    e.preventDefault();
    launch();
  }
}
watch(query, () => (focus.value = 0));
onMounted(() => window.addEventListener('keydown', keys));
onBeforeUnmount(() => {
  hidePreview();
  window.removeEventListener('keydown', keys);
});
</script>
<template>
  <div class="top-line" :class="{ landing: home, project: ui.view === 'workbench' || ui.view === 'agent' }">
    <div class="links">
      <button class="brand" aria-label="返回首页" @click="go('home')">
        <Aperture :size="28" /><strong>AI Studio</strong>
      </button>
      <button
        v-for="[id, name, , , , short] in mainPages"
        :key="id"
        class="direct"
        :aria-label="name"
        :aria-current="ui.view === id ? 'page' : undefined"
        @click="go(id)"
      >
        <span class="full">{{ name }}</span
        ><span class="short">{{ short }}</span>
      </button>
    </div>
    <slot name="context" />
    <button class="launch" aria-label="切换创作工具" title="搜索和置顶创作工具" @click="launch">
      <Search :size="16" /><span>搜索工具</span><kbd v-if="ui.view !== 'workbench'">Ctrl K</kbd>
    </button>
    <slot />
  </div>
  <nav class="tool-deck" :class="{ landing: home }" aria-label="创作工具">
    <button
      v-for="[id, name, desc, icon, , short, color] in visibleTools"
      :key="id"
      :data-tool="id"
      :draggable="home"
      @dragstart="
        hidePreview();
        dragging = id;
      "
      @dragend="dragging = ''"
      @dragover.prevent
      @drop.prevent="reorder(id)"
      @mouseenter="hint($event, id, name, desc)"
      @mouseleave="hidePreview"
      :aria-label="name"
      :aria-current="ui.view === id ? 'page' : undefined"
      :style="{ '--accent': color }"
      @click="go(id)"
    >
      <span class="glyph"><component :is="icon" :stroke-width="1.8" /></span>
      <span class="full">{{ name }}</span
      ><span class="short">{{ short }}</span>
    </button>
  </nav>
  <Teleport to="body">
    <div v-if="preview" class="tool-tip" :style="{ left: preview.x + 'px', top: preview.y + 'px' }">
      <div><img :src="covers[preview.id]" alt="" /></div>
      <strong>{{ preview.name }}</strong>
      <p>{{ preview.desc }}</p>
      <small v-if="home">拖动图标调整顺序</small>
    </div>
    <dialog ref="menu" class="launcher" aria-label="创作工具" @click.self="menu?.close()">
      <section>
        <label
          ><Search :size="20" /><input
            v-model="query"
            ref="search"
            placeholder="找到创作工具…"
            @keydown.down.prevent="step(1)"
            @keydown.up.prevent="step(-1)"
            @keydown.enter.prevent="matching[focus] && go(matching[focus][0])" />
          <button aria-label="关闭" @click="menu?.close()"><X :size="19" /></button
        ></label>
        <div class="choices">
          <article
            v-for="([id, name, desc, icon], i) in matching"
            :key="id"
            :class="{ highlight: i === focus }"
            @mouseenter="focus = i"
          >
            <button @click="go(id)">
              <i><component :is="icon" :size="20" /></i
              ><span
                >{{ name }}<small>{{ desc }}</small></span
              >
            </button>
            <button :title="pins.includes(id) ? '取消置顶' : '置顶'" @click="pin(id)">
              <Pin :size="15" :fill="pins.includes(id) ? 'currentColor' : 'none'" />
            </button>
          </article>
          <p v-if="!matching.length">没有找到这个工具，请换个关键词</p>
        </div>
        <footer><span>↑ ↓ 选择　 Enter 进入　 Esc 关闭</span> <span>图钉可置顶常用工具</span></footer>
      </section>
    </dialog>
  </Teleport>
</template>
<style scoped>
.tool-tip {
  position: fixed;
  width: 238px;
  background: #191923;
  color: white;
  padding: 9px 9px 13px;
  border-radius: 15px;
  border: 1px solid #ffffff21;
  box-shadow: 0 15px 38px #03031880;
  pointer-events: none;
  z-index: 80;
  font-size: 14px;
}
.tool-tip div {
  overflow: hidden;
  border-radius: 9px;
  margin-bottom: 8px;
}
.tool-tip img {
  width: 100%;
  height: 105px;
  object-fit: cover;
}
.tool-tip small,
.tool-tip p {
  display: block;
  color: #c1bcd6;
  font-size: 12px;
  margin-top: 3px;
}
.tool-tip small {
  color: #ada0fc;
}
@media (prefers-reduced-motion: no-preference) {
  .tool-tip img {
    animation: toolZoom 4s ease-out forwards;
  }
  @keyframes toolZoom {
    to {
      transform: scale(1.13);
    }
  }
}
html.deck-small .landing.tool-deck button {
  min-height: 37px;
  gap: 4px;
  font-size: 12px;
}
html.deck-small .landing.tool-deck button .glyph {
  display: none;
}
@media (min-width: 1250px) {
  html.deck-small .landing.tool-deck button {
    flex-direction: row;
  }
  html.deck-small .landing.tool-deck button .glyph {
    display: grid;
    width: 19px;
    height: 20px;
    background: none;
    border: none;
    box-shadow: none;
  }
  html.deck-small .landing.tool-deck .glyph svg {
    width: 16px;
    height: 16px;
  }
}

.links,
.top-line,
.links button,
.launch,
.tool-deck button,
.launcher label,
.choices article,
.choices button,
.launcher footer {
  display: flex;
  align-items: center;
}
.top-line {
  min-height: 52px;
  gap: 10px;
}
.top-line.landing {
  min-height: 61px;
}
.links {
  gap: 3px;
  flex: none;
}
.links button,
.launch {
  border-radius: 10px;
  color: #b5b5c9;
  font-size: 13px;
  gap: 7px;
  padding: 8px 12px;
  white-space: nowrap;
  transition:
    background 0.18s,
    color 0.18s;
}
.links .brand {
  padding: 0 15px 0 0;
  color: #ad9bff;
}
.brand strong {
  color: white;
  font-size: 20px;
  letter-spacing: -0.7px;
}
.links button:hover,
.links button[aria-current],
.launch:hover {
  color: white;
  background: #ffffff0d;
}
.links .brand:hover {
  background: none;
}
.top-line .launch {
  margin-left: auto;
  border: 1px solid #ffffff12;
  background: #ffffff06;
  color: #bebed0;
  justify-content: center;
}
.launch kbd {
  font: 11px system-ui;
  border: 1px solid #ffffff14;
  border-radius: 4px;
  padding: 1px 5px;
  color: #aaa7ba;
  margin-left: 10px;
}
.launch:hover {
  background: #ffffff10;
  color: white;
}
.short {
  display: none;
}
.tool-deck {
  display: grid;
  grid-template-columns: repeat(9, minmax(0, 1fr));
  gap: 5px;
  padding: 5px 0 6px;
  border-top: 1px solid #ffffff0e;
}
.tool-deck button {
  min-width: 0;
  isolation: isolate;
  position: relative;
  justify-content: center;
  gap: 7px;
  white-space: nowrap;
  color: #d5d5e2;
  font-size: 13px;
  font-weight: 520;
  border: 1px solid transparent;
  border-radius: 10px;
  min-height: 35px;
  transition:
    background 0.2s,
    color 0.2s,
    border-color 0.2s;
}
.glyph {
  color: var(--accent);
  display: grid;
  place-items: center;
  flex: none;
}
.glyph svg {
  width: 18px;
  height: 18px;
}
.tool-deck button:hover,
.tool-deck button[aria-current] {
  color: #fff;
  background: color-mix(in srgb, var(--accent) 12%, transparent);
  border-color: color-mix(in srgb, var(--accent) 26%, transparent);
}
.tool-deck button[aria-current]:after {
  content: '';
  height: 2px;
  border-radius: 2px;
  position: absolute;
  bottom: -7px;
  left: 22%;
  width: 56%;
  background: var(--accent);
  box-shadow: 0 0 9px color-mix(in srgb, var(--accent) 50%, transparent);
}
.top-line button:focus-visible,
.tool-deck button:focus-visible {
  outline: 2px solid #b19aff;
  outline-offset: 1px;
}
.tool-deck.landing {
  grid-template-columns: repeat(12, minmax(0, 1fr));
  gap: 6px;
  padding: 9px 0 11px;
}
.landing.tool-deck button {
  flex-direction: column;
  gap: 7px;
  min-height: 78px;
  font-size: 14px;
  letter-spacing: 0.015em;
  color: #ececf5;
  border-radius: 15px;
}
.landing .glyph {
  border: 1px solid color-mix(in srgb, var(--accent) 23%, transparent);
  width: 42px;
  height: 42px;
  border-radius: 14px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--accent) 17%, #131420), #191a27);
  box-shadow:
    0 4px 12px #0002,
    inset 0 1px #ffffff0a;
  transition:
    transform 0.22s,
    box-shadow 0.22s;
}
.landing .glyph svg {
  width: 22px;
  height: 22px;
}
.landing button:hover .glyph {
  transform: translateY(-2px);
  box-shadow: 0 2px 16px color-mix(in srgb, var(--accent) 18%, transparent);
}
@media (min-width: 1001px) {
  .landing [data-tool='motion']:before,
  .landing [data-tool='multimodal']:before,
  .landing [data-tool='image']:before {
    content: '';
    position: absolute;
    left: -4px;
    top: 20%;
    height: 60%;
    width: 1px;
    background: #ffffff1c;
  }
}
@media (max-width: 1320px) {
  .tool-deck .full {
    display: none;
  }
  .tool-deck .short {
    display: inline;
  }
  .landing.tool-deck button {
    font-size: 13px;
  }
  .project .launch span,
  .project .launch kbd {
    display: none;
  }
  .project .links button {
    padding: 7px 9px;
  }
}
@media (max-width: 1100px) {
  .project .brand strong {
    display: none;
  }
  .top-line {
    gap: 7px;
  }
  .links button {
    padding: 7px 8px;
  }
  .links .brand {
    padding-right: 6px;
  }
  .links .short {
    display: inline;
  }
  .links .full {
    display: none;
  }
  .launch kbd {
    display: none;
  }
  .tool-deck button {
    gap: 5px;
    font-size: 12px;
  }
}
@media (max-width: 1000px) {
  .tool-deck.landing {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    padding: 10px 0;
    gap: 7px;
  }
  .landing.tool-deck button {
    flex-direction: row;
    gap: 7px;
    min-height: 43px;
    justify-content: flex-start;
    padding: 0 8px;
    border-radius: 11px;
    background: #ffffff04;
    border-color: #ffffff0d;
  }
  .landing .glyph {
    width: 28px;
    height: 28px;
    border-radius: 9px;
  }
  .landing .glyph svg {
    width: 17px;
    height: 17px;
  }
  .tool-deck:not(.landing) button {
    flex-direction: column;
    gap: 3px;
    padding: 5px 0;
    font-size: 11px;
  }
}
@media (max-width: 855px) {
  .brand strong,
  .launch span {
    display: none;
  }
  .top-line .links button {
    padding: 7px;
  }
  .top-line .links .brand {
    padding: 0 5px 0 0;
  }
  .top-line .launch {
    padding: 8px;
  }
  .landing.tool-deck button {
    font-size: 12px;
    padding: 0 3px;
    gap: 4px;
    justify-content: center;
  }
  .landing .glyph {
    width: 23px;
    height: 25px;
  }
  .top-line.landing {
    min-height: 53px;
  }
}
@media (max-width: 700px) {
  .top-line .links {
    gap: 0;
  }
  .top-line .links button {
    font-size: 12px;
    padding: 8px 6px;
  }
  .top-line .launch {
    padding: 7px;
  }
  .top-line .brand svg {
    width: 23px;
  }
  .top-line {
    gap: 5px;
    min-height: 48px;
  }
  .tool-deck:not(.landing) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 3px;
    padding: 4px 0;
  }
  .tool-deck:not(.landing) button {
    flex-direction: row;
    gap: 5px;
    min-height: 32px;
    font-size: 12px;
    padding: 0;
    background: #ffffff04;
    border-radius: 8px;
  }
  .tool-deck button[aria-current] {
    color: var(--accent);
    background: color-mix(in srgb, var(--accent) 14%, transparent) !important;
  }
  .tool-deck button[aria-current]:after {
    display: none;
  }
  .glyph svg {
    width: 16px;
    height: 16px;
  }
  .tool-deck.landing {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
    padding: 9px 0 12px;
  }
  .landing.tool-deck button {
    flex-direction: column;
    gap: 3px;
    min-height: 55px;
    padding: 0;
    justify-content: center;
    background: linear-gradient(135deg, color-mix(in srgb, var(--accent) 10%, #13131c), #171720);
    border-color: color-mix(in srgb, var(--accent) 15%, transparent);
  }
  .landing .glyph {
    width: 22px;
    height: 22px;
    box-shadow: none;
    border: 0;
    background: none;
  }
  .landing .glyph svg {
    width: 19px;
    height: 19px;
  }
  .project {
    flex-wrap: wrap;
    padding: 5px 0;
  }
}
@media (max-width: 380px) {
  .top-line {
    gap: 4px;
  }
  .top-line .links button {
    padding: 6px 4px;
  }
  .top-line .launch {
    padding: 6px;
  }
  .landing.tool-deck button,
  .tool-deck:not(.landing) button {
    font-size: 11px;
  }
}
@media (max-height: 550px) and (orientation: landscape) {
  .tool-deck:not(.landing) {
    grid-template-columns: repeat(9, minmax(0, 1fr));
    gap: 1px;
  }
  .tool-deck:not(.landing) button {
    flex-direction: column;
    font-size: 10px;
    gap: 2px;
    padding: 2px 0;
  }
  .tool-deck:not(.landing) button[data-tool='motion'] .short {
    font-size: 0;
  }
  .tool-deck:not(.landing) button[data-tool='motion'] .short:after {
    content: '光影';
    font-size: 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .landing button:hover .glyph {
    transform: none;
  }
}
.launcher {
  margin: auto;
  border-radius: 20px;
  width: min(94vw, 650px);
  border: 1px solid #ffffff22;
  background: #151620;
  color: #f8f8ff;
  box-shadow: 0 24px 80px #0009;
}
.launcher::backdrop {
  background: #05070dd6;
  backdrop-filter: blur(9px);
}
.launcher label {
  padding: 21px;
  gap: 14px;
  border-bottom: 1px solid #ffffff10;
  color: #aaa6c6;
}
input {
  flex: 1;
  min-width: 0;
  outline: none;
  background: none;
  color: white;
}
.choices {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  padding: 12px;
  max-height: 60dvh;
  overflow: auto;
}
.choices article {
  border-radius: 12px;
  gap: 4px;
}
.choices button:first-child {
  flex: 1;
  gap: 13px;
  text-align: left;
  padding: 13px 8px 13px 13px;
  font-size: 14px;
}
.choices button:last-child {
  padding: 10px 14px;
  color: #b3a4fa;
}
.choices i {
  display: grid;
  place-items: center;
  width: 39px;
  height: 39px;
  border-radius: 12px;
  background: #8475da20;
  color: #baafff;
}
.choices .highlight {
  background: #ffffff09;
}
.choices small {
  display: block;
  color: #9e9eb2;
  margin-top: 3px;
  font-size: 12px;
}
.launcher footer,
.choices p {
  padding: 14px 22px;
  border-top: 1px solid #ffffff10;
  color: #a8a8bd;
  font-size: 12px;
  justify-content: space-between;
}
@media (max-width: 600px) {
  .choices {
    grid-template-columns: 1fr;
  }
  .launcher footer span:first-child {
    display: none;
  }
}
</style>
