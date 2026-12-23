<script setup lang="ts">
import { ref, watch, computed } from 'vue';
import { ArrowUpRight, ChevronRight, ChevronLeft, Box, Layers3, Pause, Play } from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import ModelViewer from '@/components/modelstudio/ModelViewer.vue';
import type { StudioScene } from '@/components/modelstudio/scene';
import { PRODUCT_TEMPLATES as cases } from '@/data/modelStudioDefs';
const props = defineProps<{ active: boolean }>();
const index = ref(0),
  spin = ref(!matchMedia('(prefers-reduced-motion: reduce)').matches),
  expanded = ref(false),
  failed = ref(false);
const product = computed(() => cases[index.value]),
  color = ref(product.value.defaultColor);
const ui = useUiStore();
let scene: StudioScene | undefined;
function updateSpin() {
  scene?.rotate(props.active && spin.value);
}
watch([spin, () => props.active], updateSpin);
function ready(instance: StudioScene) {
  scene = instance;
  scene.backdrop(3);
  choose(0);
}
function choose(delta: number) {
  index.value = (index.value + delta + cases.length) % cases.length;
  color.value = product.value.defaultColor;
  expanded.value = false;
  scene?.template(product.value);
  updateSpin();
}
function tint(c: string) {
  color.value = c;
  scene?.surface(c, 0);
}
function split() {
  spin.value = false;
  scene?.rotate(false);
  expanded.value = !expanded.value;
  scene?.explode(expanded.value ? 1 : 0, true);
}
function open() {
  ui.featuredModel = { index: index.value, color: color.value, expanded: expanded.value };
  ui.goModelStudio();
}
</script>
<template>
  <div class="showcase">
    <div class="viewport">
      <ModelViewer @ready="ready" @interact="spin = false" @unavailable="failed = true" />
    </div>
    <img v-if="failed" :src="'/models/' + product.id + '.webp'" :alt="product.name" />
    <div class="intro">
      <button class="open-model" @click="open"><Box />3D 模型工坊<ArrowUpRight /></button>
      <span class="series">{{ product.series }}</span>
      <h3>{{ product.name }}</h3>
      <div class="swatches" v-if="!failed">
        <button
          v-for="(c, i) in [product.defaultColor, '#263248', '#eae4d4', '#6745b8']"
          :key="c"
          :aria-pressed="color === c"
          :aria-label="['原色', '墨蓝', '珍珠白', '紫罗兰'][i]"
          :style="{ background: c }"
          @click="tint(c)"
        />
      </div>
      <button class="split" v-if="!failed" @click="split">
        <Layers3 />{{ expanded ? '合拢模型' : '结构拆解' }}
      </button>
      <button class="split" v-else @click="open">静态预览</button>
    </div>
    <div class="switch">
      <button title="上一个产品" @click="choose(-1)"><ChevronLeft /></button>
      <span>0{{ index + 1 }} / 0{{ cases.length }}</span>
      <button title="下一个产品" @click="choose(1)"><ChevronRight /></button>
    </div>
    <button v-if="!failed" class="play" :title="spin ? '暂停模型旋转' : '旋转模型'" @click="spin = !spin">
      <Pause v-if="spin" /><Play v-else />
    </button>
  </div>
</template>
<style scoped>
.showcase,
.viewport,
.showcase img {
  position: absolute;
  inset: 0;
}
.showcase {
  color: #19192c;
  background: #c4c1ed;
}
.viewport {
  left: 20%;
  right: -9%;
  mask-image: linear-gradient(90deg, transparent 0%, #000 20%);
}
.showcase img {
  object-fit: cover;
  width: 100%;
  height: 100%;
}
.intro {
  position: absolute;
  left: 5%;
  top: 9%;
  pointer-events: none;
}
.showcase button,
.switch,
.swatches {
  display: flex;
  align-items: center;
  gap: 7px;
}
.showcase button {
  pointer-events: auto;
  justify-content: center;
}
.showcase svg {
  width: 16px;
  height: 16px;
}
.open-model {
  font-size: 14px;
  font-weight: 620;
}
.open-model:hover {
  text-decoration: underline;
}
.series {
  display: block;
  font: 11px monospace;
  letter-spacing: 0.13em;
  margin-top: clamp(16px, 2vw, 36px);
  opacity: 0.7;
}
h3 {
  font-size: clamp(21px, 1.9vw, 32px);
  font-weight: 670;
  line-height: 1.32;
  margin-top: 3px;
}
.swatches {
  gap: 10px;
  margin: 13px 3px 19px;
}
.swatches button {
  border-radius: 50%;
  width: 17px;
  height: 17px;
  outline: 1px solid #ffffff50;
}
.swatches button[aria-pressed='true'],
.swatches button:hover {
  outline: 1.5px solid #32324a;
  outline-offset: 2px;
}
.split {
  font-size: 12px;
  background: #242139;
  color: white;
  border-radius: 20px;
  padding: 8px 13px;
}
.split:hover {
  background: #423e66;
}
.switch,
.play {
  position: absolute;
  bottom: 6%;
  right: 4%;
}
.switch {
  font: 11px monospace;
  gap: 11px;
}
.switch button,
.play {
  border-radius: 50%;
  background: #fff6;
  border: 1px solid #fff7;
  height: 29px;
  width: 29px;
  backdrop-filter: blur(9px);
}
.switch button:hover,
.play:hover {
  background: #fffc;
}
.play {
  top: 7%;
  bottom: auto;
}
.play svg {
  width: 13px;
}
@media (max-width: 1250px) {
  .viewport {
    left: 25%;
    right: -7%;
  }
  .series {
    margin-top: 23px;
  }
}
@media (max-width: 700px) {
  .open-model {
    font-size: 13px;
  }
  .series {
    margin-top: 21px;
    font-size: 10px;
  }
  .swatches {
    gap: 9px;
  }
  .swatches button {
    width: 15px;
    height: 15px;
  }
  .split {
    font-size: 11px;
    padding: 7px 11px;
  }
  .switch {
    font-size: 10px;
  }
  .viewport {
    left: 24%;
    right: -10%;
  }
}
</style>
