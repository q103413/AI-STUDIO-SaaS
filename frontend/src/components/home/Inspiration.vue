<script setup lang="ts">
import { visiting, particleFrames } from '@/api/experience';
import { copyText } from '@/copyText';
import { computed, ref, nextTick, onBeforeUnmount } from 'vue';
import {
  Heart,
  Link2,
  Download,
  Play,
  Search,
  ArrowUpRight,
  X,
  Copy,
  ChevronLeft,
  ChevronRight,
  Shuffle,
  Check,
} from 'lucide-vue-next';
import { EXAMPLES, KIND_LABEL, type ExampleItem } from '@/data/scenarios';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
const emit = defineEmits<{
  use: [item: ExampleItem, prompt: string];
  compose: [item: ExampleItem, prompt: string];
}>();
const ui = useUiStore();
const auth = useAuthStore();
const query = ref(''),
  filter = ref('全部'),
  selected = ref<ExampleItem>(),
  draft = ref('');
const dialog = ref<HTMLDialogElement>(),
  copied = ref(false);
const key = (visiting.value ? 'guest-' : '') + 'ai-studio-fav-examples';
const saved = ref<string[]>([]);
try {
  const a = JSON.parse(localStorage.getItem(key) || '[]');
  if (Array.isArray(a)) saved.value = a;
} catch {}
function favorite(id: string) {
  saved.value = saved.value.includes(id) ? saved.value.filter((v) => v !== id) : [...saved.value, id];
  try {
    localStorage.setItem(key, JSON.stringify(saved.value));
  } catch {
    ui.info('收藏仅本次有效');
  }
}
const top = [
  'portrait-1',
  'guochao-1',
  'music-2',
  'pet-2',
  'comic-5',
  'ecom-3',
  'music-1',
  'comic-2',
  'ecom-2',
  'portrait-3',
  'guochao-2',
];
const items = [
  ...top.flatMap((id) => EXAMPLES.filter((e) => e.id === id)),
  ...EXAMPLES.filter((e) => !top.includes(e.id)),
];
const topic = ref('所有主题');
const topics = ['所有主题', ...new Set(items.map((i) => i.scenarioName))];
const recentKey = 'studio-views-' + (auth.user?.id || 'public');
const seen = ref<string[]>([]);
const activePreview = ref('');
let animation = 0;
try {
  const a = JSON.parse(localStorage.getItem(recentKey) || '[]');
  if (Array.isArray(a)) seen.value = a.filter((x) => items.some((i) => i.id === x)).slice(0, 80);
} catch {
  /* Private browsing can disable storage. */
}
function record(id: string) {
  seen.value = [id, ...seen.value].slice(0, 80);
  try {
    localStorage.setItem(recentKey, JSON.stringify(seen.value));
  } catch {
    /* Keep the current session. */
  }
}
const ranked = computed(() => {
  const counts = new Map<string, number>();
  for (const id of seen.value) counts.set(id, 1 + (counts.get(id) || 0));
  return [...new Set(seen.value)]
    .sort((a, b) => counts.get(b)! - counts.get(a)!)
    .map((id) => items.find((i) => i.id === id)!);
});
const similar = computed(() =>
  items
    .filter(
      (x) =>
        x.id !== selected.value?.id &&
        (x.scenarioId === selected.value?.scenarioId || x.kind === selected.value?.kind),
    )
    .sort(
      (a, b) =>
        Number(b.scenarioId === selected.value?.scenarioId) -
        Number(a.scenarioId === selected.value?.scenarioId),
    )
    .slice(0, 3),
);
function stop() {
  activePreview.value = '';
  cancelAnimationFrame(animation);
}
onBeforeUnmount(stop);
function hover(e: ExampleItem, event: MouseEvent) {
  stop();
  if (!auth.visiting || e.kind !== 'video' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = (event.currentTarget as HTMLElement).querySelector('canvas');
  if (!canvas) return;
  activePreview.value = e.id;
  const frame = particleFrames(canvas.getContext('2d')!, e.template.prompt);
  const start = performance.now();
  let last = 0;
  function play(now: number) {
    if (!canvas?.isConnected || activePreview.value !== e.id) return;
    if (now - last > 48) {
      last = now;
      frame(((now - start) % 4000) / 4000);
    }
    animation = requestAnimationFrame(play);
  }
  play(start);
}
const results = computed(() =>
  (filter.value === '本机热门' ? ranked.value : items).filter(
    (e) =>
      (topic.value === '所有主题' || topic.value === e.scenarioName) &&
      (filter.value === '本机热门' ||
        filter.value === '全部' ||
        filter.value === KIND_LABEL[e.kind] ||
        (filter.value === '已收藏' && saved.value.includes(e.id))) &&
      [...e.tags, e.template.title, e.template.prompt]
        .join(' ')
        .toLowerCase()
        .includes(query.value.trim().toLowerCase()),
  ),
);
const picture = (e: ExampleItem) => e.thumb || '/heroes/' + e.scenarioId + '.jpg';
async function open(e: ExampleItem) {
  stop();
  record(e.id);
  selected.value = e;
  shareUrl.value = '';
  draft.value = e.template.prompt;
  copied.value = false;
  await nextTick();
  if (dialog.value && !dialog.value.open) dialog.value.showModal();
}
function move(delta: number) {
  const list = results.value.includes(selected.value!) ? results.value : items;
  open(list[(list.indexOf(selected.value!) + delta + list.length) % list.length]);
}
const shareUrl = ref('');
async function share() {
  if (!selected.value) return;
  const url = location.origin + location.pathname + '#idea?' + selected.value.id;
  try {
    await copyText(url);
    ui.ok('已复制原模板链接');
  } catch {
    shareUrl.value = url;
  }
}
function fill() {
  if (!selected.value || !draft.value.trim()) return;
  dialog.value?.close();
  emit('compose', selected.value, draft.value.trim());
}
async function copy() {
  try {
    await copyText(draft.value);
    copied.value = true;
  } catch {
    const el = dialog.value?.querySelector('textarea');
    el?.select();
    copied.value = document.execCommand('copy');
  }
}
function use() {
  if (!selected.value || !draft.value.trim()) return;
  dialog.value?.close();
  emit('use', selected.value, draft.value.trim());
}
defineExpose({
  preview: (id: string) => {
    const item = items.find((e) => e.id === id);
    if (item) open(item);
  },
});
</script>
<template>
  <section id="inspiration" class="ideas">
    <div class="bar">
      <h2>灵感发现</h2>
      <div class="filters">
        <button
          v-for="f in ['全部', ...Object.values(KIND_LABEL), '已收藏', '本机热门']"
          :key="f"
          :aria-pressed="filter === f"
          @click="filter = f"
        >
          {{ f }}
        </button>
      </div>
      <label
        ><Search :size="16" /><input
          v-model="query"
          type="search"
          placeholder="搜索风格、场景、提示词"
          aria-label="搜索灵感"
      /></label>
      <button
        class="mix"
        title="随机预览"
        :disabled="!results.length"
        @click="open(results[Math.floor(Math.random() * results.length)])"
      >
        <Shuffle :size="17" />
      </button>
    </div>
    <div class="topics">
      <button v-for="t in topics" :key="t" :aria-pressed="topic === t" @click="topic = t">{{ t }}</button>
    </div>
    <p v-if="filter === '本机热门'" class="rank-note">按当前浏览器最近 80 次模板预览的次数排序。</p>
    <div class="tiles">
      <article
        v-for="(e, i) in results"
        :key="e.id"
        :style="{ '--rows': [24, 19, 22, 25, 20, 21, 24, 20, 23][i % 9] }"
      >
        <button class="photo" @mouseenter="hover(e, $event)" @mouseleave="stop" @click="open(e)">
          <img :src="picture(e)" loading="lazy" alt="" />
          <canvas
            v-if="auth.visiting && e.kind === 'video'"
            width="360"
            height="360"
            v-show="activePreview === e.id"
          />
          <span
            ><Play v-if="e.kind === 'video'" :size="11" fill="currentColor" />{{
              activePreview === e.id
                ? '粒子动效预览'
                : KIND_LABEL[e.kind] + ' · ' + (e.template.ratio || e.scenarioName)
            }}</span
          >
          <div>
            <strong>{{ e.template.title }}</strong
            ><ArrowUpRight :size="17" />
          </div>
        </button>
        <button
          class="like"
          :aria-label="'收藏' + e.template.title"
          :aria-pressed="saved.includes(e.id)"
          @click="favorite(e.id)"
        >
          <Heart :size="16" />
        </button>
      </article>
    </div>
    <div v-if="!results.length" class="text-center py-12 text-sm text-muted">
      {{
        filter === '本机热门' && !seen.length
          ? '打开几张模板后，这里会显示你常看的作品'
          : filter === '已收藏' && !saved.length
            ? '点击作品右上角的爱心，在这里收集灵感'
            : '没有找到匹配的模板'
      }}
      <button
        class="text-brand-soft ml-3"
        @click="
          filter = '全部';
          topic = '所有主题';
          query = '';
        "
      >
        浏览全部
      </button>
    </div>
    <dialog ref="dialog" aria-label="编辑创作模板" @click.self="dialog?.close()">
      <div v-if="selected" class="detail">
        <div class="visual">
          <img :src="picture(selected)" :alt="selected.template.title" /><small>模板预览</small>
          <div class="switch">
            <button aria-label="上一项" @click="move(-1)"><ChevronLeft /></button
            ><button aria-label="下一项" @click="move(1)"><ChevronRight /></button>
          </div>
        </div>
        <div class="edit">
          <button class="close" aria-label="关闭预览" @click="dialog?.close()"><X :size="18" /></button>
          <small>{{ selected.scenarioName }}　/　{{ KIND_LABEL[selected.kind] }}</small>
          <h2>{{ selected.template.title }}</h2>
          <p>{{ selected.template.note }}</p>
          <div class="flex flex-wrap gap-2">
            <span v-for="t in selected.tags.slice(2, 6)" :key="t" class="chip">{{ t }}</span>
          </div>
          <div class="flex justify-between mt-6 mb-2">
            创作提示词<button
              class="text-brand-soft"
              @click="
                draft = selected.template.prompt;
                copied = false;
              "
            >
              恢复原文
            </button>
          </div>
          <textarea v-model="draft" maxlength="1000" @input="copied = false" aria-label="创作提示词" />
          <button
            v-if="auth.authed && selected.kind === 'image' && selected.thumb"
            class="btn-ghost text-xs mt-3"
            @click="
              dialog?.close();
              ui.openBoard(selected.thumb);
            "
          >
            用这张图制作拼贴 ↗
          </button>
          <div class="links">
            <button @click="share"><Link2 />分享模板</button>
            <a :href="picture(selected)" download><Download />下载封面</a>
            <button v-if="auth.authed" :disabled="!draft.trim()" @click="fill">填入首页</button>
          </div>
          <input
            v-if="shareUrl"
            :value="shareUrl"
            aria-label="模板链接"
            readonly
            @focus="($event.target as HTMLInputElement).select()"
          />
          <div class="flex gap-2 mt-5">
            <button class="btn-ghost" @click="copy">
              <component :is="copied ? Check : Copy" :size="15" />{{ copied ? '已复制' : '复制' }}
            </button>
            <button class="btn-primary flex-1" :disabled="!draft.trim()" @click="use">
              带入工作台 <ArrowUpRight :size="16" />
            </button>
          </div>
          <div class="similar">
            <button v-for="e in similar" :key="e.id" @click="open(e)">
              <img :src="picture(e)" alt="" />{{ e.template.title }}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  </section>
</template>
<style scoped>
.ideas {
  scroll-margin: 90px;
  color: #f4f4fa;
}
.bar,
.filters,
label,
.mix,
.like,
.switch,
.switch button,
.close {
  display: flex;
  align-items: center;
}
.bar {
  gap: 12px;
  flex-wrap: wrap;
  margin: 34px 0 18px;
}
h2 {
  font-size: 21px;
  font-weight: 650;
  letter-spacing: 0.02em;
}
.filters {
  margin-left: 10px;
  gap: 4px;
}
.filters button {
  font-size: 13px;
  padding: 7px 14px;
  color: #abb0be;
  border-radius: 20px;
}
.filters button:hover,
.filters button[aria-pressed='true'] {
  background: #292733;
  color: #f4efff;
}
label,
.mix {
  background: #16161f;
  border: 1px solid #ffffff17;
  border-radius: 11px;
  height: 38px;
  padding: 0 12px;
  color: #a4a4b4;
  gap: 9px;
}
label {
  margin-left: auto;
}
label:focus-within {
  border-color: #ac99fe;
}
input {
  background: none;
  outline: none;
  font-size: 13px;
  width: 172px;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 16px;
}
article,
.photo {
  position: relative;
  overflow: hidden;
  border-radius: 16px;
  background: #191922;
}
.photo {
  display: block;
  width: 100%;
  aspect-ratio: 1.17;
}
.photo img,
.visual img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.45s;
}
.photo:hover img {
  transform: scale(1.06);
}
.photo div {
  position: absolute;
  bottom: 0;
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 44px 16px 15px;
  background: linear-gradient(transparent, #060613d9);
  font-size: 14px;
}
.photo span,
.like,
.visual small,
.switch button,
.close {
  position: absolute;
  top: 12px;
  background: #0b0b14a6;
  backdrop-filter: blur(10px);
  border: 1px solid #ffffff22;
  color: white;
  border-radius: 22px;
}
.photo span,
.visual small {
  left: 12px;
  font-size: 11px;
  padding: 4px 9px;
}
.like,
.switch button,
.close {
  right: 12px;
  justify-content: center;
  width: 31px;
  height: 31px;
}
.like[aria-pressed='true'] svg {
  fill: #ff719b;
  color: #ff719b;
}
dialog {
  margin: auto;
  background: #171721;
  color: white;
  border: 1px solid #ffffff1c;
  border-radius: 22px;
  width: min(900px, 94vw);
  max-height: 92dvh;
}
dialog::backdrop {
  background: #05050bd9;
  backdrop-filter: blur(8px);
}
.detail {
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  position: relative;
}
.visual {
  position: relative;
  min-height: 100%;
}
.visual img {
  position: absolute;
  object-position: 60%;
}
.switch {
  position: absolute;
  bottom: 20px;
  left: 20px;
  gap: 8px;
}
.switch button {
  position: static;
  width: 38px;
  height: 38px;
}
.edit {
  padding: 38px 28px 28px;
  font-size: 13px;
}
.edit small {
  color: #bcadff;
  letter-spacing: 1px;
}
.edit h2 {
  margin: 10px 0 6px;
  font-size: 24px;
}
.edit p {
  color: #b3b4bf;
  line-height: 1.7;
  margin-bottom: 16px;
}
textarea {
  width: 100%;
  padding: 14px;
  border-radius: 12px;
  background: #0f0f17;
  border: 1px solid #ffffff20;
  line-height: 1.85;
  min-height: 164px;
  resize: vertical;
}
@media (max-width: 1150px) {
  .tiles {
    grid-template-columns: repeat(4, 1fr);
  }
}
@media (max-width: 930px) {
  .tiles {
    grid-template-columns: repeat(3, 1fr);
  }
  .filters {
    order: 3;
    width: 100%;
    margin: 0;
  }
}
@media (max-width: 700px) {
  .tiles {
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
  }
  .photo {
    aspect-ratio: 0.9;
  }
  .photo div {
    padding: 38px 10px 12px;
    font-size: 13px;
  }
  .filters button {
    padding: 6px 10px;
  }
  .bar {
    gap: 8px;
  }
  input {
    width: 100px;
  }
  .mix {
    padding: 0 9px;
  }
  .detail {
    display: block;
  }
  .visual {
    height: 29dvh;
  }
  .edit {
    padding: 20px;
  }
  textarea {
    min-height: 120px;
  }
  .photo span {
    font-size: 10px;
    left: 8px;
  }
  .like {
    right: 7px;
  }
}
.topics,
.links,
.links button,
.links a,
.photo span {
  display: flex;
  align-items: center;
  gap: 7px;
}
.topics {
  margin-bottom: 18px;
  overflow: auto;
  scrollbar-width: none;
}
.topics button {
  color: #a0a0b6;
  border: 1px solid #ffffff12;
  border-radius: 8px;
  font-size: 12px;
  padding: 6px 12px;
  white-space: nowrap;
}
.topics button[aria-pressed='true'],
.topics button:hover {
  color: #d2c4ff;
  border-color: #ad8aff5c;
  background: #2b2340;
}
.rank-note {
  margin: 0 0 16px;
  font-size: 12px;
  color: #aaa8bc;
}
.tiles {
  grid-auto-rows: min(1vw, 17px);
  row-gap: 0;
}
article {
  grid-row-end: span var(--rows);
  margin-bottom: 16px;
}
.photo {
  aspect-ratio: auto;
  height: 100%;
}
.photo canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.photo span {
  gap: 4px;
}
.links {
  margin-top: 12px;
  gap: 14px;
  flex-wrap: wrap;
}
.links button,
.links a {
  font-size: 12px;
  color: #cdc0f6;
  gap: 4px;
}
.links svg {
  width: 14px;
}
.similar {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 9px;
  margin-top: 18px;
}
.similar button {
  border-radius: 9px;
  overflow: hidden;
  text-align: left;
  font-size: 11px;
  color: #c8c8db;
}
.similar img {
  width: 100%;
  height: 63px;
  object-fit: cover;
  margin-bottom: 5px;
  border-radius: 8px;
}
.similar button:hover {
  color: white;
}
@media (max-width: 1150px) {
  .tiles {
    grid-auto-rows: 1.2vw;
  }
}
@media (max-width: 930px) {
  .tiles {
    grid-auto-rows: 1.63vw;
  }
}
@media (max-width: 700px) {
  .tiles {
    grid-auto-rows: 2.43vw;
  }
  article {
    margin-bottom: 10px;
  }
  .filters {
    overflow: auto;
    scrollbar-width: none;
  }
  .filters button {
    flex: none;
    padding: 6px 8px;
  }
  .topics {
    margin-bottom: 12px;
  }
  .similar img {
    height: 54px;
  }
  .photo span {
    font-size: 9px;
    padding: 4px 6px;
  }
  .edit .close {
    top: 9px;
    right: 9px;
    z-index: 2;
  }
  .bar {
    margin-top: 23px;
    margin-bottom: 10px;
  }
  .bar h2 {
    font-size: 19px;
  }
  .edit {
    padding: 15px;
  }
  .mix {
    height: 34px;
  }
  .bar label {
    height: 34px;
  }
}
</style>
