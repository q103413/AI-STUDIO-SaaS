<script setup lang="ts">
import { ArrowUpRight, Rows2, LayoutGrid } from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { labs } from './catalog';
import { ref } from 'vue';
const ui = useUiStore();
const compact = ref(document.documentElement.classList.contains('deck-small'));
function density() {
  compact.value = !compact.value;
  document.documentElement.classList.toggle('deck-small', compact.value);
  try {
    localStorage.setItem('studio-density', compact.value ? 'small' : 'normal');
  } catch {
    ui.info('本次浏览有效');
  }
}
</script>
<template>
  <section class="direct-labs">
    <header>
      <h2>创意工作区</h2>
      <button @click="density" :aria-pressed="compact">
        <component :is="compact ? LayoutGrid : Rows2" :size="15" />{{ compact ? '标准导航' : '紧凑导航' }}
      </button>
    </header>
    <div class="entrances">
      <button
        v-for="l in labs"
        :key="l.id"
        :data-lab="l.id"
        :style="{ '--tint': l.color }"
        @click="ui.openLab(l.id)"
      >
        <img :src="l.cover" alt="" /><span
          ><component :is="l.icon" :size="18" /><ArrowUpRight :size="16"
        /></span>
        <strong>{{ l.name }}</strong
        ><small>{{ l.sub }}</small>
      </button>
    </div>
  </section>
</template>
<style scoped>
.direct-labs {
  margin-top: 24px;
}
header,
header button,
span {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
h2 {
  font-size: 20px;
  font-weight: 700;
  color: white;
}
header button {
  font-size: 13px;
  color: #b8b7ca;
  gap: 6px;
}
.entrances {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 12px;
  margin-top: 13px;
}
.entrances button {
  isolation: isolate;
  position: relative;
  text-align: left;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  overflow: hidden;
  background: #13121c;
  border-radius: 18px;
  border: 1px solid #ffffff20;
  padding: 15px;
  height: clamp(145px, 11.5vw, 192px);
  color: white;
}
img,
button:after {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: -1;
  transition: transform 0.6s;
}
.entrances button:after {
  content: '';
  background:
    linear-gradient(160deg, #07071760, transparent 45%),
    linear-gradient(0deg, #090918 1%, #0a0918cc 28%, transparent 75%);
}
span {
  width: 100%;
  color: #fff;
  margin-bottom: auto;
}
span :first-child {
  box-sizing: content-box;
  padding: 7px;
  background: #141423ca;
  border-radius: 10px;
  color: var(--tint);
}
span :last-child {
  filter: drop-shadow(0 1px 2px black);
}
strong {
  font-size: clamp(16px, 1.25vw, 21px);
  letter-spacing: 0.02em;
}
small {
  font-size: 12px;
  color: #dedde9;
  margin-top: 3px;
}
.entrances button:hover {
  border-color: var(--tint);
}
.entrances button:hover img {
  transform: scale(1.08);
}
@media (max-width: 1130px) {
  .entrances {
    grid-template-columns: repeat(3, 1fr);
  }
}
@media (max-width: 640px) {
  .entrances {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 9px;
  }
  .entrances button {
    height: 138px;
    padding: 11px;
  }
  small {
    font-size: 11px;
  }
}
@media (prefers-reduced-motion: reduce) {
  img {
    transition: none;
  }
}
</style>
