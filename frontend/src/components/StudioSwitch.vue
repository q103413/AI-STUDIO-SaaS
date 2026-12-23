<script setup lang="ts">
import { Blend, PanelsTopLeft } from 'lucide-vue-next'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  Search,
  X,
  Aperture,
  PenTool,
  Images,
  Clapperboard,
  Orbit,
  Box,
  Workflow,
  Scan,
  Sparkles,
  House,
  LayoutGrid,
  ChevronDown,
  ArrowUpRight,
  Pin,
  PinOff,
} from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { useAuthStore } from '@/stores/auth';
const ui = useUiStore();
const auth = useAuthStore();
const menu = ref<HTMLDialogElement>(),
  search = ref<HTMLInputElement>();
const query = ref(''),
  focus = ref(0);
const tools = [
  ['home', '创作首页', '浏览主题与灵感模板', House, '首页 Home'],
  ['workbench', '创作工作台', '图片、视频与写作', Aperture, '生成 文档 Workbench'],
  ['gallery', '作品库', '查看、比较并管理素材', Images, '画廊 资产 Gallery'],
  ['motion','光影实验室','设计粒子雕塑，导出循环动效',Blend,'动效 海报 Motion Lab'],
  ['board','灵感拼贴','拼贴图片，提取色板与排版',PanelsTopLeft,'设计板 情绪板 Moodboard'],
  ['canvas', '无限画布', '排版、蒙版与图层', PenTool, '绘图 Canvas'],
  ['director', '导演台', '拆解剧本与预演分镜', Clapperboard, '分镜 Director'],
  ['agent', '创作工作流', '组合节点与运行任务', Workflow, '编排 Agent'],
  ['modelstudio', '3D 模型', '拆解六款产品，调色布光', Box, 'GLB OBJ Model'],
  ['gaussian', '3D 世界', '漫游高斯泼溅场景', Orbit, 'Gaussian Splatting'],
  ['multimodal', '多模态实验室', '图像与音视频分析示例', Scan, 'Lab'],
  ['astra', 'Astra 对话', '体验创作问答', Sparkles, '聊天 chat'],
] as const;
const key = 'studio-pinned-' + auth.user?.id;
const pins = ref<string[]>([]);
try {
  const v = JSON.parse(localStorage.getItem(key) || '[]');
  if (Array.isArray(v)) pins.value = v;
} catch {}
function pin(id: string) {
  pins.value = pins.value.includes(id) ? pins.value.filter((v) => v !== id) : [id, ...pins.value];
  try {
    localStorage.setItem(key, JSON.stringify(pins.value));
  } catch {
    ui.info('仅本次有效');
  }
}
const matching = computed(() =>
  tools
    .filter(([id, name, desc, , tags]) =>
      (name + desc + tags + id).toLowerCase().includes(query.value.toLowerCase().trim()),
    )
    .sort((a, b) => Number(pins.value.includes(b[0])) - Number(pins.value.includes(a[0]))),
);
const current = computed(() => tools.find((t) => t[0] === ui.view)?.[1]);
async function launch() {
  query.value = '';
  focus.value = 0;
  menu.value?.showModal();
  await nextTick();
  search.value?.focus();
}
function go(id: typeof ui.view) {
  menu.value?.close();
  if (ui.view === id) return;
  ui.view = id;
}
function step(delta: number) {
  if (!matching.value.length) return;
  focus.value = (focus.value + delta + matching.value.length) % matching.value.length;
  menu.value?.querySelectorAll('article')[focus.value]?.scrollIntoView({ block: 'nearest' });
}
function keys(e: KeyboardEvent) {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === 'k' &&
    ui.view !== 'workbench' &&
    !document.querySelector('dialog[open]')
  ) {
    e.preventDefault();
    launch();
  }
}
watch(query, () => (focus.value = 0));
onMounted(() => window.addEventListener('keydown', keys));
onBeforeUnmount(() => window.removeEventListener('keydown', keys));
</script>
<template>
  <div class="links">
    <button class="brand" aria-label="返回首页" @click="go('home')">
      <Aperture :size="29" /><strong>AI Studio</strong>
    </button>
    <button
      v-for="[id, name] in tools.slice(0, 3)"
      :key="id"
      class="direct"
      :class="{ active: ui.view === id }"
      @click="go(id)"
    >
      {{ name }}
    </button>
    <button class="launch" aria-label="切换创作工具" @click="launch">
      <LayoutGrid :size="16" /><span>{{
        ['home', 'gallery', 'workbench'].includes(ui.view) ? '全部工具' : current
      }}</span
      ><ChevronDown :size="13" />
    </button>
  </div>
  <Teleport to="body">
    <dialog ref="menu" class="launcher" aria-label="创作工具" @click.self="menu?.close()">
      <section>
        <label
          ><Search :size="20" /><input
            v-model="query"
            ref="search"
            placeholder="找到创作工具…"
            @keydown.down.prevent="step(1)"
            @keydown.up.prevent="step(-1)"
            @keydown.enter.prevent="matching[focus] && go(matching[focus][0])" />
          <button aria-label="关闭" @click="menu?.close()"><X :size="19" /></button
        ></label>
        <div class="choices">
          <article
            v-for="([id, name, desc, icon], i) in matching"
            :key="id"
            :class="{ highlight: i === focus }"
            @mouseenter="focus = i"
          >
            <button @click="go(id)">
              <i><component :is="icon" :size="20" /></i
              ><span
                >{{ name }}<small>{{ desc }}</small></span
              >
            </button>
            <button :title="pins.includes(id) ? '取消置顶' : '置顶'" @click="pin(id)">
              <Pin :size="15" :fill="pins.includes(id) ? 'currentColor' : 'none'" />
            </button>
          </article>
          <p v-if="!matching.length">没有找到这个工具，请换个关键词</p>
        </div>
        <footer><span>↑ ↓ 选择　 Enter 进入　 Esc 关闭</span> <span>图钉可置顶常用工具</span></footer>
      </section>
    </dialog>
  </Teleport>
</template>
<style scoped>
.links,
.links button,
.launcher label,
.choices article,
.choices button,
.launcher footer {
  display: flex;
  align-items: center;
}
.links {
  gap: 5px;
  flex: none;
}
.links button {
  gap: 7px;
  font-size: 13px;
  border-radius: 10px;
  padding: 9px 12px;
  white-space: nowrap;
  color: #a5a7bc;
}
.links .brand {
  padding: 0 18px 0 0;
  color: #ad9bff;
}
.brand strong {
  color: white;
  font-size: 20px;
  letter-spacing: -0.7px;
}
.links button:hover,
.links button.active {
  background: #ffffff0c;
  color: #fff;
}
.links .launch {
  color: #deddec;
}
.links .brand:hover {
  background: none;
}
.launcher {
  margin: auto;
  border-radius: 20px;
  width: min(94vw, 650px);
  border: 1px solid #ffffff22;
  background: #151620;
  color: #f8f8ff;
  box-shadow: 0 24px 80px #0009;
}
.launcher::backdrop {
  background: #05070dd6;
  backdrop-filter: blur(9px);
}
.launcher label {
  padding: 21px;
  gap: 14px;
  border-bottom: 1px solid #ffffff10;
  color: #aaa6c6;
}
input {
  flex: 1;
  min-width: 0;
  outline: none;
  background: none;
  color: white;
}
.choices {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  padding: 12px;
  max-height: 60dvh;
  overflow: auto;
}
.choices article {
  border-radius: 12px;
  gap: 4px;
}
.choices button:first-child {
  flex: 1;
  gap: 13px;
  text-align: left;
  padding: 13px 8px 13px 13px;
  font-size: 14px;
}
.choices button:last-child {
  padding: 10px 14px;
  color: #b3a4fa;
}
.choices i {
  display: grid;
  place-items: center;
  width: 39px;
  height: 39px;
  border-radius: 12px;
  background: #8475da20;
  color: #baafff;
}
.choices .highlight {
  background: #ffffff09;
}
.choices small {
  display: block;
  color: #9e9eb2;
  margin-top: 3px;
  font-size: 12px;
}
.launcher footer,
.choices p {
  padding: 14px 22px;
  border-top: 1px solid #ffffff10;
  color: #a8a8bd;
  font-size: 12px;
  justify-content: space-between;
}
@media (max-width: 1199px) {
  .links .direct {
    display: none;
  }
}
@media (max-width: 850px) {
  .brand strong,
  .links .launch span {
    display: none;
  }
  .links .brand {
    padding: 0;
  }
  .links .launch {
    padding: 8px 4px;
  }
}
@media (max-width: 600px) {
  .choices {
    grid-template-columns: 1fr;
  }
  .launcher footer span:first-child {
    display: none;
  }
}
</style>
