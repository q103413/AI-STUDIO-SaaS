<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { Star, Vote, Maximize2, ArrowRight, X } from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { useAuthStore } from '@/stores/auth';
import { useWorkbenchStore } from '@/stores/workbench';
import { api } from '@/api';
import type { AIModel, Job } from '@/types';
const ui = useUiStore(),
  auth = useAuthStore(),
  work = useWorkbenchStore();
const presets = [
  ['天际', '暮色中的天空与旅人，梦幻光影', '/heroes/sky.webp'],
  ['人像', '自然光人像，电影特写，干净背景', '/heroes/portrait.jpg'],
  ['武侠', '雨落竹林，持剑少年，东方武侠', '/heroes/comic.jpg'],
  ['产品', '香水广告，白色花朵，暗调金光', '/heroes/ecom.jpg'],
];
const looks = [
  ['原片', 'none'],
  ['暖调胶片', 'sepia(.58) saturate(1.55) contrast(1.1)'],
  ['银盐黑白', 'grayscale(1) contrast(1.23)'],
  ['冷调霓虹', 'hue-rotate(42deg) saturate(1.7) contrast(1.14)'],
];
const subject = ref(ui.briefIndex === 6 ? 1 : 0),
  models = ref<AIModel[]>([]),
  jobs = ref<Job[]>([]),
  selected = ref(''),
  prompt = ref(presets[subject.value][1]),
  model = ref(''),
  split = ref(50);
const groups = computed(() => {
  const rows = new Map<string, Job[]>();
  for (const job of jobs.value) {
    if (!job.result_url || job.status !== 'succeeded' || !job.prompt) continue;
    const list = rows.get(job.prompt) || [];
    if (list.length < 4 && !list.some((j) => j.model_id === job.model_id)) list.push(job);
    rows.set(job.prompt, list);
  }
  return [...rows.entries()].filter(([, v]) => v.length > 1);
});
const entries = computed(() => {
  const group = groups.value.find(([q]) => q === selected.value);
  return group
    ? group[1].map((j) => ({
        src: j.result_url!,
        id: j.id,
        name: j.model_name || j.model_id,
        filter: 'none',
        model: j.model_id,
      }))
    : looks.map(([name, filter], i) => ({
        src: presets[subject.value][2],
        id: 'demo-' + subject.value + '-' + i,
        name,
        filter,
        model: '',
      }));
});
const left = ref(0),
  right = ref(1),
  zoom = ref(0),
  dialog = ref<HTMLDialogElement>();
const a = computed(() => entries.value[left.value]),
  b = computed(() => entries.value[right.value]);
const key = 'studio-picks-' + auth.user?.id;
const fav = ref<string[]>([]),
  picks = ref<string[]>([]);
try {
  const v = JSON.parse(localStorage.getItem(key) || '{}');
  if (Array.isArray(v.fav) && Array.isArray(v.picks)) {
    fav.value = v.fav;
    picks.value = v.picks;
  }
} catch {}
function mark(id: string, vote = false) {
  if (vote)
    picks.value = [
      ...picks.value.filter((k) => !entries.value.some((e) => e.id === k)),
      ...(picks.value.includes(id) ? [] : [id]),
    ];
  else fav.value = fav.value.includes(id) ? fav.value.filter((k) => k !== id) : [...fav.value, id];
  try {
    localStorage.setItem(key, JSON.stringify({ fav: fav.value, picks: picks.value }));
  } catch {
    ui.info('仅本次有效');
  }
}
function compare(i: number, side: boolean) {
  if (i === left.value || i === right.value) {
    if (side ? i === right.value : i === left.value) [left.value, right.value] = [right.value, left.value];
  } else if (side) left.value = i;
  else right.value = i;
  split.value = 50;
}
function send(id = model.value) {
  if (!prompt.value.trim()) return ui.info('请填写提示词');
  work.pendingEntry = {
    taskFilter: 'image',
    rework: { title: '竞技场', kind: 'image', prompt: prompt.value.trim(), modelIds: id ? [id] : [] },
    exactModelId: id || undefined,
  };
  ui.goWorkbench();
}
watch([selected, subject], () => {
  left.value = 0;
  right.value = 1;
  split.value = 50;
  prompt.value = selected.value || presets[subject.value][1];
});
onMounted(async () => {
  try {
    models.value = (await api.models()).filter((m) => m.task_type === 'image' && m.enabled);
    model.value = models.value[0]?.id || '';
  } catch (e) {
    ui.err('读取模型失败', String(e));
  }
  try {
    jobs.value = await api.jobs({ task_type: 'image', limit: 200 });
  } catch (e) {
    ui.err('读取结果失败', String(e));
  }
});
</script>
<template>
  <section class="panel">
    <div class="row spread">
      <div class="row">
        <button
          v-for="([name], i) in presets"
          :aria-pressed="!selected && subject === i"
          @click="
            subject = i;
            selected = '';
          "
        >
          {{ name }}
        </button>
      </div>
      <select v-if="groups.length" style="max-width: 340px" v-model="selected" aria-label="同提示词历史">
        <option value="">风格样片</option>
        <option v-for="[text, list] in groups" :value="text">
          {{ list.length }} 个模型 · {{ text.slice(0, 32) }}
        </option>
      </select>
      <small>{{
        selected ? '同提示词的不同模型 · 每个模型取最近一张' : '本地调色样片 · 非模型生成结果'
      }}</small>
    </div>
    <div class="row">
      <input
        style="flex: 1; min-width: 180px"
        v-model="prompt"
        maxlength="1000"
        aria-label="生成提示词"
      /><select v-if="models.length" style="max-width: 208px" aria-label="生成模型" v-model="model">
        <option v-for="m in models" :value="m.id">{{ m.display_name }}</option></select
      ><button class="primary" @click="send()">去工作台生成<ArrowRight /></button>
    </div>
    <small
      >用同一提示词在工作台分别生成图片，返回这里对比最近 200
      条图片任务中不同模型的结果。收藏与投票保存在此浏览器。</small
    >
  </section>
  <div class="arena">
    <section class="panel comparison">
      <div class="row spread">
        <h2>A　{{ a.name }}</h2>
        <h2>{{ b.name }}　B</h2>
      </div>
      <div class="wipe">
        <img :src="b.src" :style="{ filter: b.filter }" :alt="b.name" />
        <img
          :src="a.src"
          :style="{ filter: a.filter, clipPath: 'inset(0 ' + (100 - split) + '% 0 0)' }"
          :alt="a.name"
        />
        <i :style="{ left: split + '%' }" />
        <input type="range" aria-label="左右比较" min="0" max="100" v-model.number="split" />
      </div>
      <div class="row spread">
        <small>拖动画面分隔线对比</small><button @click="compare(right, true)">交换 A / B</button>
      </div>
    </section>
    <div class="candidates">
      <article class="panel" v-for="(e, i) in entries" :key="e.id">
        <button
          class="art"
          @click="
            zoom = i;
            dialog?.showModal();
          "
        >
          <img :src="e.src" :style="{ filter: e.filter }" :alt="e.name" /><Maximize2 />
        </button>
        <h2>{{ e.name }}</h2>
        <div class="row">
          <button :aria-pressed="i === left" @click="compare(i, true)">A</button
          ><button :aria-pressed="i === right" @click="compare(i, false)">B</button
          ><button aria-label="收藏" :aria-pressed="fav.includes(e.id)" @click="mark(e.id)">
            <Star :fill="fav.includes(e.id) ? 'currentColor' : 'none'" /></button
          ><button aria-label="投票" :aria-pressed="picks.includes(e.id)" @click="mark(e.id, true)">
            <Vote />{{ picks.includes(e.id) ? '首选' : '投票' }}
          </button>
        </div>
        <button v-if="e.model" @click="send(e.model)">同模型重做</button>
      </article>
    </div>
  </div>
  <Teleport to="body"
    ><dialog class="arena-zoom" ref="dialog" @click="dialog?.close()">
      <img :src="entries[zoom]?.src" :style="{ filter: entries[zoom]?.filter }" alt="放大预览" /><button
        aria-label="关闭预览"
      >
        <X />
      </button></dialog
  ></Teleport>
</template>
<style scoped>
.arena {
  display: grid;
  grid-template-columns: 1.2fr 1fr;
  gap: 16px;
  margin-top: 16px;
}
.candidates {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.wipe {
  min-height: 320px;
  flex: 1;
  position: relative;
  overflow: hidden;
  border-radius: 14px;
}
.wipe img,
.wipe input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.wipe input[type='range'] {
  opacity: 0;
  cursor: ew-resize;
}
.wipe i {
  position: absolute;
  top: 0;
  height: 100%;
  width: 2px;
  background: white;
}
.wipe i:after {
  content: '↔';
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: white;
  color: #111427;
  font-size: 24px;
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
}
.candidates .panel {
  padding: 12px;
  gap: 10px;
}
.suite .art {
  padding: 0;
  position: relative;
  overflow: hidden;
}
.art img {
  width: 100%;
  aspect-ratio: 1.65;
  object-fit: cover;
}
.art svg,
.arena-zoom button {
  position: absolute;
  right: 12px;
  top: 12px;
  color: white;
}
.candidates .row button {
  padding: 6px 9px;
  flex: auto;
}
.arena-zoom {
  margin: auto;
  background: #101018;
  max-width: 94vw;
  max-height: 94vh;
}
.arena-zoom img {
  max-height: 92vh;
}
.arena-zoom::backdrop {
  background: #000d;
}
@media (max-width: 1080px) {
  .arena {
    grid-template-columns: 1fr;
  }
  .wipe {
    min-height: 42vh;
  }
}
@media (max-width: 530px) {
  .candidates {
    grid-template-columns: 1fr;
  }
  .wipe {
    min-height: 250px;
  }
}
</style>
