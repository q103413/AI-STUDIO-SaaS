<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue';
import { ArrowUpRight, ChevronRight, Clapperboard, Blend, PanelsTopLeft, Pause, Play } from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { defaults, paint } from '@/labs/sculpture';
import { recipe } from '@/labs/recipe';
const Exhibit = defineAsyncComponent(() => import('./Exhibit.vue'));
const ui = useUiStore(),
  root = ref<HTMLElement>(),
  canvas = ref<HTMLCanvasElement>();
const live = ref(false),
  active = ref(false),
  paused = ref(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
let observer: IntersectionObserver,
  frame = 0,
  last = 0;
const sample = { ...defaults, form: 3, tilt: 12, palette: 2, density: 49, zoom: 119, showTitle: false };
function play(now: number) {
  if (!active.value || paused.value || !canvas.value) return;
  if (now - last > 60) {
    paint(canvas.value, sample, (now % 13000) / 13000);
    last = now;
  }
  frame = requestAnimationFrame(play);
}
function toggle() {
  paused.value = !paused.value;
  cancelAnimationFrame(frame);
  play(performance.now());
}
onMounted(() => {
  observer = new IntersectionObserver(([e]) => {
    active.value = e.isIntersecting;
    cancelAnimationFrame(frame);
    if (active.value) {
      live.value = true;
      paint(canvas.value!, sample, 0);
      play(performance.now());
    }
  });
  observer.observe(root.value!);
});
onBeforeUnmount(() => {
  observer.disconnect();
  cancelAnimationFrame(frame);
});
function motion() {
  ui.motionRecipe = recipe({ ...sample, title: '引力结', caption: 'S T U D I O   /   0 3' });
  ui.view = 'motion';
}
</script>
<template>
  <section class="spotlight" ref="root">
    <div class="heading">
      <h2>精选体验</h2>
      <button @click="ui.localWorks()">本机作品<ChevronRight :size="15" /></button>
    </div>
    <div class="features">
      <div class="exhibit"><Exhibit v-if="live" :active="active" /></div>
      <div class="motion feature">
        <canvas ref="canvas" width="640" height="510" />
        <button class="play" :title="paused ? '播放光影' : '暂停光影'" @click="toggle">
          <Play v-if="paused" /><Pause v-else />
        </button>
        <button class="destination" @click="motion">
          <span><Blend />光影实验室</span><small>引力结 · 编辑动态曲面</small><ArrowUpRight />
        </button>
      </div>
      <div class="side">
        <button class="feature board" aria-label="进入灵感拼贴" @click="ui.openBoard()">
          <div class="stack">
            <img
              v-for="photo in ['sky.webp', 'portrait.jpg', 'guochao.jpg']"
              :key="photo"
              :src="'/heroes/' + photo"
              alt=""
              loading="lazy"
            />
          </div>
          <span><PanelsTopLeft />灵感拼贴</span><small>组图与取色</small><ArrowUpRight />
        </button>
        <button class="feature director" @click="ui.view = 'director'">
          <div class="strip">
            <img
              v-for="photo in ['comic', 'pet', 'music']"
              :key="photo"
              :src="'/heroes/' + photo + '.jpg'"
              loading="lazy"
              alt=""
            />
          </div>
          <span><Clapperboard />导演台</span><small>从故事到分镜</small><ArrowUpRight />
        </button>
      </div>
    </div>
  </section>
</template>
<style scoped>
.heading,
.heading button,
.feature span,
.play {
  display: flex;
  align-items: center;
  gap: 7px;
}
.heading {
  justify-content: space-between;
  margin: 26px 0 16px;
}
.heading h2 {
  font-size: 22px;
  font-weight: 650;
  color: #f6f6fc;
}
.heading button {
  font-size: 13px;
  color: #a7a5bb;
}
.heading button:hover {
  color: white;
}
.features,
.side {
  display: grid;
  gap: 16px;
}
.features {
  grid-template-columns: 1.52fr 1fr 1fr;
  height: clamp(272px, 21vw, 354px);
}
.exhibit,
.feature {
  border-radius: 20px;
  position: relative;
  overflow: hidden;
  isolation: isolate;
}
.exhibit {
  background: #938ebe url(/models/camera.webp) center/cover no-repeat;
}
.feature {
  color: white;
  text-align: left;
  border: 1px solid #ffffff14;
}
.motion {
  background: #06050e;
}
.motion canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.play {
  position: absolute;
  top: 15px;
  right: 15px;
  justify-content: center;
  color: white;
  background: #16132778;
  border-radius: 50%;
  border: 1px solid #ffffff4d;
  width: 30px;
  height: 30px;
  z-index: 1;
}
.play svg {
  width: 14px;
}
.destination {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: start;
  justify-content: end;
  background: linear-gradient(transparent 53%, #080512df);
  text-align: left;
  padding: 22px;
}
.feature span {
  font-size: clamp(16px, 1.35vw, 22px);
  font-weight: 600;
}
.feature small {
  font-size: 12px;
  color: #fffc;
  margin-top: 5px;
}
.feature span svg {
  width: 18px;
}
.feature .destination > svg,
.side button > svg {
  width: 19px;
  position: absolute;
  right: 17px;
  bottom: 19px;
  transition: 0.22s;
}
.feature:hover button.destination > svg,
.side button:hover > svg {
  transform: translate(2px, -2px);
}
.side {
  grid-template-rows: 1fr 1fr;
}
.side button {
  padding: 0 6%;
  display: flex;
  align-items: start;
  flex-direction: column;
  justify-content: center;
}
.side button > svg {
  position: static;
  margin-top: 9px;
  height: 16px;
}
.board {
  background: linear-gradient(110deg, #3b233b, #906555);
}
.director {
  background: linear-gradient(110deg, #14253d, #405888);
}
.stack,
.strip {
  position: absolute;
  right: 4%;
  width: 46%;
  height: 85%;
  top: 9%;
  z-index: -1;
  transition: transform 0.4s;
}
.stack {
  transform: rotate(-7deg);
}
.stack img {
  position: absolute;
  inset: 8% 0 0 28%;
  width: 46%;
  height: 88%;
  border: 3px solid #f8f4ea;
  border-bottom-width: 9px;
  border-radius: 5px;
  object-fit: cover;
  box-shadow: 0 3px 12px #180a2144;
  transition: 0.4s;
}
.stack img:first-child {
  transform: translate(-47%, 8%) rotate(-15deg);
}
.stack img:last-child {
  transform: translate(49%, 4%) rotate(16deg);
}
.board:hover .stack img:first-child {
  transform: translate(-77%, 6%) rotate(-21deg);
}
.board:hover .stack img:last-child {
  transform: translate(73%, 2%) rotate(23deg);
}
.strip {
  background:
    linear-gradient(90deg, #15141e 5px, transparent 5px) 0 0/9px 100%,
    #c0c4d3;
  height: 199%;
  top: -43%;
  width: 38%;
  right: 7%;
  padding: 0 9px;
  transform: rotate(19deg);
  display: grid;
  gap: 5px;
  grid-template-rows: repeat(3, 1fr);
}
.strip img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  min-height: 0;
  outline: 4px solid #14141e;
}
.director:hover .strip {
  transform: rotate(13deg) translateY(-16%);
}
@media (max-width: 1100px) {
  .features {
    height: 258px;
    gap: 12px;
    grid-template-columns: 1.3fr 1fr 0.97fr;
  }
  .side {
    gap: 12px;
  }
  .feature small {
    font-size: 11px;
  }
  .feature span {
    font-size: 15px;
  }
}
@media (max-width: 960px) {
  .features {
    height: auto;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 280px 139px;
  }
  .side {
    grid-column: 1/-1;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr;
  }
}
@media (max-width: 700px) {
  .heading {
    margin: 16px 0 12px;
  }
  .heading h2 {
    font-size: 19px;
  }
  .features {
    grid-template-rows: 245px 185px;
    gap: 10px;
    grid-template-columns: 1fr 1fr;
  }
  .exhibit {
    grid-column: 1/-1;
  }
  .feature,
  .exhibit {
    border-radius: 15px;
  }

  .side {
    grid-column: auto;
    grid-template-rows: 1fr 1fr;
    grid-template-columns: 1fr;
    gap: 10px;
  }
  .feature span {
    font-size: 14px;
  }
  .feature span svg,
  .side button > svg,
  .feature button.destination > svg {
    display: none;
  }
  .destination {
    padding: 12px;
  }
  .feature small {
    font-size: 10px;
  }
  .play {
    top: 9px;
    right: 9px;
    width: 26px;
    height: 26px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .stack,
  .strip,
  .stack img {
    transition: none;
  }
}
</style>
