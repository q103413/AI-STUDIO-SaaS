<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { StudioScene } from './scene';

const props=defineProps<{transparent?:boolean}>()
const emit = defineEmits<{
  ready: [studio: StudioScene];
  interact: [];
  unavailable: [];
}>();
const surface = ref<HTMLElement>();
let scene: StudioScene | undefined;
onMounted(() => {
  try {
    scene = new StudioScene(surface.value!, () => emit('interact'),props.transparent);
  } catch (error) {
    console.error(error);
    emit('unavailable');
    return;
  }
  emit('ready', scene);
});
onBeforeUnmount(() => scene?.dispose());
</script>

<template>
  <div ref="surface" class="stage-surface" aria-label="3D 模型预览，拖动旋转，滚轮或双指缩放" />
</template>

<style scoped>
.stage-surface {
  position: absolute;
  inset: 0;
  cursor: grab;
  overflow: hidden;
}
.stage-surface:active {
  cursor: grabbing;
}
.stage-surface :deep(canvas) {
  display: block;
  outline: none;
}
</style>
