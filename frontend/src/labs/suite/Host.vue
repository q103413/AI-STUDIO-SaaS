<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { Pause, Play, Upload, Download, AudioLines } from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { present, voices, script } from './presenter';
import { download, lines, picture, file } from './media';
import { briefs } from './catalog';
const ui = useUiStore();
const copy = ref<string>(briefs[ui.briefIndex]?.[4] ?? script),
  role = ref(ui.briefIndex === 4 ? 2 : 0),
  mood = ref(0),
  cloth = ref('#716bea'),
  room = ref(0),
  move = ref(1),
  vertical = ref(false);
const canvas = ref<HTMLCanvasElement>(),
  playing = ref(false),
  saving = ref(false),
  pos = ref(0),
  recordName = ref(''),
  portrait = ref<HTMLImageElement>();
const custom = ref<AudioBuffer>(),
  sample = ref<AudioBuffer>();
const buffer = computed(() => custom.value || (copy.value === script ? sample.value : null));
const sentences = computed(() => lines(copy.value));
const length = computed(() => buffer.value?.duration || Math.max(3, copy.value.length / 4));
let ctx: AudioContext,
  raf = 0,
  start = 0,
  player: AudioBufferSourceNode | undefined,
  recorder: MediaRecorder | undefined,
  alive = true;
function render() {
  if (!canvas.value) return;
  const t = pos.value;
  const sound = buffer.value;
  const data = sound?.getChannelData(0);
  let energy = 0;
  if (data && sound) {
    const at = Math.floor(t * sound.sampleRate);
    for (let i = 0; i < 768; i++) energy += (data[at + i] || 0) ** 2;
    energy = Math.min(1, Math.sqrt(energy / 768) * 8);
  } else energy = Math.abs(Math.sin(t * 13)) * 0.65;
  const list = sentences.value;
  const index =
    sound === sample.value && sound
      ? [0, 2.25, 3.52, 4.8, 6.62, 7.38, 8.52].filter((k) => k <= t).length - 1
      : Math.floor((t / length.value) * list.length);
  present(
    canvas.value.getContext('2d')!,
    t,
    energy,
    list[Math.min(list.length - 1, index)] || '',
    role.value,
    cloth.value,
    mood.value,
    move.value,
    room.value,
    portrait.value,
  );
}
function stop() {
  cancelAnimationFrame(raf);
  playing.value = false;
  player?.stop();
  player = undefined;
  if (recorder?.state === 'recording') recorder.stop();
}
function tick() {
  pos.value = Math.min(ctx.currentTime - start, length.value);
  render();
  if (pos.value >= length.value) stop();
  else raf = requestAnimationFrame(tick);
}
async function play(save = false) {
  if (playing.value) {
    stop();
    if (!save) return;
  }
  if (!copy.value.trim()) return ui.info('请填写播报文案');
  if (pos.value >= length.value || save) pos.value = 0;
  try {
    await ctx.resume();
    if (!alive) return;
    const sound = buffer.value;
    if (sound) {
      player = ctx.createBufferSource();
      player.buffer = sound;
      player.connect(ctx.destination);
    }
    if (save) {
      if (!window.MediaRecorder || !MediaRecorder.isTypeSupported('video/webm'))
        throw Error('请使用支持 WebM 录制的浏览器');
      const stream = canvas.value!.captureStream(30);
      if (player) {
        const node = ctx.createMediaStreamDestination();
        player.connect(node);
        stream.addTrack(node.stream.getAudioTracks()[0]);
      }
      const chunks: Blob[] = [];
      recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        saving.value = false;
        if (alive && pos.value >= length.value && chunks.length)
          download(URL.createObjectURL(new Blob(chunks, { type: 'video/webm' })), 'studio-presenter.webm');
      };
      recorder.onerror = () => {
        stop();
        ui.err('浏览器录制失败');
      };
      recorder.start();
      saving.value = true;
    }
    start = ctx.currentTime - pos.value;
    player?.start(0, pos.value);
    playing.value = true;
    tick();
  } catch (e) {
    stop();
    ui.err('无法播放或录制', (e as Error).message);
  }
}
async function upload(e: Event, photo = false) {
  const f = file(e);
  if (!f) return;
  stop();
  pos.value = 0;
  try {
    if (photo) {
      const src = URL.createObjectURL(f);
      try {
        portrait.value = await picture(src);
      } finally {
        URL.revokeObjectURL(src);
      }
    } else {
      const decoded = await ctx.decodeAudioData(await f.arrayBuffer());
      if (decoded.duration > 90) throw Error('请使用 90 秒以内的录音');
      custom.value = decoded;
      recordName.value = f.name;
    }
  } catch (err) {
    ui.err('导入失败', (err as Error).message);
  }
}
watch([copy, custom], () => {
  stop();
  pos.value = 0;
  render();
});
watch([role, mood, move, cloth, vertical, room, portrait], render, { flush: 'post' });
onMounted(async () => {
  render();
  try {
    ctx = new AudioContext();
    const res = await fetch('/studio-host.wav');
    if (!res.ok) throw Error('旁白文件不可用');
    const decoded = await ctx.decodeAudioData(await res.arrayBuffer());
    if (alive) {
      if (playing.value && !custom.value && copy.value === script) stop();
      sample.value = decoded;
      render();
    }
  } catch (e) {
    if (alive) ui.err('加载示例声音失败', (e as Error).message);
  }
});
onBeforeUnmount(() => {
  alive = false;
  stop();
  void ctx?.close();
});
</script>
<template>
  <div class="layout" :class="{ recording: saving }">
    <aside class="panel" :inert="saving">
      <h2>主播形象</h2>
      <div class="hosts">
        <button
          v-for="(name, i) in voices"
          :key="name"
          :aria-pressed="i === role && !portrait"
          @click="
            portrait = undefined;
            role = i;
            room = i;
            cloth = ['#716bea', '#b44d52', '#1d908e'][i];
          "
        >
          <canvas
            width="150"
            height="150"
            :ref="
              (el) => {
                if (el)
                  present(
                    (el as HTMLCanvasElement).getContext('2d')!,
                    0,
                    0,
                    '',
                    i,
                    ['#716bea', '#b44d52', '#1d908e'][i],
                    0,
                    1,
                    i,
                  );
              }
            "
          />{{ name }}
        </button>
      </div>
      <label class="upload"
        ><Upload />导入静态肖像<input type="file" accept="image/*" @change="upload($event, true)"
      /></label>
      <small v-if="portrait">照片模式保留原图，只叠加字幕与配音。选择内置角色可恢复口型动画。</small>
      <template v-else>
        <div class="field">
          服装颜色
          <div class="row">
            <button
              v-for="col in ['#716bea', '#e25e4d', '#1d908e', '#c99032']"
              :style="{ background: col }"
              :aria-pressed="cloth === col"
              :aria-label="col"
              @click="cloth = col"
            /><input aria-label="自选颜色" type="color" v-model="cloth" />
          </div>
        </div>
        <div class="field">
          直播间
          <div class="segments">
            <button
              v-for="(name, i) in ['星夜', '极光', '暮色']"
              :aria-pressed="room === i"
              @click="room = i"
            >
              {{ name }}
            </button>
          </div>
        </div>
        <div class="field">
          表情
          <div class="segments">
            <button
              v-for="(name, i) in ['微笑', '专注', '开心']"
              :aria-pressed="mood === i"
              @click="mood = i"
            >
              {{ name }}
            </button>
          </div>
        </div>
        <label>动作幅度<input type="range" min="0" max="3" step=".1" v-model.number="move" /></label>
      </template>
    </aside>
    <section class="panel preview">
      <div class="row spread">
        <h2>播报预览</h2>
        <div class="segments" :inert="saving">
          <button v-for="v in [false, true]" :aria-pressed="v === vertical" @click="vertical = v">
            {{ v ? '9:16' : '16:9' }}
          </button>
        </div>
      </div>
      <div class="stage">
        <canvas ref="canvas" :width="vertical ? 720 : 1280" :height="vertical ? 1280 : 720" />
      </div>
      <div class="row">
        <button class="primary" @click="play()">
          <component :is="playing ? Pause : Play" />{{ saving ? '取消导出' : playing ? '暂停' : '播放' }}
        </button>
        <input
          aria-label="播报位置"
          style="flex: 1"
          :disabled="saving"
          type="range"
          min="0"
          :max="length"
          step=".01"
          v-model.number="pos"
          @input="
            stop();
            render();
          "
        />
        <small>{{ pos.toFixed(1) }} / {{ length.toFixed(1) }} s</small>
      </div>
    </section>
    <aside class="panel" :inert="saving">
      <h2><AudioLines />播报文案</h2>
      <textarea v-model="copy" rows="7" maxlength="300" aria-label="播报文案" />
      <small
        >{{ copy.length }} / 300　{{
          custom
            ? recordName
            : buffer
              ? '中文示例旁白 · 10 秒'
              : copy === script
                ? '载入旁白中'
                : '无声字幕预演'
        }}</small
      >
      <label class="upload"
        ><Upload />导入录音<input type="file" accept="audio/*" @change="upload($event)"
      /></label>
      <button
        @click="
          custom = undefined;
          copy = script;
        "
      >
        恢复示例旁白
      </button>
      <small>内置角色按录音音量开合口型。修改文案后请导入匹配的录音，字幕按句均分时长。</small>
      <button class="primary" :disabled="!copy.trim() || (!buffer && copy === script)" @click="play(true)">
        <Download />导出{{ buffer ? '有声' : '无声' }} WebM
      </button>
      <small>实时录制，请保持此页在前台。</small>
    </aside>
  </div>
</template>
<style scoped>
.hosts {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
}
.hosts button {
  flex-direction: column;
  padding: 4px;
}
.hosts canvas {
  width: 100%;
  border-radius: 7px;
}
</style>
