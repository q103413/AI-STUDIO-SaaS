<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch } from 'vue';
import {
  Aperture,
  ArrowUpRight,
  Pause,
  Play,
  ChevronRight,
  ChevronLeft,
  X,
  Maximize2,
} from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import ModelViewer from '@/components/modelstudio/ModelViewer.vue';
import type { StudioScene } from '@/components/modelstudio/scene';
import { PRODUCT_TEMPLATES } from '@/data/modelStudioDefs';
import { present } from './presenter';
import { tour } from './catalog';
const ui = useUiStore();
const pages = [
  ['工业设计', '拆开一台相机', '旋转机身，查看镜组和内部结构。', '进入 3D 工坊'],
  ['数字人', '让角色开口', '三款虚拟主播，跟随录音实时播报。此处为静音动效。', '试播中文旁白'],
  ['工作流', '从构思到出图', '节点编排演示 · 不执行生成任务', '编排工作流'],
  ['调色对比', '一幕，两种气氛', '拖动滑块查看原片与银盐黑白的区别。', '比较更多效果'],
  ['短剧创作', '把故事剪成短片', '云海来信 · 三镜头预演', '编辑镜头'],
];
const frames = ['/thumbs/music-1.jpg', '/heroes/sky.webp', '/heroes/eclipse.webp'];
const i = ref(0),
  play = ref(!matchMedia('(prefers-reduced-motion: reduce)').matches),
  phase = ref(0),
  failed = ref(false),
  split = ref(50),
  canvas = ref<HTMLCanvasElement>();
const page = computed(() => pages[i.value]);
let last = 0,
  raf = 0,
  model: StudioScene | undefined,
  expanded = false;
function ready(m: StudioScene) {
  model = m;
  m.template(PRODUCT_TEMPLATES[0]);
  m.backdrop(3);
  m.rotate(play.value);
}
function manual() {
  play.value = false;
  model?.rotate(false);
}
function jump(n: number, manualStep = true) {
  if (manualStep) manual();
  const target = (n + pages.length) % pages.length;
  if (target !== i.value) model = undefined;
  i.value = target;
  phase.value = 0;
  expanded = false;
  model?.explode(0, true);
  model?.rotate(play.value);
}
watch(play, (run) => model?.rotate(run && !expanded));
function frame(now: number) {
  const dt = Math.min(100, now - last);
  last = now;
  if (play.value) {
    phase.value += dt / 9000;
    if (phase.value >= 1) jump(i.value + 1, false);
    if (model && phase.value > 0.44 && !expanded) {
      expanded = true;
      model.rotate(false);
      model.explode(1, true);
    }
    if (i.value === 3) split.value = 50 + 44 * Math.sin(phase.value * 2 * Math.PI);
  }
  if (canvas.value)
    present(
      canvas.value.getContext('2d')!,
      phase.value * 9,
      Math.abs(Math.sin(phase.value * 102)) * 0.88,
      '',
    );
  raf = requestAnimationFrame(frame);
}
function exit(open = false) {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  if (!open) {
    ui.goHome();
    return;
  }
  if (i.value === 0) {
    ui.featuredModel = { index: 0, color: PRODUCT_TEMPLATES[0].defaultColor, expanded };
    ui.goModelStudio();
  } else if (i.value === 2) ui.goAgent();
  else ui.openLab(i.value === 1 ? 'host' : i.value === 3 ? 'arena' : 'drama');
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape') exit();
  if (e.target instanceof HTMLInputElement || (e.target instanceof HTMLButtonElement && e.code === 'Space'))
    return;
  if (e.code === 'Space') {
    e.preventDefault();
    play.value = !play.value;
  }
  if (e.key === 'ArrowRight') jump(i.value + 1);
  if (e.key === 'ArrowLeft') jump(i.value - 1);
}
onMounted(() => {
  for (const src of [...frames, '/heroes/portrait.jpg']) {
    const img = new Image();
    img.src = src;
  }
  window.addEventListener('keydown', key);
  raf = requestAnimationFrame(frame);
});
onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  window.removeEventListener('keydown', key);
});
</script>
<template>
  <section class="presentation">
    <header class="row spread">
      <h2><Aperture /> AI Studio　/　作品巡演</h2>
      <div class="row">
        <button @click="tour()" aria-label="全屏"><Maximize2 /></button
        ><button @click="exit()"><X />退出</button>
      </div>
    </header>
    <div class="slide">
      <div class="intro">
        <small>0{{ i + 1 }}　/　{{ page[0] }}</small>
        <h1>{{ page[1] }}</h1>
        <p>{{ page[2] }}</p>
        <button class="primary" @click="exit(true)">{{ page[3] }}<ArrowUpRight /></button>
      </div>
      <div class="screen">
        <template v-if="i === 0"
          ><ModelViewer @ready="ready" @interact="manual" @unavailable="failed = true" /><img
            v-if="failed"
            src="/models/camera.webp"
            alt="相机静态预览"
        /></template>
        <canvas v-else-if="i === 1" ref="canvas" width="1200" height="900" />
        <div v-else-if="i === 2" class="flow">
          <div
            v-for="(name, k) in ['输入主题', '拆分分镜', '画面设计', '组合预览']"
            :class="{ active: phase * 4 >= k }"
          >
            <img :src="['/heroes/writing.jpg', ...frames][k]" alt="" /><b>0{{ k + 1 }}　{{ name }}</b>
          </div>
        </div>
        <template v-else-if="i === 3"
          ><img src="/heroes/portrait.jpg" alt="原片" /><img
            src="/heroes/portrait.jpg"
            style="filter: grayscale(1) contrast(1.22)"
            :style="{ clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }"
            alt="银盐黑白" /><i :style="{ left: split + '%' }" /><input
            aria-label="调色对比"
            type="range"
            v-model.number="split"
            @input="manual"
        /></template>
        <template v-else
          ><img
            :src="frames[Math.floor(phase * 3)]"
            alt=""
            :style="{ transform: 'scale(' + (1 + ((phase * 3) % 1) * 0.14) + ')' }"
          /><b class="sub">{{
            ['信，来自云的另一边。', '她追着飞鱼穿过天空。', '日落之前，她终于抵达。'][Math.floor(phase * 3)]
          }}</b></template
        >
      </div>
    </div>
    <footer class="row">
      <button aria-label="上一幕" @click="jump(i - 1)"><ChevronLeft /></button
      ><button :aria-label="play ? '暂停巡演' : '继续巡演'" @click="play = !play">
        <component :is="play ? Pause : Play" /></button
      ><button aria-label="下一幕" @click="jump(i + 1)"><ChevronRight /></button>
      <div class="steps">
        <button v-for="(item, j) in pages" :aria-pressed="j === i" @click="jump(j)">
          {{ item[0] }}<span :style="{ width: (j === i ? phase * 100 : 0) + '%' }" />
        </button>
      </div>
    </footer>
  </section>
</template>
<style scoped>
.presentation {
  display: flex;
  flex-direction: column;
  min-height: 100dvh;
  background: radial-gradient(ellipse at 65% 47%, #3b2a68, #0c0c15 68%);
  padding: 3vh 4%;
  gap: 4vh;
}
.slide {
  display: grid;
  grid-template-columns: 32% 65%;
  gap: 3%;
  align-items: center;
  flex: 1;
}
.intro small {
  font: 600 15px monospace;
  letter-spacing: 0.08em;
  color: #beaaff;
}
.intro h1 {
  font-size: clamp(32px, 4vw, 84px);
  line-height: 1.25;
  margin: 23px 0;
}
.intro p {
  max-width: 26em;
  font-size: clamp(14px, 1.14vw, 21px);
  color: #bfbad6;
  line-height: 1.8;
}
.intro button {
  margin-top: 32px;
  font-size: 16px;
  padding: 13px 22px;
}
.screen {
  position: relative;
  height: 68vh;
  overflow: hidden;
  border-radius: 26px;
  background: #13131e;
  border: 1px solid #ffffff20;
}
.screen > img,
.screen > canvas,
.screen input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.screen i {
  position: absolute;
  height: 100%;
  width: 2px;
  background: white;
}
.screen input[type='range'] {
  opacity: 0;
  cursor: ew-resize;
}
.steps {
  display: flex;
  gap: 8px;
  flex: 1;
  margin-left: 18px;
}
.steps button {
  position: relative;
  flex: 1;
  overflow: hidden;
  height: 48px;
}
.steps span {
  position: absolute;
  height: 3px;
  background: #af9eff;
  bottom: 0;
  left: 0;
}
.flow {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6%;
  padding: 7%;
  height: 100%;
  background: radial-gradient(#ffffff20 1px, transparent 1px) 0 0/20px 20px;
}
.flow div {
  min-height: 0;
  padding: 8px;
  border-radius: 15px;
  border: 1px solid #ffffff20;
  background: #1c1c27;
  filter: saturate(0) brightness(0.64);
}
.flow img {
  width: 100%;
  height: calc(100% - 36px);
  object-fit: cover;
  border-radius: 10px;
  margin-bottom: 9px;
}
.flow .active {
  filter: none;
  border-color: #a48eff;
  box-shadow: 0 0 30px #8866ff40;
}
.sub {
  position: absolute;
  bottom: 10%;
  left: 50%;
  transform: translateX(-50%);
  font-size: clamp(16px, 1.6vw, 38px);
  white-space: nowrap;
  text-shadow: 0 2px 5px black;
}
@media (max-width: 780px) {
  .slide {
    display: flex;
    flex-direction: column-reverse;
    justify-content: center;
    gap: 18px;
    align-items: stretch;
  }
  .screen {
    height: 40vh;
  }
  .steps {
    margin: 0;
    min-width: 100%;
    gap: 4px;
  }
  .steps button {
    padding: 3px;
    font-size: 11px;
  }
  .intro h1 {
    margin: 5px 0;
  }
  .intro button {
    margin-top: 10px;
  }
  .flow {
    font-size: 11px;
  }
  .presentation {
    gap: 12px;
  }
  .presentation header h2 {
    font-size: 13px;
  }
}
</style>
