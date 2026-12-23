<script setup lang="ts">
import { computed, ref, onBeforeUnmount } from 'vue';
import { Play, Pause, Download, X, ArrowRight } from 'lucide-vue-next';
import { useDirectorStore } from '@/stores/director';
import { cameraLabel, frameStill } from '@/data/directorDefs';
import { useUiStore } from '@/stores/ui';
import { useWorkbenchStore } from '@/stores/workbench';
const d = useDirectorStore(),
  ui = useUiStore(),
  wb = useWorkbenchStore();
const modal = ref<HTMLDialogElement>(),
  playing = ref(false),
  elapsed = ref(0);
const index = computed(() => {
  let total = 0;
  const i = d.shots.findIndex((s) => (total += s.duration) > elapsed.value);
  return i < 0 ? d.shots.length - 1 : i;
});
const shot = computed(() => d.shots[index.value]);
let raf = 0,
  origin = 0;
function stop() {
  cancelAnimationFrame(raf);
  playing.value = false;
}
function tick() {
  elapsed.value = Math.min(d.totalDuration, (performance.now() - origin) / 1000);
  if (elapsed.value >= d.totalDuration) stop();
  else raf = requestAnimationFrame(tick);
}
function toggle() {
  if (playing.value) {
    stop();
    return;
  }
  if (elapsed.value >= d.totalDuration) elapsed.value = 0;
  origin = performance.now() - elapsed.value * 1000;
  playing.value = true;
  raf = requestAnimationFrame(tick);
}
function jump(i: number) {
  stop();
  elapsed.value = d.shots.slice(0, i).reduce((a, s) => a + s.duration, 0);
}
function start() {
  jump(0);
  modal.value?.showModal();
  toggle();
}
function exportPlan() {
  const data = {
    brief: d.brief,
    seconds: d.totalDuration,
    shots: d.shots,
    scenes: d.scenes,
    characters: d.characters,
    notes: d.meta,
  };
  const el = document.createElement('a');
  el.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  el.download = 'AI-Studio-storyboard.json';
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 5000);
}
function takeShot() {
  wb.pendingEntry = {
    taskFilter: 'video',
    rework: {
      kind: 'video',
      prompt: shot.value.prompt,
      title: shot.value.title,
      ratio: shot.value.ratio,
      modelIds: ['mock-video'],
    },
  };
  ui.goWorkbench();
}
onBeforeUnmount(stop);
</script>
<template>
  <div class="screen-tools">
    <button @click="start"><Play :size="15" />分镜预演</button>
    <button @click="exportPlan"><Download :size="15" />导出 JSON</button>
  </div>
  <Teleport to="body">
    <dialog ref="modal" class="screening" @close="stop" @click.self="modal?.close()">
      <section v-if="shot">
        <header>
          <strong>分镜预演</strong><span>静态示意画面 · 按镜头时长播放</span
          ><button aria-label="关闭预演" @click="modal?.close()"><X :size="18" /></button>
        </header>
        <figure>
          <img :src="frameStill(d.brief, index)" alt="示例分镜" />
          <span>SHOT {{ index + 1 }} / {{ d.shots.length }}　{{ cameraLabel(shot.camera) }}</span>
          <figcaption>
            {{ shot.title }}
            <p>{{ shot.narration || shot.prompt }}</p>
          </figcaption>
        </figure>
        <footer>
          <button aria-label="播放或暂停" @click="toggle">
            <component :is="playing ? Pause : Play" :size="18" />
          </button>
          <input
            type="range"
            aria-label="预演时间"
            min="0"
            :max="d.totalDuration"
            v-model.number="elapsed"
            step=".1"
            @input="stop"
          />
          <span>{{ elapsed.toFixed(1) }} / {{ d.totalDuration }} s</span>
        </footer>
        <div class="timeline">
          <button
            v-for="(s, i) in d.shots"
            :key="i"
            :class="{ active: i === index }"
            :style="{ flex: s.duration }"
            @click="jump(i)"
          >
            {{ i + 1 }} · {{ s.duration }}s
          </button>
        </div>
        <button class="btn-primary mx-auto" @click="takeShot">
          带此镜头去创作 <ArrowRight :size="15" />
        </button>
      </section></dialog
  ></Teleport>
</template>
<style scoped>
.screen-tools,
header,
footer,
.timeline,
.screen-tools button {
  display: flex;
  align-items: center;
  gap: 10px;
}
.screen-tools {
  flex-wrap: wrap;
}
.screen-tools button {
  font-size: 12px;
  white-space: nowrap;
  padding: 7px 10px;
  background: #9380ff16;
  border: 1px solid #9380ff40;
  border-radius: 8px;
  color: #d2caff;
}
.screen-tools button:hover {
  background: #9380ff40;
}
.screening {
  margin: auto;
  width: min(96vw, 960px);
  max-height: 94dvh;
  background: #11111a;
  border-radius: 19px;
  color: white;
  border: 1px solid #ffffff22;
}
.screening::backdrop {
  background: #04050aea;
  backdrop-filter: blur(8px);
}
section {
  padding: 20px;
}
header {
  margin-bottom: 18px;
}
header button {
  margin-left: auto;
}
header span,
footer span {
  font-size: 12px;
  color: #b8b8c7;
}
figure {
  position: relative;
  height: min(52dvh, 51vw);
  border-radius: 12px;
  overflow: hidden;
}
figure img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
figure span {
  position: absolute;
  top: 15px;
  left: 16px;
  background: #0e0c16ad;
  padding: 7px 12px;
  font-size: 12px;
  border-radius: 8px;
}
figcaption {
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background: linear-gradient(transparent, #030411f0);
  padding: 35px 6% 5%;
  font-weight: 600;
  font-size: 20px;
}
p {
  font-size: 14px;
  font-weight: 400;
  margin-top: 6px;
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
input {
  flex: 1;
  min-width: 0;
  accent-color: #a894ff;
}
.timeline,
footer {
  margin: 18px 0;
}
.timeline {
  overflow: auto;
  gap: 5px;
}
.timeline button {
  font-size: 12px;
  min-width: 61px;
  white-space: nowrap;
  background: #252535;
  border-radius: 7px;
  padding: 8px;
}
.timeline .active {
  background: #6750c1;
}
section > .btn-primary {
  display: flex;
}
</style>
