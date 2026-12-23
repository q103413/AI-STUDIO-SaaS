<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, computed } from 'vue';
import { SlidersHorizontal, Download, Trash2, ArrowUpRight, HardDrive } from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { listItems, deleteItem, download, type LocalItem } from './local';
const ui = useUiStore();
type Item = LocalItem & { url: string };
const all = ref<Item[]>([]),
  active = ref<Item>(),
  filter = ref('全部'),
  loading = ref(true),
  modal = ref<HTMLDialogElement>();
const shown = computed(() => all.value.filter((i) => filter.value === '全部' || filter.value === i.kind));
const total = computed(() => (all.value.reduce((sum, x) => sum + x.blob.size, 0) / 1024 / 1024).toFixed(1));
function step(dir: number) {
  const idx = shown.value.findIndex((i) => i.id === active.value?.id);
  if (idx >= 0) active.value = shown.value[(idx + dir + shown.value.length) % shown.value.length];
}
let disposed = false;
onMounted(async () => {
  try {
    const result = await listItems();
    if (!disposed) all.value = result.map((i) => ({ ...i, url: URL.createObjectURL(i.blob) }));
  } catch {
    ui.err('无法读取本机作品，请检查浏览器存储权限');
  } finally {
    loading.value = false;
  }
});
onBeforeUnmount(() => {
  disposed = true;
  for (const i of all.value) URL.revokeObjectURL(i.url);
});
async function remove(item: Item) {
  if (!window.confirm('确认从当前浏览器永久删除「' + item.name + '」？')) return;
  try {
    await deleteItem(item);
    all.value = all.value.filter((i) => i.id !== item.id);
    URL.revokeObjectURL(item.url);
  } catch {
    ui.err('删除失败，请重试');
  }
}
function edit(item: Item) {
  const reader = new FileReader();
  reader.onload = () => {
    if (disposed) return;
    ui.canvasImport = String(reader.result);
    ui.goCanvas();
  };
  reader.readAsDataURL(item.blob);
}
function resume(item: Item) {
  ui.motionRecipe = item.recipe || '';
  ui.view = 'motion';
}
function get(item: Item) {
  download(item.url, item.name + (item.kind === '动效' ? '.webm' : '.png'));
}
</script>
<template>
  <section class="shelf">
    <header>
      <HardDrive :size="18" /> {{ all.length }} 件作品 · {{ total }} MB
      <span>保存在此浏览器，清理站点数据前请下载备份</span>
    </header>
    <div class="flex items-center gap-1 flex-wrap mb-5">
      <button
        v-for="f in ['全部', '拼贴', '光影', '动效']"
        :key="f"
        :aria-pressed="filter === f"
        @click="filter = f"
      >
        {{ f }}
      </button>
      <button class="ml-auto" @click="ui.view = 'motion'">光影实验室 ↗</button>
      <button @click="ui.openBoard()">灵感拼贴 ↗</button>
    </div>
    <p v-if="!shown.length" class="text-center py-16 text-muted">
      {{ loading ? '读取中…' : '这里还没有作品。进入光影实验室或灵感拼贴，点击「保存到本机」。' }}
    </p>
    <div class="cards">
      <article v-for="item in shown" :key="item.id">
        <button
          class="cover"
          :aria-label="'预览 ' + item.name"
          @click="
            active = item;
            modal?.showModal();
          "
        >
          <video v-if="item.kind === '动效'" muted :src="item.url" playsinline preload="metadata" /><img
            v-else
            :src="item.url"
            alt=""
          />
        </button>
        <footer>
          <div>
            <b>{{ item.name }}</b
            ><small>{{ item.kind }}　{{ new Date(item.created).toLocaleDateString() }}</small>
          </div>
          <button v-if="item.kind !== '动效'" title="带入画布" @click="edit(item)">
            <ArrowUpRight :size="17" />
          </button>
          <button v-if="item.recipe" title="继续编辑光影" @click="resume(item)">
            <SlidersHorizontal :size="16" />
          </button>
          <button title="下载" @click="get(item)"><Download :size="16" /></button>
          <button title="删除" @click="remove(item)"><Trash2 :size="15" /></button>
        </footer>
      </article>
    </div>
    <dialog
      @keydown.left.prevent="step(-1)"
      @keydown.right.prevent="step(1)"
      ref="modal"
      @close="active = undefined"
      @click.self="modal?.close()"
    >
      <template v-if="active"
        ><video
          v-if="active.kind === '动效'"
          :key="active.id"
          :src="active.url"
          loop
          autoplay
          controls
          playsinline
        /><img v-else :src="active.url" alt="本机作品" />
        <footer>
          <b>{{ active.name }}</b
          ><template v-if="shown.length > 1">
            <button class="ml-auto" aria-label="上一件" @click="step(-1)">←</button>
            <small>{{ shown.findIndex((i) => i.id === active?.id) + 1 }} / {{ shown.length }}</small>
            <button aria-label="下一件" @click="step(1)">→</button></template
          >
          <button @click="get(active)">下载</button><button @click="modal?.close()">关闭</button>
        </footer></template
      >
    </dialog>
  </section>
</template>
<style scoped>
.shelf {
  padding: 24px;
  overflow: auto;
  flex: 1;
  font-size: 13px;
}
header,
footer {
  display: flex;
  gap: 8px;
  align-items: center;
}
header {
  flex-wrap: wrap;
  margin-bottom: 20px;
}
header span,
small {
  font-size: 12px;
  color: #a4a4b9;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: 18px;
}
article,
dialog {
  background: #151620;
  color: #fff;
  border-radius: 18px;
  border: 1px solid #ffffff14;
  overflow: hidden;
}
button {
  padding: 9px 10px;
  border-radius: 9px;
}
button:hover,
button[aria-pressed='true'] {
  background: #ffffff15;
}
.cover {
  display: block;
  width: 100%;
  padding: 0;
  aspect-ratio: 1.45;
  overflow: hidden;
}
.cover > * {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: 0.4s;
}
.cover:hover > * {
  transform: scale(1.035);
}
footer {
  padding: 12px;
  gap: 3px;
}
footer div {
  min-width: 0;
  flex: 1;
}
b {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
dialog {
  margin: auto;
  max-width: 94vw;
  max-height: 96dvh;
}
dialog::backdrop {
  background: #040510e0;
}
dialog img,
dialog video {
  max-width: 92vw;
  max-height: 78dvh;
}
</style>
