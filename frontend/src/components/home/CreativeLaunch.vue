<script setup lang="ts">
import { computed, ref, watch, onMounted, onBeforeUnmount, nextTick } from 'vue';
import {
  ArrowUpRight,
  ArrowRight,
  Download,
  Pause,
  Play,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ImagePlus,
  Image,
  Clapperboard,
  PenLine,
  Dices,
  Sparkles,
  History,
  X,
  LoaderCircle,
  Layers3,
  Palette,
  Scan,
  Wand2,
} from 'lucide-vue-next';
import { api } from '@/api';
import { useUiStore } from '@/stores/ui';
import { useAuthStore } from '@/stores/auth';
import { useWorkbenchStore } from '@/stores/workbench';
import { EXAMPLES, type ExampleItem } from '@/data/scenarios';
import type { AIModel, Job, TaskType } from '@/types';
import { films, filmSrc } from './films';
const props = defineProps<{ models: AIModel[]; pending: boolean }>();
const emit = defineEmits<{ choose: [id: string]; board: [src: string]; created: [job: Job]; retry: [] }>();
const auth = useAuthStore(),
  ui = useUiStore(),
  store = useWorkbenchStore();
const tabs = [
  { kind: 'image', name: '图片', icon: Image },
  { kind: 'video', name: '视频', icon: Clapperboard },
  { kind: 'doc', name: '文案', icon: PenLine },
] as const;
const kind = ref<TaskType>('image'),
  modelId = ref(''),
  ratio = ref('16:9'),
  style = ref('原色');
const historyDialog = ref<HTMLDialogElement>(),
  resultDialog = ref<HTMLDialogElement>(),
  promptField = ref<HTMLTextAreaElement>();
const result = ref<Job>(),
  text = ref(''),
  busy = ref(false);
const upload = ref<HTMLInputElement>(),
  file = ref<File>(),
  preview = ref(''),
  dragging = ref(false);
const source = ref('');
const draft = ref(''),
  index = ref(0),
  film = computed(() => films[index.value]);
const options = computed(() => props.models.filter((m) => m.task_type === kind.value));
const model = computed(
  () =>
    options.value.find((m) => m.id === modelId.value) ||
    options.value.find((m) => m.provider_ready) ||
    options.value[0],
);
const ratios = computed(() => {
  const p = model.value?.capabilities.params.find((p) => p.key === 'ratio');
  return p?.options?.length
    ? p.options.map((x) => String(x.value))
    : p || auth.visiting
      ? ['16:9', '1:1', '3:4', '4:3', '9:16', '21:9']
      : [];
});
const canUpload = computed(() => !!model.value?.capabilities.max_ref_images);
const hint = computed(() =>
  auth.visiting
    ? {
        image: '参考图或内置素材 · 本地构图与滤镜',
        video: '提示词决定粒子配色 · 本地动效',
        doc: '按句子拆分 · 本地提纲',
      }[kind.value]
    : '在工作台确认参数后提交',
);
const sample = computed(() =>
  kind.value === 'image'
    ? EXAMPLES.find((e) => e.id === film.value[4])?.template.prompt
    : kind.value === 'video'
      ? '橙红色的星尘沿轨道旋转，镜头缓慢拉远。'
      : '为复古相机策划一次新品发布。提炼三个卖点。写一段开场文案。',
);
const inputHint = {
  image: '描述一幅画面，或上传一张参考图…',
  video: '描述镜头、色彩和运动方式…',
  doc: '输入文案主题、目标读者和要点…',
};
const presets = ['原色', '电影', '胶片', '赛博朋克'];
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const paused = ref(reduced.matches),
  hover = ref(false),
  hero = ref<HTMLElement>(),
  visible = ref(true);
let timer = 0,
  observer: IntersectionObserver | undefined,
  alive = true;
const historyKey = 'studio-input-' + auth.user?.id;
type Prompt = { kind: TaskType; prompt: string };
const recent = ref<Prompt[]>([]);
try {
  const cached = JSON.parse(sessionStorage.getItem(historyKey) || '[]');
  if (Array.isArray(cached))
    recent.value = cached
      .filter((x) => x && typeof x.prompt === 'string' && tabs.some((t) => t.kind === x.kind))
      .slice(0, 10);
} catch {
  /* Session storage is optional. */
}
function remember(value: Prompt | null) {
  recent.value = value
    ? [value, ...recent.value.filter((x) => x.prompt !== value.prompt || x.kind !== value.kind)].slice(0, 10)
    : [];
  try {
    sessionStorage.setItem(historyKey, JSON.stringify(recent.value));
  } catch {
    ui.info('提示词仅在当前页面保留');
  }
}
function slide(delta: number) {
  index.value = (index.value + delta + films.length) % films.length;
}
onMounted(() => {
  observer = new IntersectionObserver(([e]) => (visible.value = e.isIntersecting));
  if (hero.value) observer.observe(hero.value);
  timer = window.setInterval(() => {
    if (
      !document.hidden &&
      visible.value &&
      !paused.value &&
      !hover.value &&
      !busy.value &&
      !document.querySelector('dialog[open]') &&
      !promptField.value?.matches(':focus')
    )
      slide(1);
  }, 9000);
});
onBeforeUnmount(() => {
  window.clearInterval(timer);
  observer?.disconnect();
  alive = false;
  clearFile();
});
function clearFile() {
  if (preview.value) URL.revokeObjectURL(preview.value);
  preview.value = '';
  file.value = undefined;
}
function selectFile(f?: File) {
  dragging.value = false;
  if (!f || busy.value) return;
  if (!canUpload.value) {
    ui.info('当前模型不支持参考图');
    return;
  }
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type) || f.size > 20 * 1024 * 1024) {
    ui.info('请选择 20 MB 以内的 PNG、JPEG 或 WebP');
    return;
  }
  clearFile();
  source.value = '';
  file.value = f;
  preview.value = URL.createObjectURL(f);
}
watch(model, () => {
  if (!canUpload.value) clearFile();
  if (!ratios.value.includes(ratio.value)) ratio.value = ratios.value[0] || '16:9';
});
function setTask(t: TaskType, id = '') {
  if (busy.value) return;
  if (kind.value !== t) source.value = '';
  kind.value = t;
  modelId.value = id;
}
function focus() {
  hero.value?.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth', block: 'center' });
  nextTick(() => promptField.value?.focus({ preventScroll: true }));
}
function useModel(m: AIModel) {
  setTask(m.task_type, m.id);
  focus();
}
function useTemplate(e: ExampleItem, prompt: string) {
  if (busy.value) return;
  setTask(e.kind);
  clearFile();
  source.value = auth.visiting && e.kind === 'image' ? e.thumb || '' : '';
  index.value = Math.max(
    0,
    films.findIndex((f) => f[4] === e.id),
  );
  draft.value = prompt;
  if (e.template.ratio && ratios.value.includes(e.template.ratio)) ratio.value = e.template.ratio;
  focus();
}
function useLook(look: string, id: string) {
  const item = EXAMPLES.find((e) => e.id === id);
  if (item) useTemplate(item, item.template.prompt);
  if (auth.visiting) source.value = filmSrc(film.value[0]);
  style.value = look;
}
function restore(job: Job) {
  clearFile();
  source.value = '';
  setTask(job.task_type, job.model_id);
  draft.value = job.prompt;
  try {
    const chosen = JSON.parse(job.params_json)?.ratio;
    if (ratios.value.includes(chosen)) ratio.value = chosen;
  } catch {
    /* Some legacy jobs have no parameter object. */
  }
  focus();
}
defineExpose({ useModel, useTemplate, useLook, restore });
function random() {
  const list = EXAMPLES.filter((e) => e.kind === kind.value && e.template.prompt !== draft.value);
  const e = list[Math.floor(Math.random() * list.length)];
  if (e) useTemplate(e, e.template.prompt);
}
function enrich() {
  const phrase = {
    image: '自然侧光，主体清晰，前景与远景分层，保留细腻的材质纹理。',
    video: '镜头从细节缓慢拉远，暖色光点由中心向四周扩散，首尾自然衔接。',
    doc: '明确目标读者。用一句话概括核心信息。列出三个要点和下一步行动。',
  }[kind.value];
  const base = draft.value.trim() || sample.value || '';
  if (!base.endsWith(phrase)) draft.value = (base + ' ' + phrase).slice(0, 1000);
  promptField.value?.focus();
}
function work(prompt: string) {
  const m = model.value;
  if (!m) return;
  store.pendingEntry = {
    taskFilter: kind.value,
    exactModelId: m.id,
    referenceFile: file.value,
    rework: {
      title: '首页创作',
      kind: kind.value,
      prompt,
      style: kind.value === 'image' && style.value !== '原色' ? style.value : '',
      modelIds: [m.id],
      params: kind.value !== 'doc' && ratios.value.length ? { ratio: ratio.value } : {},
    },
  };
  ui.goWorkbench();
}
async function run() {
  if (busy.value) return;
  if (!model.value) {
    if (!props.models.length) emit('retry');
    else ui.info('当前没有该类型的模型，请选择其他创作类型');
    return;
  }
  const prompt =
    draft.value.trim() || (file.value ? '以参考图为主体，保留原始构图和材质细节。' : sample.value || '');
  if (!prompt) return;
  if (auth.visiting && kind.value === 'image' && !draft.value.trim() && !file.value)
    source.value = filmSrc(film.value[0]);
  draft.value = prompt;
  remember({ kind: kind.value, prompt });
  if (!auth.visiting) {
    work(prompt);
    return;
  }
  const payload = {
    model_id: model.value.id,
    prompt,
    params: { ratio: ratio.value, duration: 3 },
    style: kind.value === 'image' ? style.value : '',
    ratio: ratio.value,
  };
  busy.value = true;
  try {
    const asset = file.value ? await api.uploadAsset(file.value) : undefined;
    if (!alive || !auth.visiting) return;
    const { job } = await api.submitJob({
      ...payload,
      ref_images: asset ? [asset.url] : source.value ? [source.value] : [],
    });
    if (!alive) return;
    result.value = job;
    emit('created', job);
    text.value = job.task_type === 'doc' && job.result_url ? await (await fetch(job.result_url)).text() : '';
    if (!alive) return;
    await nextTick();
    resultDialog.value?.showModal();
  } catch (e) {
    if (alive) ui.err('体验未完成', (e as Error).message);
  } finally {
    busy.value = false;
  }
}
function drift(e: PointerEvent) {
  if (reduced.matches || paused.value || e.pointerType !== 'mouse' || !hero.value) return;
  const r = hero.value.getBoundingClientRect();
  hero.value.style.setProperty('--dx', ((e.clientX - r.x) / r.width - 0.5) * 15 + 'px');
  hero.value.style.setProperty('--dy', ((e.clientY - r.y) / r.height - 0.5) * 10 + 'px');
}
</script>
<template>
  <section
    ref="hero"
    class="reel"
    :class="{ paused }"
    @pointermove="drift"
    @mouseenter="hover = true"
    @mouseleave="hover = false"
  >
    <div class="backdrop">
      <Transition name="film"
        ><img class="art" :src="filmSrc(film[0])" :key="film[0]" :alt="film[1]" fetchpriority="high"
      /></Transition>
      <div class="dust">
        <i
          v-for="n in 22"
          :key="n"
          :style="{
            left: ((n * 31) % 98) + '%',
            top: ((n * 47) % 100) + '%',
            animationDelay: -n * 0.91 + 's',
          }"
        />
      </div>
    </div>
    <div class="introduction">
      <h1>今天，想创造什么<span>？</span></h1>
      <div
        class="dock"
        :class="{ dragging }"
        @dragover.prevent="dragging = true"
        @dragleave="dragging = false"
        @drop.prevent="selectFile($event.dataTransfer?.files[0])"
      >
        <div class="modes">
          <button
            v-for="t in tabs"
            :key="t.kind"
            :aria-pressed="kind === t.kind"
            :disabled="busy"
            @click="setTask(t.kind)"
          >
            <component :is="t.icon" />{{ t.name }}
          </button>
          <div class="space" />
          <button title="随机灵感" aria-label="随机灵感" @click="random" :disabled="busy"><Dices /></button>
          <button
            title="提示词历史"
            aria-label="提示词历史"
            @click="historyDialog?.showModal()"
            :disabled="busy"
          >
            <History />
          </button>
        </div>
        <div class="input-area">
          <input
            type="file"
            ref="upload"
            hidden
            accept="image/jpeg,image/png,image/webp"
            @change="
              selectFile(($event.target as HTMLInputElement).files?.[0]);
              ($event.target as HTMLInputElement).value = '';
            "
          />
          <button
            v-if="canUpload"
            class="upload"
            :disabled="busy"
            :title="preview ? '移除参考图' : '上传参考图'"
            @click="preview ? clearFile() : upload?.click()"
          >
            <template v-if="preview"><img :src="preview" alt="参考图" /><X /></template><ImagePlus v-else />
          </button>
          <textarea
            ref="promptField"
            v-model="draft"
            @input="source = ''"
            :disabled="busy"
            maxlength="1000"
            :placeholder="inputHint[kind]"
            aria-label="首页创作提示词"
            @keydown.ctrl.enter.prevent="run()"
            @keydown.meta.enter.prevent="run()"
          />
        </div>
        <div class="options">
          <label v-if="model" class="model-choice"
            ><Layers3 /><span>{{ model.display_name.replace(/^体验 · /, '') }}</span
            ><ChevronDown />
            <select
              aria-label="选择创作模型"
              :disabled="busy"
              :value="model.id"
              @change="modelId = ($event.target as HTMLSelectElement).value"
            >
              <option v-for="m in options" :key="m.id" :value="m.id">{{ m.display_name }}</option>
            </select>
          </label>
          <label v-if="kind !== 'doc' && ratios.length"
            ><Scan /><span>{{ ratio }}</span
            ><ChevronDown />
            <select :disabled="busy" aria-label="选择比例" v-model="ratio">
              <option v-for="r in ratios" :key="r">{{ r }}</option>
            </select>
          </label>
          <label v-if="kind === 'image'"
            ><Palette /><span>{{ style }}</span
            ><ChevronDown /><select aria-label="选择风格" :disabled="busy" v-model="style">
              <option v-for="s in presets" :key="s">{{ s }}</option>
            </select></label
          >
          <div class="space" />
          <button class="generate" :disabled="busy || pending" @click="run">
            <LoaderCircle v-if="busy || pending" class="animate-spin" /><Sparkles v-else />{{
              busy
                ? '制作中'
                : pending
                  ? '加载中'
                  : !model
                    ? models.length
                      ? '未配置'
                      : '重试'
                    : auth.visiting
                      ? draft.trim() || file
                        ? '开始体验'
                        : '试用示例'
                      : '到工作台'
            }}
          </button>
        </div>
        <div v-if="dragging" class="drop">松开添加参考图</div>
      </div>
      <div class="under">
        <button @click="enrich" :disabled="busy" title="按当前类型补充提示词细节"><Wand2 />补充细节</button
        ><span>{{ model ? hint : pending ? '读取模型中' : '暂未获取可用模型' }}</span>
      </div>
    </div>
    <div class="credits">
      <div class="info">
        <small>{{ film[2] }}　 /　0{{ index + 1 }}　</small>
        <button class="work-title" title="使用同款模板" @click="emit('choose', film[4])">
          {{ film[1] }} <ArrowUpRight />
        </button>
      </div>
      <div class="steps">
        <button
          class="board-now"
          title="将这张主视觉带入拼贴"
          aria-label="制作灵感拼贴"
          @click="emit('board', filmSrc(film[0]))"
        >
          <Layers3 />
        </button>
        <button class="mobile-title" title="使用同款模板" @click="emit('choose', film[4])">
          {{ film[1] }}<ArrowUpRight />
        </button>
        <button aria-label="上一幅" @click="slide(-1)"><ChevronLeft /></button>
        <button :aria-label="paused ? '播放轮播' : '暂停轮播'" @click="paused = !paused">
          <Play v-if="paused" /><Pause v-else />
        </button>
        <button aria-label="下一幅" @click="slide(1)"><ChevronRight /></button>
      </div>
    </div>
    <dialog ref="historyDialog" class="pop" aria-label="提示词历史" @click.self="historyDialog?.close()">
      <header>
        本次浏览的提示词<button v-if="recent.length" class="clean" @click="remember(null)">清空</button
        ><button class="close" aria-label="关闭历史" @click="historyDialog?.close()"><X /></button>
      </header>
      <p v-if="!recent.length">提交一次创作后，可在这里重新使用提示词。</p>
      <button
        class="memory"
        v-for="(h, i) in recent"
        :key="i"
        @click="
          source = '';
          draft = h.prompt;
          setTask(h.kind);
          historyDialog?.close();
          focus();
        "
      >
        <span>{{ tabs.find((t) => t.kind === h.kind)?.name }}</span
        >{{ h.prompt }}
      </button>
    </dialog>
    <dialog
      ref="resultDialog"
      class="pop"
      aria-label="体验结果"
      @close="result = undefined"
      @click.self="resultDialog?.close()"
    >
      <template v-if="result">
        <header>
          {{ result.model_name
          }}<button aria-label="关闭结果" class="close" @click="resultDialog?.close()"><X /></button>
        </header>
        <img v-if="result.task_type === 'image'" class="output" :src="result.result_url" alt="构图结果" />
        <video
          v-else-if="result.task_type === 'video'"
          class="output"
          :src="result.result_url"
          muted
          playsinline
          loop
          autoplay
          controls
        />
        <pre v-else>{{ text }}</pre>
        <p>本机演示 · 刷新前请下载作品</p>
        <footer>
          <button v-if="result.task_type === 'image'" @click="emit('board', result.result_url!)">
            去拼贴<ArrowUpRight /></button
          ><button @click="work(result.prompt)">带入工作台<ArrowRight /></button>
          <a
            :href="result.result_url"
            :download="'AI-Studio.' + { image: 'jpg', video: 'webm', doc: 'md' }[result.task_type]"
            ><Download />下载</a
          >
        </footer>
      </template>
    </dialog>
  </section>
</template>
<style scoped>
.reel {
  min-height: clamp(390px, 30vw, 470px);
  isolation: isolate;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: white;
  padding: 36px 3.6%;
  border-radius: 25px;
  overflow: hidden;
  background: #311d26;
  scroll-margin: 80px;
}

.backdrop,
.art,
.backdrop:after,
.dust {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.backdrop {
  z-index: -1;
  overflow: hidden;
  background: linear-gradient(120deg, #151321, #512527, #b14b21);
}
.art {
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 69% 28%;
  transform: scale(1.04) translate(var(--dx, 0), var(--dy, 0));
  transition:
    opacity 1s,
    transform 0.7s ease-out;
}
.film-enter-from,
.film-leave-to {
  opacity: 0;
}
.backdrop:after {
  content: '';
  background:
    linear-gradient(90deg, #080813ed, #100d1c94 35%, transparent 72%),
    linear-gradient(0deg, #07071091, transparent 41%);
}
.dust i {
  position: absolute;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: #ffe2ca;
  box-shadow: 0 0 9px #ffd9a3;
  animation: mote 9s ease-in-out infinite;
}
.paused i {
  animation-play-state: paused;
}
@keyframes mote {
  0%,
  100% {
    opacity: 0;
    transform: translate(0, 30px);
  }
  40% {
    opacity: 0.85;
  }
  100% {
    transform: translate(56px, -74px);
  }
}
.reel button,
.reel a,
label,
.modes,
.options,
.input-area,
.under,
.steps,
header,
footer {
  display: flex;
  align-items: center;
  gap: 7px;
}
.reel button,
.reel a,
label {
  justify-content: center;
  font-size: 13px;
  transition:
    background 0.18s,
    color 0.18s;
}
.reel svg {
  height: 16px;
  width: 16px;
  flex: none;
}
.reel button:disabled {
  opacity: 0.6;
}
.reel button:focus-visible,
.reel a:focus-visible,
label:focus-within {
  outline: 2px solid #c9b4ff;
  outline-offset: 2px;
}
.introduction {
  width: min(55%, 720px);
  position: relative;
}
h1 {
  font-size: clamp(32px, 3.15vw, 56px);
  line-height: 1.26;
  letter-spacing: -0.045em;
  font-weight: 650;
  text-shadow: 0 3px 27px #0005;
  margin-bottom: 22px;
}
h1 span {
  color: #f8d9cb;
}
.dock {
  background: linear-gradient(120deg, #211e2acc, #17151fc9);
  border-radius: 21px;
  backdrop-filter: blur(25px);
  border: 1px solid #ffffff3d;
  box-shadow:
    0 10px 46px #0003,
    inset 0 1px #ffffff0a;
  position: relative;
  padding: 14px 16px 15px;
  transition: border-color 0.3s;
}
.dock:focus-within {
  border-color: #cdbaffb8;
}
.space {
  flex: 1;
}
.modes {
  gap: 4px;
}
.modes button {
  padding: 0 12px;
  height: 32px;
  border-radius: 9px;
  color: #cfccd7;
}
.modes button[aria-pressed='true'] {
  color: white;
  background: #ffffff21;
}
.modes button[aria-pressed='true'] svg {
  color: #cbb9ff;
}
.modes button[title] {
  padding: 0;
  width: 32px;
}
.modes button:hover,
.under button:hover,
.steps button:hover,
footer button:hover,
.memory:hover {
  background: #ffffff19;
}
.input-area {
  margin: 15px 3px 16px;
  gap: 12px;
  align-items: flex-start;
}
textarea {
  flex: 1;
  min-width: 0;
  line-height: 1.6;
  height: 50px;
  background: none;
  outline: none;
  color: #f5f4ff;
  font-size: 15px;
  resize: none;
}
textarea::placeholder {
  color: #bab6c1;
}
.upload {
  height: 48px;
  width: 48px;
  flex: none;
  border: 1px dashed #ffffff4d;
  position: relative;
  border-radius: 11px;
  color: #e5e1f8;
  background: #ffffff06;
}
.upload:hover {
  background: #ffffff15;
}
.upload svg {
  height: 20px;
  width: 20px;
}
.upload img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 10px;
}
.upload img + svg {
  position: absolute;
  top: -5px;
  right: -5px;
  padding: 2px;
  border-radius: 50%;
  background: #262435;
}
.options {
  gap: 6px;
}
label {
  padding: 0 10px;
  background: #ffffff0c;
  border: 1px solid #ffffff15;
  border-radius: 10px;
  height: 34px;
  position: relative;
  color: #e1deeb;
}
label:hover {
  background: #ffffff17;
}
label span {
  max-width: 124px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
label svg:last-of-type {
  width: 12px;
  opacity: 0.64;
}
select {
  position: absolute;
  cursor: pointer;
  inset: 0;
  width: 100%;
  opacity: 0;
  background: #201e27;
}
.options .generate {
  background: linear-gradient(115deg, #a280ff, #7756eb);
  height: 39px;
  border-radius: 12px;
  padding: 0 18px;
  font-weight: 650;
  color: white;
  box-shadow:
    inset 0 1px #ffffff45,
    0 4px 18px #673dc742;
  font-size: 14px;
}
.generate:hover {
  filter: brightness(1.12);
}
.under {
  gap: 14px;
  margin-top: 13px;
}
.under button {
  font-size: 12px;
  height: 28px;
  background: #ffffff12;
  border: 1px solid #ffffff1c;
  padding: 0 10px;
  border-radius: 18px;
}
.under svg {
  width: 13px;
}
.under span {
  font-size: 12px;
  color: #d1cfd8;
}
.credits {
  align-self: flex-end;
  text-align: right;
}
.info small {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.14em;
  color: #ffffffdf;
}
.credits .work-title {
  margin-left: auto;
  font-size: 23px;
  letter-spacing: 0.04em;
  font-weight: 600;
  margin-top: 3px;
  text-shadow: 0 2px 8px #0004;
}
.work-title svg {
  width: 19px;
  height: 19px;
}
.steps {
  justify-content: end;
  margin-top: 16px;
  gap: 8px;
}
.steps button {
  height: 33px;
  width: 33px;
  border-radius: 50%;
  backdrop-filter: blur(18px);
  background: #110f1959;
  border: 1px solid #ffffff4a;
}
.steps .mobile-title {
  display: none;
}
.steps button:nth-child(4) svg {
  width: 13px;
  fill: currentColor;
}
.drop {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  display: grid;
  place-items: center;
  background: #1a1138ed;
  pointer-events: none;
}
dialog {
  margin: auto;
  background: #161521;
  color: #f7f7fc;
  border: 1px solid #ffffff1a;
  width: min(650px, 94vw);
  max-height: 92dvh;
  padding: 21px;
  border-radius: 20px;
}
dialog::backdrop {
  background: #080811c9;
  backdrop-filter: blur(9px);
}
header {
  font-size: 17px;
  font-weight: 600;
  margin-bottom: 18px;
}
header .close {
  padding: 8px;
  background: #ffffff10;
  border-radius: 9px;
  margin-left: auto;
}
header .clean {
  color: #c0a5ff;
  padding: 0 8px;
}
.pop p {
  font-size: 13px;
  color: #b7b5c9;
  margin: 12px 0 18px;
}
.memory {
  padding: 14px 6px;
  text-align: left;
  border-bottom: 1px solid #ffffff16;
  width: 100%;
  overflow-wrap: anywhere;
}
.pop .memory {
  justify-content: start;
  gap: 12px;
}
.memory span {
  color: #c0a5ff;
  flex: none;
}
.output,
pre {
  border-radius: 13px;
  background: #0b0b12;
  width: 100%;
  max-height: 57dvh;
  object-fit: contain;
}
pre {
  padding: 14px;
  overflow: auto;
  white-space: pre-wrap;
  font-size: 14px;
  line-height: 1.85;
}
footer button,
footer a {
  padding: 10px 13px;
  border-radius: 10px;
  background: #ffffff10;
}
footer a {
  margin-left: auto;
  background: #825ff3;
}
@media (max-width: 1120px) {
  .introduction {
    width: 63%;
  }
  .model-choice span {
    max-width: 95px;
  }
  .options label {
    padding: 0 8px;
    font-size: 12px;
  }
  .generate {
    padding: 0 12px !important;
  }
}
@media (max-width: 900px) {
  .introduction {
    width: 72%;
  }
  .options label > svg:first-child {
    display: none;
  }
  .model-choice span {
    max-width: 85px;
  }
}
@media (max-width: 700px) {
  .reel {
    display: flex;
    flex-direction: column-reverse;
    padding: 14px 12px;
    min-height: 0;
    border-radius: 19px;
    align-items: stretch;
    gap: 0;
  }
  .backdrop:after {
    background: linear-gradient(0deg, #0b0b13fa 10%, #0b0b13c7 40%, transparent 82%);
  }
  .art {
    height: 75%;
    object-position: 69% 28%;
  }
  .credits {
    display: flex;
    justify-content: space-between;
    align-self: stretch;
    align-items: center;
    min-height: clamp(107px, 31vw, 156px);
    padding: 0 5px;
    gap: 5px;
  }
  .info {
    display: none;
  }
  .steps .board-now {
    display: none;
  }
  .steps .mobile-title {
    display: flex;
    width: auto;
    border-radius: 16px;
    font-size: 11px;
    padding: 0 8px;
  }
  .steps .mobile-title svg {
    width: 12px;
  }
  .steps {
    position: absolute;
    top: 12px;
    right: 12px;
    margin: 0;
    gap: 5px;
  }
  .steps button {
    height: 29px;
    width: 29px;
  }

  .introduction {
    width: 100%;
  }
  h1 {
    font-size: 26px;
    margin: 0 0 13px 5px;
  }
  .dock {
    padding: 10px;
    border-radius: 15px;
  }
  .modes {
    gap: 1px;
  }
  .modes button {
    padding: 0 7px;
    font-size: 12px;
    gap: 5px;
  }
  .modes button[title] {
    width: 29px;
  }
  textarea {
    font-size: 14px;
    height: 52px;
  }
  .input-area {
    margin: 13px 0 10px;
    gap: 9px;
  }
  .upload {
    width: 42px;
    height: 42px;
  }
  .under {
    margin: 10px 0 0 2px;
    gap: 9px;
  }
  .under span {
    font-size: 10px;
  }
  .under button {
    font-size: 11px;
    padding: 0 7px;
  }
  .options {
    gap: 4px;
  }
  .options .generate {
    height: 34px;
    font-size: 12px;
    gap: 4px;
    padding: 0 10px !important;
  }
  .options label {
    padding: 0 6px;
    gap: 3px;
    height: 31px;
    font-size: 11px;
  }
  .options label span {
    max-width: 65px;
  }
  footer button,
  footer a {
    padding: 9px;
  }
}
@media (max-width: 405px) {
  .options .generate svg,
  .options label svg:last-of-type {
    display: none;
  }
  .options label span {
    max-width: 51px;
  }
  .modes button {
    padding: 0 5px;
  }
  .options .generate {
    padding: 0 7px !important;
  }
  .options label {
    padding: 0 5px;
  }
  .under span {
    font-size: 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dust {
    display: none;
  }
  .art {
    transition: none;
  }
}
</style>
