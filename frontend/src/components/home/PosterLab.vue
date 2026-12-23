<script setup lang="ts">
import { ref, watch, nextTick } from 'vue';
import { Download, X, RefreshCw, ImagePlus } from 'lucide-vue-next';
const modal = ref<HTMLDialogElement>(),
  canvas = ref<HTMLCanvasElement>();
const src = (name: string) => (['sky','eclipse'].includes(name) ? '/heroes/'+name+'.webp' : '/heroes/' + name + '.jpg');
const covers = [
  ['eclipse','赤日远征','在日落之前，去往下一颗星球'],
  ['sky', '云海来信', '在云层的尽头，遇见另一片海'],
  ['comic', '竹影惊鸿', '林深风起，一剑破雨'],
  ['guochao', '云上造物', '东方幻想 · 机械新生'],
  ['music', '声波入梦', '夜色中的声音实验'],
  ['portrait', '窗边的光', '一段关于夏天的记忆'],
  ['pet', '日光小憩', '把温柔藏进日常'],
  ['ecom', '灵感商店', '甄选生活中的美好'],
];
const sizes = { '竖版 3:4': 1440, '方形 1:1': 1080, '横版 16:9': 608 };
const colors = ['#ffffff', '#ffdf98', '#abf5e7', '#e3caff', '#ffbabc'];
const index = ref(0),
  title = ref(''),
  subtitle = ref(''),
  tone = ref(colors[0]);
const height = ref(1440),
  focus = ref(55),
  shade = ref(55),
  layout = ref('左下'),
  error = ref('');
let source: HTMLImageElement | undefined;
const ready = ref(false);
async function choose(i: number) {
  index.value = i;
  const [name, t, s] = covers[i];
  title.value = t;
  subtitle.value = s;
  focus.value = name === 'sky' ? 55 : 70;
  const img = new Image();
  source = img;
  ready.value = false;
  error.value = '';
  img.src = src(name);
  try {
    await img.decode();
    if (img !== source) return;
    ready.value = true;
    paint();
  } catch {
    if (img === source) error.value = '图片加载失败，请切换底图重试';
  }
}
function paint() {
  const c = canvas.value,
    img = source;
  if (!c || !img || !ready.value) return;
  const w = 1080,
    h = height.value;
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const scale = Math.max(w / img.width, h / img.height);
  ctx.drawImage(
    img,
    ((w - img.width * scale) * focus.value) / 100,
    (h - img.height * scale) * 0.4,
    img.width * scale,
    img.height * scale,
  );
  const middle = layout.value === '居中',
    top = layout.value === '左上';
  const grad = ctx.createLinearGradient(0, top ? 0 : h, 0, top ? h : 0);
  grad.addColorStop(0, 'rgba(4,5,15,' + shade.value / 100 + ')');
  grad.addColorStop(0.5, 'rgba(4,5,15,' + shade.value / (middle ? 100 : 240) + ')');
  grad.addColorStop(1, 'rgba(4,5,15,.05)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  const x = middle ? w / 2 : 74,
    y = middle ? h * 0.54 : top ? 221 : h - 150;
  ctx.fillStyle = tone.value;
  ctx.textAlign = middle ? 'center' : 'left';
  ctx.font = '600 22px Arial';
  ctx.letterSpacing = '5px';
  ctx.fillText('STUDIO   /   VOL. 0' + (index.value + 1), x, y - 122);
  ctx.font = 'bold 104px "KaiTi","Microsoft YaHei",serif';
  ctx.fillText(title.value, x, y, 940);
  ctx.font = '32px "Microsoft YaHei",sans-serif';
  ctx.letterSpacing = '3px';
  ctx.fillText(subtitle.value, x, y + 75, 940);
}
watch([height, focus, shade, layout, title, subtitle, tone], paint);
function reset() {
  height.value = 1440;
  layout.value = '左下';
  tone.value = colors[0];
  shade.value = 55;
  choose(index.value);
}
function download() {
  const link = document.createElement('a');
  link.href = canvas.value!.toDataURL('image/png');
  link.download = 'AI-Studio-' + covers[index.value][0] + '.png';
  link.click();
}
defineExpose({
  show: async () => {
    await nextTick();
    modal.value?.showModal();
    if (!source) choose(0);
  },
});
</script>
<template>
  <dialog ref="modal" aria-label="海报工坊" @click.self="modal?.close()">
    <header>
      <strong>海报工坊</strong><span>本机编辑 · 免积分</span
      ><button aria-label="关闭海报" @click="modal?.close()"><X :size="19" /></button>
    </header>
    <div class="workspace">
      <div class="paper">
        <canvas ref="canvas" v-show="ready" aria-label="海报预览" />
        <p v-if="!ready">{{ error || '正在载入底图…' }}</p>
      </div>
      <section>
        <div class="flex items-center gap-2">
          <ImagePlus :size="16" />精选底图
          <button class="ml-auto text-brand-soft flex gap-1" @click="reset">
            <RefreshCw :size="14" />重置
          </button>
        </div>
        <div class="row">
          <button
            v-for="([name, label], i) in covers"
            :key="name"
            :aria-label="label"
            :aria-pressed="index === i"
            @click="choose(i)"
          >
            <img :src="src(name)" :alt="label" />
          </button>
        </div>
        <div class="row">
          <button v-for="(h, label) in sizes" :key="label" :aria-pressed="height === h" @click="height = h">
            {{ label }}
          </button>
        </div>
        <label>主标题<input v-model="title" maxlength="12" /></label>
        <label>副标题<input v-model="subtitle" maxlength="28" /></label>
        <div class="row">
          <button
            v-for="v in ['左上', '居中', '左下']"
            :key="v"
            :aria-pressed="layout === v"
            @click="layout = v"
          >
            {{ v }}
          </button>
        </div>
        <div class="colors">
          文字颜色<button
            v-for="v in colors"
            :key="v"
            :aria-label="'文字颜色 ' + v"
            :aria-pressed="tone === v"
            :style="{ background: v }"
            @click="tone = v"
          />
        </div>
        <label>画面位置<input v-model.number="focus" type="range" min="0" max="100" /></label>
        <label>暗部渐变<input v-model.number="shade" type="range" min="0" max="95" /></label>
        <button class="btn-primary w-full" :disabled="!ready" @click="download">
          <Download :size="16" />导出 PNG · 1080 × {{ height }}
        </button>
      </section>
    </div>
  </dialog>
</template>
<style scoped>
dialog {
  background: #171721;
  color: #f3f2fc;
  width: min(950px, 96vw);
  margin: auto;
  max-height: 94dvh;
  border-radius: 20px;
  border: 1px solid #ffffff22;
  font-size: 13px;
}
dialog::backdrop {
  background: #04040bc9;
  backdrop-filter: blur(10px);
}
header,
.row,
.colors,
label {
  display: flex;
  align-items: center;
  gap: 10px;
}
header {
  padding: 18px 24px;
  border-bottom: 1px solid #ffffff12;
}
header strong {
  font-size: 18px;
}
header span {
  color: #bbb6cb;
  font-size: 12px;
}
header button {
  margin-left: auto;
}
.workspace {
  display: grid;
  grid-template-columns: 1fr 390px;
}
.paper {
  background:
    radial-gradient(#24242e 1px, transparent 1px) 0 0 / 14px 14px,
    #101018;
  display: grid;
  place-items: center;
  padding: 24px;
}
canvas {
  max-height: 64dvh;
  max-width: 100%;
  box-shadow: 0 18px 40px #0007;
}
section {
  display: flex;
  flex-direction: column;
  padding: 24px;
  gap: 18px;
}
.row {
  gap: 6px;
}
.row button {
  font-size: 12px;
  background: #ffffff08;
  border: 1px solid #ffffff12;
  border-radius: 8px;
  min-height: 35px;
  flex: 1;
  overflow: hidden;
  color: #c6c3d1;
}
.row img {
  height: 54px;
  width: 100%;
  object-fit: cover;
  object-position: 72%;
}
.row button[aria-pressed='true'] {
  border-color: #b39bff;
  color: white;
  background: #473b70;
}
.colors button {
  border-radius: 50%;
  width: 22px;
  height: 22px;
}
.colors button[aria-pressed='true'] {
  outline: 2px solid white;
  outline-offset: 2px;
}
input {
  flex: 1;
  min-width: 0;
  accent-color: #a78aff;
}
input:not([type='range']) {
  background: #101018;
  border: 1px solid #ffffff21;
  padding: 10px 12px;
  border-radius: 8px;
}
@media (max-width: 740px) {
  .workspace {
    display: block;
  }
  .paper {
    padding: 12px;
    position: sticky;
    top: 0;
    z-index: 1;
  }
  canvas {
    max-height: 27dvh;
  }
  section {
    padding: 15px;
    gap: 10px;
  }
  header {
    padding: 12px 16px;
  }
  .paper {
    top: -1px;
  }
}
</style>
