<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  ArrowUpRight,
  Columns2,
  Image,
  Film,
  PenLine,
  X,
  ChevronRight,
  Check,
  SlidersHorizontal,
} from 'lucide-vue-next';
import type { AIModel, TaskType } from '@/types';
import { KIND_LABEL } from '@/data/scenarios';
import { useAuthStore } from '@/stores/auth';
import { filmSrc, films } from './films';
const props = defineProps<{ models: AIModel[]; pending: boolean }>();
const emit = defineEmits<{ pick: [m: AIModel]; retry: []; look: [style: string, id: string] }>();
const auth = useAuthStore();
const expanded = ref(false),
  filter = ref<TaskType | 'all'>('all');
const results = computed(() =>
  props.models.filter((m) => filter.value === 'all' || m.task_type === filter.value),
);
const pool = computed(() => (expanded.value ? results.value : results.value.slice(0, 3)));
const types = ['image', 'video', 'doc'] as const;
const media = { image: Image, video: Film, doc: PenLine };
const details = {
  image: '按关键词选图，支持上传、裁切和滤镜',
  video: '根据提示词的配色制作粒子循环动画',
  doc: '提取段落与要点，整理成文案提纲',
};
const dialog = ref<HTMLDialogElement>();
const showStyle = ref(false);
const chosen = ref<string[]>([]);
const compare = computed(() => props.models.filter((m) => chosen.value.includes(m.id)));
const looks = [
  ['原色', 'none'],
  ['电影', 'contrast(1.1) saturate(.9)'],
  ['胶片', 'sepia(.25) saturate(.88)'],
  ['赛博朋克', 'saturate(1.6) hue-rotate(20deg)'],
];
const current = ref(2),
  position = ref(49),
  photo = ref(0);
const images = films.filter((f) => f[0] !== 'music' && f[0] !== 'comic');
function open(style: boolean) {
  showStyle.value = style;
  if (!chosen.value.length) chosen.value = results.value.slice(0, 3).map((m) => m.id);
  dialog.value?.showModal();
}
function mark(m: AIModel) {
  const ids = chosen.value;
  chosen.value = ids.includes(m.id) ? ids.filter((id) => id !== m.id) : [...ids.slice(-3), m.id];
}
function pick(m: AIModel) {
  dialog.value?.close();
  emit('pick', m);
}
</script>
<template>
  <section id="models-hub">
    <div class="heading">
      <h2>模型中心</h2>
      <select v-if="models.length > 3" aria-label="模型类型" v-model="filter">
        <option value="all">全部</option>
        <option v-for="t in types" :key="t" :value="t">{{ KIND_LABEL[t] }}</option>
      </select>
      <span class="grow" />
      <button @click="open(true)"><SlidersHorizontal />风格试色</button>
      <button @click="open(false)" :disabled="!models.length"><Columns2 />模型对比</button>
    </div>
    <div class="catalog">
      <button v-for="m in pool" :key="m.id" :class="m.task_type" @click="pick(m)">
        <i><component :is="media[m.task_type]" /></i>
        <div>
          <strong>{{ m.display_name }}</strong
          ><small>{{
            auth.visiting
              ? details[m.task_type]
              : m.provider +
                ' · ' +
                KIND_LABEL[m.task_type] +
                ' · ' +
                (m.provider_ready ? m.points_cost + ' 积分' : '待配置')
          }}</small>
        </div>
        <ArrowUpRight />
      </button>
    </div>
    <button v-if="!pool.length" @click="emit('retry')" :disabled="pending" class="more">
      {{ pending ? '正在获取模型…' : '暂无可用模型，重新加载' }}
    </button>
    <button class="more" v-if="results.length > 3" @click="expanded = !expanded">
      {{ expanded ? '收起' : '查看全部 ' + results.length + ' 个模型' }} <ChevronRight />
    </button>
    <dialog ref="dialog" aria-label="创作对比" @click.self="dialog?.close()">
      <div class="heading">
        <h2>{{ showStyle ? '风格试色' : '模型对比' }}</h2>
        <span class="grow" /><button aria-label="关闭对比" @click="dialog?.close()"><X /></button>
      </div>
      <template v-if="!showStyle">
        <p>选择最多四个模型，查看当前空间可用的能力和费用。</p>
        <div class="choices-list">
          <button v-for="m in models" :key="m.id" :aria-pressed="chosen.includes(m.id)" @click="mark(m)">
            <Check v-if="chosen.includes(m.id)" />{{ m.display_name }}
          </button>
        </div>
        <div class="scroll">
          <table v-if="compare.length">
            <thead>
              <tr>
                <th>模型</th>
                <th v-for="m in compare" :key="m.id">{{ m.display_name }}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>输出</th>
                <td v-for="m in compare" :key="m.id">{{ KIND_LABEL[m.task_type] }}</td>
              </tr>
              <tr>
                <th>用途</th>
                <td v-for="m in compare" :key="m.id">
                  {{
                    auth.visiting
                      ? details[m.task_type]
                      : m.description || m.capabilities.modes.join(' / ') || '—'
                  }}
                </td>
              </tr>
              <tr>
                <th>参考图</th>
                <td v-for="m in compare" :key="m.id">
                  {{ m.capabilities.max_ref_images ? m.capabilities.max_ref_images + ' 张' : '不支持' }}
                </td>
              </tr>
              <tr>
                <th>积分</th>
                <td v-for="m in compare" :key="m.id">{{ m.points_cost }} / 次</td>
              </tr>
              <tr>
                <th>状态</th>
                <td v-for="m in compare" :key="m.id">
                  {{ m.provider === 'mock' ? '模拟体验' : m.provider_ready ? '已配置' : '待配置' }}
                </td>
              </tr>
              <tr>
                <th></th>
                <td v-for="m in compare" :key="m.id">
                  <button @click="pick(m)">选用<ArrowUpRight /></button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <template v-else>
        <p>左右拖动对比原图与本地滤镜效果。</p>
        <div class="split">
          <img :src="filmSrc(images[photo][0])" alt="原图" />
          <img
            :src="filmSrc(images[photo][0])"
            :alt="looks[current][0]"
            :style="{ filter: looks[current][1], clipPath: 'inset(0 0 0 ' + position + '%)' }"
          />
          <b :style="{ left: position + '%' }"></b>
          <input type="range" aria-label="原图对比" min="0" max="100" v-model.number="position" />
        </div>
        <div class="looks">
          <button
            v-for="([name, fx], i) in looks"
            :key="name"
            :aria-pressed="i === current"
            @click="current = i"
          >
            <img :src="filmSrc(images[photo][0])" :style="{ filter: fx }" alt="" />{{ name }}
          </button>
        </div>
        <div class="heading">
          <button @click="photo = (photo + 1) % images.length">换张图</button>
          <div class="grow" />
          <button
            @click="
              dialog?.close();
              emit('look', looks[current][0], images[photo][4]);
            "
          >
            用这个风格创作 <ArrowUpRight />
          </button>
        </div>
      </template>
    </dialog>
  </section>
</template>
<style scoped>
#models-hub {
  scroll-margin-top: 88px;
  margin: 32px 0 36px;
}
.heading,
button,
.choices-list,
.catalog i {
  display: flex;
  align-items: center;
  gap: 8px;
}
.heading {
  margin-bottom: 16px;
  color: #f4f3fb;
}
h2 {
  font-size: 22px;
  font-weight: 650;
}
button,
select {
  font-size: 13px;
  color: #b7b7ca;
  transition: 0.2s;
}
button:hover {
  color: white;
}
svg {
  height: 16px;
  width: 16px;
  flex: none;
}
.heading button,
select,
.choices-list button,
td button {
  border-radius: 10px;
  background: #1a1925;
  height: 34px;
  padding: 0 12px;
  border: 1px solid #ffffff10;
}
.catalog {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.catalog button {
  --tone: #ae96ff;
  padding: 20px;
  gap: 13px;
  text-align: left;
  border-radius: 16px;
  background: linear-gradient(115deg, color-mix(in srgb, var(--tone) 10%, #13131e), #15151e);
  border: 1px solid #ffffff10;
}
.catalog button:hover {
  border-color: var(--tone);
  transform: translateY(-2px);
}
.catalog button.video {
  --tone: #83c6ff;
}
.catalog button.doc {
  --tone: #74e4c8;
}

.catalog i {
  width: 42px;
  height: 42px;
  border-radius: 13px;
  justify-content: center;
  flex: none;
  background: color-mix(in srgb, var(--tone) 14%, transparent);
  color: var(--tone);
}
.catalog i svg {
  width: 21px;
  height: 21px;
}
.catalog button > svg {
  margin-left: auto;
}
.catalog strong {
  color: white;
  font-size: 15px;
}
.catalog small {
  display: block;
  line-height: 1.6;
  font-size: 12px;
  margin-top: 5px;
}
.more {
  margin: 16px auto;
}
dialog {
  margin: auto;
  background: #171722;
  color: #efeffb;
  border: 1px solid #ffffff1f;
  border-radius: 21px;
  max-height: 92dvh;
  width: min(94vw, 860px);
  padding: 25px;
}
dialog::backdrop {
  background: #03040bc7;
  backdrop-filter: blur(10px);
}
p {
  font-size: 13px;
  color: #b3b4c7;
  margin-bottom: 18px;
}
.choices-list {
  flex-wrap: wrap;
}
button[aria-pressed='true'],
td button {
  background: #42345f;
  color: #e4dcff;
}
.scroll {
  overflow: auto;
}
table {
  margin-top: 15px;
  width: 100%;
  text-align: left;
  font-size: 13px;
}
td,
th {
  padding: 11px;
  border-bottom: 1px solid #ffffff14;
  min-width: 127px;
}
th:first-child {
  min-width: 68px;
  color: #aaaac2;
}
.split {
  height: min(43vh, 380px);
  position: relative;
  overflow: hidden;
  border-radius: 14px;
}
.split img,
.split input {
  position: absolute;
  inset: 0;
  height: 100%;
  width: 100%;
  object-fit: cover;
}
.split input {
  cursor: ew-resize;
  opacity: 0;
}
.split b {
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 2px solid white;
}
.split b:before {
  content: '↔';
  position: absolute;
  top: 50%;
  left: 0;
  transform: translate(-50%, -50%);
  font-size: 20px;
  padding: 2px 7px;
  background: white;
  color: #15151f;
  border-radius: 50%;
}
.looks {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 10px;
  margin: 13px 0;
}
.looks button {
  flex-direction: column;
  padding: 6px;
  border-radius: 11px;
}
.looks img {
  width: 100%;
  height: 66px;
  object-fit: cover;
  border-radius: 7px;
}
@media (max-width: 960px) {
  .catalog {
    gap: 9px;
  }
  .catalog button {
    padding: 12px;
    gap: 8px;
  }
  .catalog i {
    width: 30px;
    height: 30px;
  }
  .catalog button > svg {
    display: none;
  }
}
@media (max-width: 700px) {
  #models-hub {
    margin: 22px 0;
  }
  .catalog {
    grid-template-columns: 1fr;
  }
  .catalog i {
    width: 38px;
    height: 38px;
  }
  .catalog strong {
    font-size: 14px;
  }
  .catalog small {
    margin-top: 2px;
  }
  .catalog button > svg {
    display: block;
  }
  .heading {
    flex-wrap: wrap;
    gap: 6px;
  }
  .heading button,
  select {
    padding: 0 8px;
    font-size: 11px;
  }
  h2 {
    font-size: 19px;
  }
  .looks {
    gap: 4px;
  }
  .looks button {
    font-size: 11px;
  }
  .looks img {
    height: 46px;
  }
  dialog {
    padding: 16px;
  }
}
</style>
