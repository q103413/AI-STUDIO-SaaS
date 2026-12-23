<script setup lang="ts">
import { ref, watch, shallowRef, computed } from 'vue';
import { Upload, Camera, Download } from 'lucide-vue-next';
import ModelViewer from '@/components/modelstudio/ModelViewer.vue';
import type { StudioScene } from '@/components/modelstudio/scene';
import { PRODUCT_TEMPLATES as models } from '@/data/modelStudioDefs';
import { download, png, picture, file } from './media';
import { poster, isolate, colors, formats } from './poster';
import { useUiStore } from '@/stores/ui';
import { briefs } from './catalog';
const ui = useUiStore(),
  brief = briefs[ui.briefIndex];
const product = ref(ui.briefIndex === 3 ? 5 : 0),
  name = ref<string>(brief?.[4] || '记录每一刻'),
  tag = ref<string>(brief?.[5] || 'AURA  /  35 MM');
const detail = ref(product.value === 5 ? '错层露台 · 空中庭院 · 自然采光' : '金属机身 · 光学取景 · 轻巧便携');
const palette = ref(product.value === 5 ? 3 : 0),
  format = ref(0),
  exposure = ref(1),
  size = ref(1),
  lamp = ref(0),
  finish = ref(0),
  tint = ref(models[product.value].defaultColor);
const canvas = ref<HTMLCanvasElement>(),
  upload = shallowRef<HTMLImageElement>(),
  layer = shallowRef<HTMLCanvasElement>(),
  tolerance = ref(0),
  failed = ref(false),
  busy = ref(false);
const cut = computed(() => (upload.value ? isolate(upload.value, tolerance.value) : layer.value));
let scene: StudioScene | undefined;
function shoot() {
  if (!scene) return;
  scene.lighting(lamp.value);
  scene.surface(tint.value, finish.value);
  layer.value = scene.productLayer();
}
function ready(instance: StudioScene) {
  scene = instance;
  instance.rotate(false);
  instance.template(models[product.value]);
  shoot();
}
async function choose(i: number, reset = true) {
  const m = models[i];
  if (reset) {
    name.value = m.name;
    tag.value = m.series;
    detail.value = [
      '光学取景 · 金属机身 · 轻巧便携',
      '流线设计 · 低趴车身 · 运动轮毂',
      '透气网面 · 弹力中底 · 防滑外底',
      '轻薄机身 · 三摄系统 · 磨砂质感',
      '柔软坐垫 · 亲肤面料 · 模块组合',
      '错层露台 · 空中庭院 · 自然采光',
    ][i];
  }
  upload.value = undefined;
  product.value = i;
  tint.value = m.defaultColor;
  if (failed.value) {
    try {
      const img = await picture('/models/' + m.id + '.webp');
      if (product.value === i) layer.value = isolate(img, 0);
    } catch (e) {
      ui.err('预览图加载失败', String(e));
    }
  } else {
    scene?.template(m);
    shoot();
  }
}
async function load(e: Event) {
  const f = file(e);
  if (!f) return;
  const src = URL.createObjectURL(f);
  try {
    upload.value = await picture(src);
    tolerance.value = 0;
    name.value = f.name.replace(/\.[^.]+$/, '').slice(0, 20);
    detail.value = '精心设计 · 用心选材 · 细节呈现';
    tag.value = 'COLLECTION  /  01';
  } catch (err) {
    ui.err('无法打开图片', String(err));
  } finally {
    URL.revokeObjectURL(src);
  }
}
function draw(target: HTMLCanvasElement, index: number) {
  if (cut.value)
    poster(
      target,
      cut.value,
      index,
      palette.value,
      name.value,
      tag.value,
      detail.value,
      size.value,
      exposure.value,
    );
}
watch(
  [cut, palette, format, name, tag, detail, size, exposure],
  () => {
    if (canvas.value) draw(canvas.value, format.value);
  },
  { flush: 'post' },
);
watch([lamp, tint, finish], shoot);
async function save(batch = false) {
  busy.value = true;
  try {
    if (!batch) {
      download(URL.createObjectURL(await png(canvas.value!)), 'product.png');
      return;
    }
    const files: Record<string, Uint8Array> = {};
    const { zipSync } = await import('three/examples/jsm/libs/fflate.module.js');
    const tmp = document.createElement('canvas');
    for (const [i, [w, h]] of formats.entries()) {
      draw(tmp, i);
      files['product-' + w + 'x' + h + '.png'] = new Uint8Array(await (await png(tmp)).arrayBuffer());
    }
    download(
      URL.createObjectURL(
        new Blob([new Uint8Array(zipSync(files, { level: 0 }))], { type: 'application/zip' }),
      ),
      'studio-product.zip',
    );
  } catch (e) {
    ui.err('出图失败', String(e));
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <div class="layout" :inert="busy">
    <aside class="panel">
      <h2>商品来源</h2>
      <label class="upload"><Upload />上传商品图<input type="file" accept="image/*" @change="load" /></label>
      <div class="goods">
        <button
          v-for="(p, i) in models"
          :key="p.id"
          :aria-pressed="!upload && product === i"
          @click="choose(i)"
        >
          <img :src="'/models/' + p.id + '.webp'" :alt="p.name" />
        </button>
      </div>
      <template v-if="upload">
        <label
          >纯色抠图 · 容差 {{ tolerance }}<input v-model.number="tolerance" type="range" min="0" max="100"
        /></label>
        <div class="segments">
          <button @click="tolerance = 24">移除底色</button><button @click="tolerance = 0">还原</button>
        </div>
        <small>从四角移除相近颜色，适用于纯色背景商品照。</small></template
      >
      <div v-show="!upload && !failed" class="studio-model">
        <ModelViewer
          transparent
          @ready="ready"
          @unavailable="
            failed = true;
            choose(product, false);
          "
        />
      </div>
      <template v-if="!upload && !failed">
        <button @click="shoot"><Camera />拍摄当前角度</button>
        <label
          >摄影灯光<select v-model.number="lamp">
            <option v-for="(v, i) in ['柔光箱', '落日金', '冰蓝', '双侧轮廓']" :value="i">{{ v }}</option>
          </select></label
        >
        <div class="row">
          <input type="color" v-model="tint" aria-label="商品颜色" /><select
            style="flex: 1"
            aria-label="商品材质"
            v-model.number="finish"
          >
            <option v-for="(v, i) in ['原材质', '哑光', '漆面', '金属']" :value="i">{{ v }}</option>
          </select>
        </div>
      </template>
      <small v-if="failed && !upload">当前设备使用静态商品预览。</small>
    </aside>
    <section class="panel preview">
      <div class="row spread">
        <h2>海报预览</h2>
        <small>{{ formats[format].join(' × ') }} px</small>
      </div>
      <div class="stage"><canvas ref="canvas" /></div>
      <div class="segments">
        <button
          v-for="(v, i) in ['竖版 4:5', '方图 1:1', '横版 16:9', '详情长图']"
          :aria-pressed="format === i"
          @click="format = i"
        >
          {{ v }}
        </button>
      </div>
    </section>
    <aside class="panel">
      <h2>视觉设计</h2>
      <div class="segments">
        <button
          v-for="([a, b], i) in colors"
          :aria-label="'背景 ' + (i + 1)"
          :aria-pressed="palette === i"
          :style="{ background: 'linear-gradient(135deg,' + a + ',' + b + ')' }"
          @click="palette = i"
        >
          {{ palette === i ? '✓' : '' }}
        </button>
      </div>
      <label>系列<input v-model="tag" maxlength="32" /></label>
      <label>主标题<input v-model="name" maxlength="20" /></label>
      <label>卖点 · 用顿号分隔<input v-model="detail" maxlength="46" /></label>
      <label
        >商品比例 {{ Math.round(size * 100) }}%<input
          type="range"
          v-model.number="size"
          min=".55"
          max="1.45"
          step=".01"
      /></label>
      <label
        >亮度 {{ Math.round(exposure * 100) }}%<input
          type="range"
          v-model.number="exposure"
          min=".4"
          max="1.7"
          step=".01"
      /></label>
      <button class="primary" :disabled="!cut" @click="save()"><Download />导出 PNG</button>
      <button :disabled="!cut" @click="save(true)">{{ busy ? '出图中…' : '批量出图 · 4 种尺寸 ZIP' }}</button>
    </aside>
  </div>
</template>
<style scoped>
.studio-model {
  position: relative;
  height: clamp(145px, 22vh, 238px);
  overflow: hidden;
  border-radius: 11px;
}
.goods {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.goods button {
  padding: 2px;
}
.goods img {
  border-radius: 8px;
  aspect-ratio: 1.36;
  width: 100%;
  object-fit: cover;
}
</style>
