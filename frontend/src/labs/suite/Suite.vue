<script setup lang="ts">
import { computed, defineAsyncComponent, ref } from 'vue';
import { ChevronLeft, Presentation, Palette, ArrowUpRight } from 'lucide-vue-next';
import { useUiStore } from '@/stores/ui';
import { labs, briefs, tour } from './catalog';
import './suite.css';
const Host = defineAsyncComponent(() => import('./Host.vue'));
const Cut = defineAsyncComponent(() => import('./Cut.vue'));
const Photo = defineAsyncComponent(() => import('./Photo.vue'));
const Arena = defineAsyncComponent(() => import('./Arena.vue'));
const Tour = defineAsyncComponent(() => import('./Tour.vue'));
const ui = useUiStore();
const lab = computed(() => labs.find((l) => l.id === ui.lab));
const teal = ref(false);
try {
  teal.value = localStorage.getItem('studio-hue') === 'teal';
} catch {}
function theme() {
  teal.value = !teal.value;
  try {
    localStorage.setItem('studio-hue', teal.value ? 'teal' : 'violet');
  } catch {
    ui.info('仅本次有效');
  }
}
</script>
<template>
  <div class="suite" :class="{ teal }">
    <Tour v-if="ui.lab === 'tour'" />
    <template v-else>
      <header class="suite-head">
        <button @click="ui.goHome()" aria-label="返回首页"><ChevronLeft /> AI Studio</button>
        <div class="suite-tabs">
          <button
            v-for="item in labs"
            :key="item.id"
            :aria-pressed="item.id === ui.lab"
            @click="ui.openLab(item.id)"
          >
            <component :is="item.icon" />{{ item.name }}
          </button>
        </div>
        <div class="row">
          <button @click="theme" aria-label="切换工作区主题" title="切换工作区主题"><Palette /></button
          ><button
            @click="
              tour();
              ui.openLab('tour');
            "
          >
            <Presentation />演示模式
          </button>
        </div>
      </header>
      <main :key="ui.lab + ui.briefIndex">
        <div class="suite-title">
          <component :is="lab?.icon" />
          <h1>{{ lab?.name }}</h1>
          <small>{{
            ui.briefIndex >= 0 ? briefs[ui.briefIndex][0] + ' / ' + briefs[ui.briefIndex][1] : lab?.sub
          }}</small>
        </div>
        <Suspense>
          <template #default>
            <div>
              <Host v-if="ui.lab === 'host'" />
              <Cut v-else-if="ui.lab === 'cut' || ui.lab === 'drama'" />
              <Photo v-else-if="ui.lab === 'photo'" />
              <Arena v-else-if="ui.lab === 'arena'" />
              <div class="industries" v-else>
                <button
                  v-for="([industry, title, id, src], i) in briefs"
                  :key="industry"
                  @click="ui.openLab(id, i)"
                >
                  <img :src="src" alt="" /><span>{{ industry }}</span>
                  <h2>{{ title }}</h2>
                  <small>{{ labs.find((x) => x.id === id)?.name }} <ArrowUpRight /></small>
                </button>
              </div></div
          ></template>
          <template #fallback><div class="suite-loading">加载工作区…</div></template>
        </Suspense>
      </main></template
    >
  </div>
</template>
