<script setup lang="ts">
import { ref, computed } from 'vue';
import { PanelsTopLeft, ArrowUpRight, ChevronLeft, ChevronRight, Aperture } from 'lucide-vue-next';
defineProps<{ cover?: boolean }>();
defineEmits<{ (e: 'board', src: string): void; (e: 'choose', id: string): void }>();
const src = (id: string) =>
  ['sky', 'eclipse'].includes(id) ? '/heroes/' + id + '.webp' : '/heroes/' + id + '.jpg';
const films = [
  ['eclipse', '赤日远征', '科幻影像', '在最后一束光消失前，启程去下一颗星球。', 'comic-5'],
  ['sky', '云海来信', '奇幻绘境', '在云层的尽头，遇见另一片海。', 'comic-4'],
  ['comic', '竹影惊鸿', '武侠分镜', '竹林深处，一道刀光划开雨幕。', 'comic-2'],
  ['guochao', '云上造物', '东方美学', '让齿轮与祥云在一幅画里相遇。', 'guochao-2'],
  ['portrait', '窗边的光', '人像摄影', '柔和的侧光，留住一个安静的午后。', 'portrait-1'],
  ['music', '声波入梦', '音乐视觉', '把节拍写成光轨，勾勒声音的形状。', 'music-2'],
  ['pet', '日光小憩', '萌宠写真', '用温暖的自然光捕捉毛茸茸的日常。', 'pet-1'],
];
const index = ref(0);
const film = computed(() => films[index.value]);
function shift(n: number) {
  index.value = (index.value + n + films.length) % films.length;
}
</script>
<template>
  <section
    class="reel"
    :class="{ cover, eclipse: film[0] === 'eclipse' }"
    aria-label="精选创作"
    @keydown.left="shift(-1)"
    @keydown.right="shift(1)"
  >
    <img
      :key="film[0]"
      class="art"
      :class="{ sky: film[0] === 'sky' }"
      :src="src(film[0])"
      :alt="film[1]"
      fetchpriority="high"
    />
    <div v-if="cover" class="wordmark"><Aperture :size="34" />AI Studio</div>
    <div class="caption" aria-live="polite">
      <small><i /> {{ film[2] }}　/　STUDIO SELECTS</small>
      <h1>{{ film[1] }}</h1>
      <p>{{ film[3] }}</p>
      <div class="actions">
        <button v-if="!cover" class="try" @click="$emit('choose', film[4])">
          使用同款模板 <ArrowUpRight :size="17" />
        </button>
        <button class="try board-link" @click="$emit('board', src(film[0]))">
          <PanelsTopLeft :size="16" /> {{ cover ? '免登录制作拼贴' : '制作灵感拼贴' }}
        </button>
      </div>
    </div>
    <div class="controls">
      <div class="frames">
        <button
          v-for="(f, i) in films"
          :key="f[0]"
          :aria-pressed="index === i"
          :aria-label="f[1]"
          @click="index = i"
        >
          <img :src="src(f[0])" alt="" />
        </button>
      </div>
      <span
        >0{{ index + 1 }} <em>/ 0{{ films.length }}</em></span
      >
      <button class="step" aria-label="上一幅" @click="shift(-1)"><ChevronLeft :size="18" /></button>
      <button class="step" aria-label="下一幅" @click="shift(1)"><ChevronRight :size="18" /></button>
    </div>
  </section>
</template>
<style scoped>
.reel {
  position: relative;
  isolation: isolate;
  background: #10151b;
  overflow: hidden;
  color: white;
  display: flex;
  flex-direction: column;
  justify-content: center;
  border-radius: 22px;
  height: clamp(308px, 26vw, 412px);
  padding: 0 4%;
  box-shadow: inset 0 0 0 1px #ffffff18;
}
.art,
.reel:after {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 72% 28%;
  z-index: -2;
}
.art {
  animation: appear 0.55s ease;
}
@keyframes appear {
  from {
    opacity: 0.4;
    transform: scale(1.035);
  }
}
.reel:after {
  content: '';
  z-index: -1;
  background:
    linear-gradient(90deg, #080c15e8, transparent 72%), linear-gradient(0deg, #080b1455, transparent 50%);
}
.caption small {
  font: 600 11px system-ui;
  letter-spacing: 2px;
  display: flex;
  align-items: center;
  gap: 10px;
  color: #deedf2;
}
.caption i {
  width: 22px;
  height: 2px;
  background: #beafff;
}
h1 {
  font:
    700 clamp(42px, 4vw, 70px) / 1.3 'STKaiti',
    'KaiTi',
    serif;
  letter-spacing: 0.08em;
  margin: 16px 0 8px;
}
p {
  font-size: 14px;
  color: #eef1f7d4;
  letter-spacing: 1px;
}
.try {
  margin-top: 28px;
  background: white;
  color: #121421;
  font-size: 13px;
  font-weight: 600;
  border-radius: 12px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 19px;
}
.try:hover {
  background: #ded7ff;
}
.controls,
.frames,
.wordmark {
  display: flex;
  align-items: center;
  gap: 8px;
}
.controls {
  position: absolute;
  right: 3%;
  bottom: 24px;
}
.frames button {
  border-radius: 8px;
  border: 2px solid transparent;
  opacity: 0.66;
  overflow: hidden;
}
.frames img {
  width: 54px;
  height: 36px;
  object-fit: cover;
  object-position: 72%;
}
.frames button[aria-pressed='true'],
.frames button:hover {
  border-color: white;
  opacity: 1;
}
.step {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border: 1px solid #fff5;
  background: #13142266;
  border-radius: 50%;
}
.step:hover {
  background: #ffffff30;
}
.controls span {
  margin: 0 8px;
  font: 13px monospace;
  text-shadow: 0 1px 5px black;
}
em {
  font-style: normal;
  opacity: 0.68;
}
.cover {
  min-height: 100dvh;
  height: auto;
  border-radius: 0;
  justify-content: flex-end;
  padding: 54px 6%;
}
.cover .art {
  object-position: 72% 44%;
}
.cover:after {
  background: linear-gradient(0deg, #070b13fa, #070b1380 28%, transparent 62%, #06151e5c);
}
.cover .controls {
  position: static;
  margin-top: 38px;
}
.cover .controls span {
  margin-left: auto;
}
.wordmark {
  position: absolute;
  top: 42px;
  font-size: 24px;
  font-weight: 650;
  letter-spacing: -1px;
}
@media (max-width: 950px) {
  .cover {
    min-height: 340px;
    padding: 24px 6%;
  }
  .wordmark {
    top: 20px;
    font-size: 19px;
  }
  .cover .controls {
    margin-top: 20px;
  }
  .reel:not(.cover) .frames {
    display: none;
  }
}
@media (max-width: 600px) {
  .controls span {
    display: none;
  }
  .cover .frames {
    margin-right: auto;
  }
  .frames img {
    width: 39px;
    height: 30px;
  }
  .frames {
    gap: 3px;
  }
  .reel:not(.cover) {
    padding: 0 6%;
    justify-content: flex-end;
    padding-bottom: 24px;
    height: 320px;
  }
  .reel:after {
    background: linear-gradient(0deg, #080c15ef, transparent 95%);
  }
  h1 {
    font-size: 36px;
    margin: 10px 0 4px;
  }
  .try {
    margin-top: 16px;
  }
  p {
    font-size: 12px;
  }
  .art {
    object-position: 78%;
  }
}
@media (prefers-reduced-motion: reduce) {
  .art {
    animation: none;
  }
}

.reel .art.sky {
  object-position: 55% 44%;
}
.cover .art.sky {
  object-position: 55% 50%;
}
.reel:not(.cover) .art.sky {
  object-position: 50% 62%;
}
@media (min-width: 951px) {
  .reel:not(.cover) .frames {
    flex-direction: column;
  }
  .reel:not(.cover) .controls {
    bottom: 22px;
  }
  .reel:not(.cover) .frames {
    position: absolute;
    right: 1px;
    bottom: 48px;
    gap: 5px;
  }
  .reel:not(.cover) .frames img {
    width: 48px;
    height: clamp(26px, 2.3vw, 36px);
  }
}
@media (max-width: 600px) {
  .reel:not(.cover) .art.sky {
    object-position: 59% 50%;
  }
}
@media (max-width: 600px) {
  .cover .frames img {
    width: 30px;
  }
  .cover .controls {
    gap: 5px;
  }
  .cover .wordmark {
    top: 14px;
  }
  .cover .caption p {
    display: none;
  }
  .cover .art.sky {
    object-position: 60% 38%;
  }
}
@media (min-width: 951px) and (max-width: 1170px) {
  .cover .frames img {
    width: 40px;
  }
}
.eclipse .art {
  object-position: 66% 44%;
}
.eclipse:after {
  background:
    linear-gradient(90deg, #0b070669, transparent 66%), linear-gradient(0deg, #14050155, transparent 50%);
}
.eclipse .caption i {
  background: #ff7547;
}
.eclipse .caption small {
  color: #ffc8ae;
}
.eclipse h1 {
  font: 750 clamp(46px, 4.65vw, 86px) / 1.18 system-ui;
  letter-spacing: 0.06em;
}
.actions {
  display: flex;
  gap: 12px;
}
.try.board-link {
  background: #19161580;
  color: white;
  border: 1px solid #ffffff49;
}
.try.board-link:hover {
  background: #ffffff30;
}
.cover .board-link {
  margin-top: 16px;
  padding: 9px 14px;
}
.cover.eclipse:after,
.cover:after {
  background: linear-gradient(0deg, #080609ec, transparent 64%, #100a0a33);
}
@media (min-width: 951px) {
  .reel:not(.cover) {
    height: clamp(350px, 28vw, 465px);
  }
  .reel:not(.cover) .frames img {
    height: clamp(26px, 2vw, 34px);
  }
  .reel:not(.cover) .frames {
    gap: 4px;
  }
}
@media (max-width: 950px) {
  .cover .actions {
    display: none;
  }
  .eclipse h1 {
    font-size: 40px;
  }
  .reel:not(.cover) .try {
    padding: 10px 12px;
    font-size: 12px;
  }
}
@media (max-width: 600px) {
  .reel:not(.cover) .board-link {
    display: none;
  }
  .reel.eclipse:after {
    background: linear-gradient(0deg, #090709ee, transparent 82%);
  }
  .reel.eclipse .art {
    object-position: 69% 35%;
  }
  .eclipse h1 {
    font-size: 34px;
  }
  .reel:not(.cover) .controls {
    bottom: 26px;
  }
  .cover .frames img {
    width: 26px;
  }
}
</style>
