<script setup lang="ts">
import { computed, ref } from 'vue';
import { Columns2, ArrowLeftRight, ImagePlus, X, PenTool, ChevronLeft, ChevronRight } from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import type { Asset, Job } from '@/types';
const props = defineProps<{ assets: Asset[]; jobs: Job[] }>();
const ui = useUiStore();
const modal = ref<HTMLDialogElement>();
const examples = [
  '/heroes/sky.webp',
  '/heroes/comic.jpg',
  '/thumbs/portrait-1.jpg',
  '/thumbs/portrait-3.jpg',
  '/thumbs/guochao-1.jpg',
  '/thumbs/guochao-2.jpg',
  '/thumbs/music-1.jpg',
  '/thumbs/music-2.jpg',
];
const custom = ref<string[]>([]);
const images = computed(() => [
  ...new Set([
    ...custom.value,
    ...props.jobs.filter((j) => j.task_type === 'image').flatMap((j) => j.result_urls || []),
    ...props.assets.filter((a) => a.asset_type === 'image').map((a) => a.url),
    ...examples,
  ]),
]);
const current = ref(0),
  pair = ref(['', '']),
  split = ref(50),
  wide = ref(false);
function open(url?: string) {
  pair.value = [url || images.value[0], images.value.find((src) => src !== (url || images.value[0]))!];
  split.value = 50;
  current.value = 0;
  modal.value?.showModal();
}
function load(e: Event) {
  const el = e.target as HTMLInputElement;
  const f = el.files?.[0];
  if (f) {
    const url = URL.createObjectURL(f);
    custom.value.unshift(url);
    pair.value[current.value] = url;
  }
  el.value = '';
}
function edit() {
  ui.canvasImport = pair.value[current.value];
  modal.value?.close();
  ui.goCanvas();
}
defineExpose({ open });
</script>
<template>
  <button class="btn-ghost compare-trigger" @click="open()"><Columns2 :size="15" />图片对比</button>
  <Teleport to="body">
    <dialog ref="modal" class="compare" @click.self="modal?.close()" aria-label="图片对比">
      <section>
        <header>
          <strong>图片对比</strong>
          <button
            @click="
              pair.reverse();
              split = 100 - split;
            "
          >
            <ArrowLeftRight :size="16" />交换
          </button>
          <button @click="wide = !wide">{{ wide ? '滑动对比' : '并排对比' }}</button>
          <button aria-label="关闭对比" @click="modal?.close()"><X :size="20" /></button>
        </header>
        <div class="pair" :class="{ wide }">
          <img :src="pair[1]" alt="方案 B" />
          <img
            :src="pair[0]"
            alt="方案 A"
            :style="{ clipPath: wide ? 'none' : 'inset(0 ' + (100 - split) + '% 0 0)' }"
          />
          <template v-if="!wide">
            <div :style="{ left: split + '%' }" class="line">
              <span><ChevronLeft :size="16" /><ChevronRight :size="16" /></span>
            </div>
            <input type="range" aria-label="调整比较分界" min="0" max="100" v-model.number="split" />
          </template>
          <i>A</i><i>B</i>
        </div>
        <header>
          <button
            v-for="(letter, i) in ['A', 'B']"
            :key="letter"
            :aria-pressed="current === i"
            @click="current = i"
          >
            替换 {{ letter }}
          </button>
          <label
            ><ImagePlus :size="16" />本机图片<input
              type="file"
              hidden
              accept="image/png,image/jpeg,image/webp"
              @change="load"
          /></label>
          <button class="edit" @click="edit">
            <PenTool :size="15" />编辑 {{ current === 0 ? 'A' : 'B' }}
          </button>
        </header>
        <div class="choices">
          <button
            v-for="(img, i) in images"
            :key="img"
            :aria-label="'选择图片 ' + (i + 1)"
            :aria-pressed="pair[current] === img"
            @click="pair[current] = img"
          >
            <img :src="img" loading="lazy" alt="" />
          </button>
        </div>
        <small>可选作品、项目素材及示例图片。上传的对比图仅供本次本机编辑。</small>
      </section>
    </dialog>
  </Teleport>
</template>
<style scoped>
.compare-trigger {
  padding: 7px 12px;
  font-size: 13px;
}
.compare {
  margin: auto;
  width: min(94vw, 1040px);
  max-height: 94dvh;
  border: 1px solid #ffffff22;
  border-radius: 21px;
  background: #151620;
  color: white;
}
.compare::backdrop {
  background: #04050ae0;
  backdrop-filter: blur(8px);
}
section {
  padding: 18px 22px;
}
header,
header button,
label,
.choices,
.line span {
  display: flex;
  align-items: center;
  gap: 7px;
}
header {
  gap: 10px;
  flex-wrap: wrap;
}
header strong {
  margin-right: auto;
  font-size: 18px;
}
header button,
label {
  font-size: 13px;
  background: #ffffff08;
  border-radius: 9px;
  color: #cfcedc;
  padding: 8px 10px;
  cursor: pointer;
  white-space: nowrap;
}
header button:hover,
label:hover,
header button[aria-pressed='true'] {
  background: #41385b;
  color: white;
}
.edit {
  margin-left: auto;
}
.pair {
  height: min(52vh, 545px);
  position: relative;
  overflow: hidden;
  border-radius: 14px;
  background: #090a10;
  margin: 16px 0;
}
.pair img,
.pair input {
  position: absolute;
  width: 100%;
  height: 100%;
  inset: 0;
  object-fit: cover;
}
.pair.wide img {
  width: 50%;
  object-fit: contain;
}
.wide img:first-child {
  left: 50%;
}
.pair input {
  cursor: ew-resize;
  opacity: 0;
  z-index: 1;
  touch-action: none;
}
.line {
  position: absolute;
  width: 2px;
  top: 0;
  bottom: 0;
  background: white;
}
.line span {
  position: absolute;
  top: 50%;
  background: #ffffff;
  color: #171721;
  width: 42px;
  height: 42px;
  gap: 0;
  justify-content: center;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  box-shadow: 0 3px 25px #0005;
}
i {
  position: absolute;
  top: 16px;
  left: 17px;
  background: #080815bd;
  border-radius: 8px;
  font: 600 14px system-ui;
  padding: 5px 11px;
}
i:last-child {
  left: auto;
  right: 17px;
}
.choices {
  overflow-x: auto;
  margin: 14px 0 6px;
}
.choices button {
  flex: none;
  border-radius: 9px;
  border: 2px solid transparent;
  overflow: hidden;
}
.choices button[aria-pressed='true'] {
  border-color: #b5a7ff;
}
.choices img {
  width: 85px;
  height: 56px;
  object-fit: cover;
}
small {
  color: #a8a8bc;
  font-size: 12px;
}
@media (max-width: 600px) {
  section {
    padding: 12px;
  }
  .pair {
    height: 40dvh;
  }
  header {
    gap: 4px;
  }
  header strong {
    font-size: 14px;
  }
  header button,
  label {
    font-size: 11px;
    padding: 7px;
  }
}
</style>
