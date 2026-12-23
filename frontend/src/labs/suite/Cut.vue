<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import {
  Play,
  Pause,
  Upload,
  Download,
  Film,
  Captions,
  Trash2,
  ArrowLeft,
  ArrowRight,
} from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { useDirectorStore } from '@/stores/director';
import { frameStill } from '@/data/directorDefs';
import { encodeLoop } from '../encode';
import { briefs } from './catalog';
import { download, file, lines } from './media';
import { locate, timeline, camera, type Clip } from './timeline';
const ui = useUiStore(),
  director = useDirectorStore(),
  drama = ui.lab === 'drama';
const brief = briefs[ui.briefIndex] || briefs[1];
const story = ref<string>(brief[4]),
  cast = ref<string>(brief[5]),
  setting = ref(ui.briefIndex === 5 ? '竹林' : ui.briefIndex === 2 ? '护肤产品' : '云海');
const clips = ref<Clip[]>([]),
  canvas = ref<HTMLCanvasElement>(),
  pos = ref(0),
  playing = ref(false),
  portrait = ref(false),
  show = ref(true),
  progress = ref(-1),
  loading = ref(false);
const film = timeline();
let nextId = 0,
  drag = -1,
  raf = 0,
  base = 0,
  alive = true,
  cancel = false;
const total = computed(() => clips.value.reduce((n, c) => n + c.duration, 0));
const index = computed(() => locate(clips.value, pos.value).i);
const active = computed(() => clips.value[index.value]);
const video = computed(() => {
  const m = active.value && film.sources.get(active.value.src);
  return m instanceof HTMLVideoElement ? m : null;
});
function stop() {
  cancelAnimationFrame(raf);
  playing.value = false;
}
function redraw() {
  if (canvas.value && progress.value < 0)
    void film.paint(canvas.value.getContext('2d')!, clips.value, pos.value, show.value);
}
function seek(t: number) {
  stop();
  pos.value = Math.max(0, Math.min(t, total.value));
  redraw();
}
function select(i: number) {
  seek(clips.value.slice(0, i).reduce((n, c) => n + c.duration, 0));
}
function tick() {
  const t = (performance.now() - base) / 1000;
  pos.value = Math.min(t, total.value);
  redraw();
  if (t >= total.value) stop();
  else raf = requestAnimationFrame(tick);
}
function play() {
  if (playing.value) return stop();
  if (pos.value >= total.value) pos.value = 0;
  base = performance.now() - pos.value * 1000;
  playing.value = true;
  tick();
}
function make(src: string, text: string, i: number): Clip {
  return {
    id: ++nextId,
    src,
    text,
    duration: 3,
    offset: 0,
    video: false,
    transition: 1,
    grade: 0,
    motion: (i % 3) + 1,
  };
}
async function assemble(fromDirector = false) {
  stop();
  if (fromDirector) portrait.value = director.ratio === '9:16';
  const parts = lines(story.value);
  if (!fromDirector && !parts.length) return ui.info('请输入故事或旁白');
  const rows = fromDirector
    ? director.shots.map((s, i) => ({
        ...make(frameStill(director.brief, i), s.narration || s.title, i),
        duration: Math.max(0.5, Math.min(15, s.duration)),
        motion: Math.max(0, camera.indexOf(s.camera)),
      }))
    : parts.slice(0, 12).map((s, i) => make(frameStill(setting.value, i), s, i));
  if (!rows.length) return;
  loading.value = true;
  try {
    await Promise.all([...new Set(rows.map((s) => s.src))].map((src) => film.load(src)));
    clips.value = rows;
    await nextTick();
    seek(0);
    if (!fromDirector && parts.length > 12) ui.info('已取前 12 句，可缩短故事后重新分镜');
  } catch (e) {
    ui.err('示例素材加载失败', String(e));
  } finally {
    loading.value = false;
  }
}
async function endFrame(e: Event) {
  const f = file(e);
  if (!f) return;
  stop();
  const i = index.value,
    clip = active.value;
  loading.value = true;
  try {
    const src = film.object(f);
    await film.load(src);
    clip.end = src;
    select(i);
    seek(pos.value + clip.duration * 0.9);
  } catch (e) {
    ui.err('无法读取尾帧', String(e));
  } finally {
    loading.value = false;
  }
}
async function upload(e: Event, replace = false) {
  const f = file(e);
  if (!f) return;
  const src = film.object(f),
    isVideo = f.type.startsWith('video/');
  stop();
  loading.value = true;
  try {
    const m = await film.load(src, isVideo);
    const i = replace ? index.value : clips.value.length;
    const shot = make(src, replace ? active.value.text : f.name.replace(/\.[^.]+$/, '').slice(0, 22), i);
    if (m instanceof HTMLVideoElement) {
      shot.video = true;
      shot.motion = 0;
      shot.duration = Math.min(6, m.duration);
      m.addEventListener('seeked', () => {
        if (!playing.value && alive && progress.value < 0) redraw();
      });
    }
    if (replace && !active.value.video && !isVideo) {
      Object.assign(shot, { ...active.value, src, id: shot.id });
    }
    clips.value.splice(i, replace ? 1 : 0, shot);
    select(i);
  } catch (err) {
    ui.err('媒体无法导入', String(err));
  } finally {
    loading.value = false;
  }
}
function move(from: number, to: number) {
  if (from < 0 || from >= clips.value.length || to < 0 || to >= clips.value.length) return;
  const [v] = clips.value.splice(from, 1);
  clips.value.splice(to, 0, v);
  select(to);
  drag = -1;
}
function remove() {
  const i = index.value;
  clips.value.splice(i, 1);
  select(Math.min(i, clips.value.length - 1));
}
function timing(prop: 'duration' | 'offset', e: Event) {
  const i = index.value;
  active.value[prop] = Number((e.target as HTMLInputElement).value);
  select(i);
}
function direct() {
  director.brief = [cast.value, setting.value, ...clips.value.map((c) => c.text)].join('。');
  director.ratio = portrait.value ? '9:16' : '16:9';
  ui.goDirector();
}
async function save() {
  stop();
  cancel = false;
  progress.value = 0;
  const surface = canvas.value!,
    context = surface.getContext('2d')!;
  try {
    const url = await encodeLoop(
      surface,
      total.value,
      (t) => film.paint(context, clips.value, t * total.value, show.value, true),
      { cancelled: () => cancel || !alive, progress: (n) => (progress.value = n) },
    );
    if (alive && !cancel) download(url, 'studio-edit.webm');
    else URL.revokeObjectURL(url);
  } catch (e) {
    if (alive && !cancel) ui.err('导出失败', String(e));
  } finally {
    progress.value = -1;
    if (alive) redraw();
  }
}
watch([clips, portrait, show], redraw, { deep: true, flush: 'post' });
onMounted(() => assemble(ui.briefIndex === -2 && !!director.shots.length));
onBeforeUnmount(() => {
  alive = false;
  stop();
  film.dispose();
});
</script>
<template>
  <div v-if="progress >= 0" class="row spread panel">
    <span>正在编码 {{ Math.round(progress * 100) }}%</span><button @click="cancel = true">取消导出</button>
  </div>
  <div :inert="progress >= 0 || loading">
    <div class="layout">
      <aside class="panel">
        <h2>{{ drama ? '01　故事与角色' : '一键成片' }}</h2>
        <textarea aria-label="故事文案" v-model="story" maxlength="800" rows="5" />
        <label v-if="drama">角色设定<input v-model="cast" maxlength="80" /></label>
        <label
          >场景素材<select v-model="setting">
            <option v-for="v in ['云海', '竹林', '护肤产品', '城市夜景']">{{ v }}</option>
          </select></label
        >
        <button @click="assemble()">{{ drama ? '按句改编为分镜' : '重新分镜配字幕' }}</button>
        <small>本地按句拆分，最多 12 镜。重新分镜会替换当前时间轴。示例画面可逐镜替换。</small>
        <button v-if="director.shots.length" @click="assemble(true)">载入导演台分镜</button>
        <label class="upload"
          ><Upload />追加图片或视频<input type="file" accept="image/*,video/*" @change="upload($event)"
        /></label>
      </aside>
      <section class="panel preview">
        <div class="row spread">
          <h2>{{ drama ? '02　短剧预演' : '成片预览' }}</h2>
          <div class="segments">
            <button v-for="v in [false, true]" :aria-pressed="v === portrait" @click="portrait = v">
              {{ v ? '9:16' : '16:9' }}
            </button>
          </div>
        </div>
        <div class="stage">
          <canvas ref="canvas" :width="portrait ? 540 : 960" :height="portrait ? 960 : 540" />
        </div>
        <div class="row">
          <button class="primary" :disabled="!active" @click="play">
            <component :is="playing ? Pause : Play" />{{ playing ? '暂停' : '播放' }}
          </button>
          <input
            style="flex: 1"
            aria-label="时间轴位置"
            type="range"
            :max="total"
            :value="pos"
            step=".01"
            @input="seek(Number(($event.target as HTMLInputElement).value))"
          />
          <small>{{ pos.toFixed(1) }} / {{ total.toFixed(1) }} s</small>
        </div>
      </section>
      <aside v-if="active" class="panel">
        <div class="row spread">
          <h2>镜头 {{ String(index + 1).padStart(2, '0') }}</h2>
          <div class="row">
            <button aria-label="前移" :disabled="index === 0" @click="move(index, index - 1)">
              <ArrowLeft /></button
            ><button aria-label="后移" :disabled="index === clips.length - 1" @click="move(index, index + 1)">
              <ArrowRight /></button
            ><button aria-label="删除镜头" :disabled="clips.length === 1" @click="remove"><Trash2 /></button>
          </div>
        </div>
        <label>分镜字幕<input v-model="active.text" maxlength="52" @focus="stop" /></label>
        <label v-if="video"
          >素材起点 {{ active.offset.toFixed(1) }} 秒<input
            type="range"
            :value="active.offset"
            min="0"
            :max="video.duration - active.duration"
            step=".1"
            @input="timing('offset', $event)"
        /></label>
        <label
          >时长 {{ active.duration.toFixed(1) }} 秒<input
            type="range"
            :value="active.duration"
            min=".5"
            :max="video ? Math.min(15, video.duration - active.offset) : 15"
            step=".1"
            @input="timing('duration', $event)"
        /></label>
        <div class="row">
          <label style="flex: 1"
            >运镜<select v-model.number="active.motion">
              <option v-for="(v, i) in ['固定', '推近', '拉远', '平移']" :value="i">{{ v }}</option>
            </select></label
          >
          <label style="flex: 1" v-if="index"
            >入场转场<select v-model.number="active.transition">
              <option v-for="(v, i) in ['切换', '叠化', '推入']" :value="i">{{ v }}</option>
            </select></label
          >
          <label style="flex: 1"
            >调色<select v-model.number="active.grade">
              <option v-for="(v, i) in ['原片', '鲜明', '复古', '黑白']" :value="i">{{ v }}</option>
            </select></label
          >
        </div>
        <template v-if="!active.video">
          <button v-if="active.end" @click="active.end = undefined">移除尾帧</button>
          <label v-else class="upload"
            >添加尾帧图 · 叠化<input type="file" accept="image/*" @change="endFrame"
          /></label>
        </template>
        <label class="upload"
          >{{ active.video ? '替换当前镜头' : '替换首帧或改用视频'
          }}<input type="file" accept="image/*,video/*" @change="upload($event, true)"
        /></label>
        <button v-if="drama" @click="direct">带角色与剧本去导演台</button>
        <button class="primary" @click="save"><Download />导出无声 WebM</button>
        <small>仅使用视频画面，字幕随镜头导出。</small>
      </aside>
    </div>
    <section class="panel tracks">
      <div class="row spread">
        <h2><Film />时间轴 · {{ clips.length }} 镜</h2>
        <small>拖动排序 · 选择片段调整</small
        ><button :aria-pressed="show" @click="show = !show">
          <Captions />{{ show ? '隐藏字幕' : '显示字幕' }}
        </button>
      </div>
      <div class="strip">
        <div
          v-for="(clip, i) in clips"
          :key="clip.id"
          :style="{ flexGrow: clip.duration }"
          draggable="true"
          @dragstart="drag = i"
          @dragend="drag = -1"
          @dragover.prevent
          @drop.prevent="move(drag, i)"
        >
          <button :aria-pressed="index === i" @click="select(i)">
            <video v-if="clip.video" :src="clip.src" muted playsinline /><img
              v-else
              :src="clip.src"
              alt=""
              draggable="false"
            /><span>{{ i + 1 }} / {{ +clip.duration.toFixed(1) }} s{{ clip.end ? ' · 双帧' : '' }}</span>
          </button>
          <button v-if="show" class="caption" @click="select(i)">{{ clip.text || '空字幕' }}</button>
          <i
            v-if="index === i"
            :style="{ left: Math.min(100, (locate(clips, pos).local / clip.duration) * 100) + '%' }"
          />
        </div>
      </div>
    </section>
  </div>
</template>
<style scoped>
.tracks {
  margin-top: 14px;
  gap: 10px;
}
.strip {
  display: flex;
  gap: 5px;
  overflow: auto;
  padding: 5px;
}
.strip > div {
  min-width: 115px;
  flex-basis: 0;
  position: relative;
}
.strip button {
  width: 100%;
  position: relative;
  padding: 0;
  overflow: hidden;
  display: block;
  text-align: left;
  cursor: grab;
}
.strip img,
.strip video {
  height: 62px;
  width: 100%;
  object-fit: cover;
  opacity: 0.68;
  pointer-events: none;
}
.strip span {
  position: absolute;
  left: 6px;
  top: 6px;
  background: #10101abc;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  color: white;
}
.strip .caption {
  margin-top: 4px;
  white-space: nowrap;
  text-overflow: ellipsis;
  background: #28495380;
  padding: 0 10px;
  color: #a0ede9;
}
.strip i {
  position: absolute;
  width: 2px;
  background: #fff;
  top: -4px;
  bottom: -4px;
  pointer-events: none;
}
.preview .stage {
  min-height: clamp(230px, 40vh, 510px);
}
.preview canvas {
  max-height: 49vh;
}
</style>
