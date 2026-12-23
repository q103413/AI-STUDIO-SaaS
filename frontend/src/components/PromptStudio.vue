<script setup lang="ts">
import { computed, ref } from 'vue';
import { SlidersHorizontal, X, Shuffle, Bookmark, Trash2 } from 'lucide-vue-next';
import { useAuthStore } from '@/stores/auth';
import { useUiStore } from '@/stores/ui';
import type { TaskType } from '@/types';
const props = defineProps<{ text: string; kind: TaskType }>();
const emit = defineEmits<{ (e: 'apply', value: string): void }>();
const modal = ref<HTMLDialogElement>();
const auth = useAuthStore(),
  ui = useUiStore();
const terms = ref<string[]>([]),
  base = ref(''),
  drafts = ref<string[]>([]);
const groups = computed(() =>
  props.kind === 'doc'
    ? [
        ['受众', '第一次接触的新手', '行业从业者', '决策者', '年轻消费者'],
        ['语气', '克制专业', '温暖亲切', '幽默口语', '简洁直接'],
        ['结构', '结论先行', '按时间线展开', '用问答组织', '给出分步清单'],
        ['细节', '加入案例', '列出关键数据来源', '对比两种做法', '末尾总结要点'],
      ]
    : [
        ['构图', '中心对称', '三分构图', '大面积留白', '前景遮挡'],
        ['光线', '清晨漫射光', '金色逆光', '霓虹侧光', '烛光明暗对比'],
        ['色彩', '青橙对比', '复古低饱和', '黑白胶片', '奶油暖色'],
        props.kind === 'video'
          ? ['运镜', '缓慢推近', '低角度跟拍', '环绕主体', '固定长镜头']
          : ['镜头', '35mm 街拍', '85mm 浅景深', '微距特写', '广角俯拍'],
      ],
);
const key = computed(() => 'studio-drafts-' + auth.user?.id + '-' + props.kind);
const result = computed(() =>
  [base.value.trim(), ...terms.value.filter((v) => v && !base.value.includes(v))].filter(Boolean).join('，'),
);
function show() {
  base.value = props.text;
  terms.value = [];
  drafts.value = [];
  try {
    const list = JSON.parse(localStorage.getItem(key.value) || '[]');
    if (Array.isArray(list)) drafts.value = list.filter((v) => typeof v === 'string').slice(0, 12);
  } catch {}
  modal.value?.showModal();
}
function update(list: string[]) {
  try {
    localStorage.setItem(key.value, JSON.stringify(list));
    drafts.value = list;
  } catch {
    modal.value?.close();
    ui.err('无法保存草稿', '请检查浏览器存储权限');
  }
}
function save() {
  update([result.value, ...drafts.value.filter((d) => d !== result.value)].slice(0, 12));
}
function randomize() {
  terms.value = groups.value.map((g) => g[1 + Math.floor(Math.random() * (g.length - 1))]);
}
</script>
<template>
  <button class="opener" @click="show"><SlidersHorizontal :size="13" /> 提示词工坊</button>
  <dialog ref="modal" @click.self="modal?.close()" aria-label="提示词工坊">
    <section>
      <header>
        <h2>提示词工坊</h2>
        <button aria-label="关闭工坊" @click="modal?.close()"><X :size="20" /></button>
      </header>
      <textarea
        v-model="base"
        maxlength="1000"
        :placeholder="kind === 'doc' ? '写下主题与目标…' : '写下主体和场景…'"
        aria-label="创作主题"
      />
      <header>
        <span>自由组合</span
        ><button class="text-brand-soft" @click="randomize"><Shuffle :size="14" />换一组</button>
      </header>
      <div v-for="([title, ...options], i) in groups" :key="title" class="options">
        <span>{{ title }}</span>
        <button
          v-for="v in options"
          :key="v"
          :aria-pressed="terms[i] === v"
          @click="terms[i] = terms[i] === v ? '' : v"
        >
          {{ v }}
        </button>
      </div>
      <p :class="{ 'text-bad': result.length > 1000 }">
        {{ result || '选择上方选项，实时预览完整提示词' }}　{{ result.length }} / 1000
      </p>
      <details :open="drafts.length > 0">
        <summary>本机草稿 · {{ drafts.length }} / 12</summary>
        <div class="drafts">
          <header v-for="d in drafts" :key="d">
            <button
              class="truncate block text-left flex-1"
              :title="d"
              @click="
                base = d;
                terms = [];
              "
            >
              {{ d }}</button
            ><button aria-label="删除草稿" @click="update(drafts.filter((v) => v !== d))">
              <Trash2 :size="15" />
            </button>
          </header>
        </div>
      </details>
      <footer>
        <button
          class="btn-ghost"
          :disabled="!result || result.length > 1000 || drafts.includes(result) || drafts.length >= 12"
          @click="save"
        >
          <Bookmark :size="16" />{{ drafts.includes(result) ? '已保存' : '存草稿' }}
        </button>
        <button
          class="btn-primary"
          :disabled="!result || result.length > 1000"
          @click="
            emit('apply', result);
            modal?.close();
          "
        >
          应用到输入框
        </button>
      </footer>
    </section>
  </dialog>
</template>
<style scoped>
.opener,
header,
footer,
.options,
button:not(.truncate) {
  display: flex;
  align-items: center;
  gap: 6px;
}
.opener {
  font-size: 12px;
  color: #c3b0ff;
  padding: 4px 9px;
  background: #8669ff20;
  border-radius: 7px;
}
dialog {
  width: min(620px, 95vw);
  max-height: 94dvh;
  margin: auto;
  border-radius: 20px;
  background: #171721;
  color: #f7f5ff;
  border: 1px solid #ffffff20;
  font-size: 13px;
}
dialog::backdrop {
  background: #03040bd9;
  backdrop-filter: blur(6px);
}
section {
  padding: 24px;
}
header,
footer {
  justify-content: space-between;
}
h2 {
  font-size: 20px;
  font-weight: 600;
}
textarea,
p {
  display: block;
  width: 100%;
  padding: 13px 16px;
  line-height: 1.8;
  background: #0d0e18;
  border: 1px solid #ffffff17;
  border-radius: 12px;
  margin: 16px 0;
}
textarea {
  min-height: 92px;
}
.options {
  display: grid;
  grid-template-columns: 40px repeat(4, 1fr);
  margin: 10px 0;
  font-size: 12px;
  color: #bbbdcc;
}
.options button {
  background: #ffffff07;
  justify-content: center;
  padding: 8px 2px;
  border-radius: 8px;
  border: 1px solid #ffffff10;
}
.options button[aria-pressed='true'] {
  background: #503979;
  color: white;
  border-color: #b997ff;
}
.options button:hover {
  border-color: #ac91ff;
}
p {
  color: #c7b6ff;
  overflow-wrap: anywhere;
  max-height: 118px;
  overflow: auto;
}
summary {
  cursor: pointer;
  color: #bbbace;
}
.drafts {
  max-height: 100px;
  overflow: auto;
}
.drafts header {
  margin-top: 9px;
}
footer {
  margin-top: 18px;
}
@media (max-width: 560px) {
  section {
    padding: 16px;
  }
  .options {
    grid-template-columns: 32px 1fr 1fr;
  }
  .options span {
    grid-row: span 2;
  }
  .options button {
    padding: 4px;
  }
}
</style>
