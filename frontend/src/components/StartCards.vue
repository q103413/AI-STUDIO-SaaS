<script setup lang="ts">
defineProps<{ title: string; note: string; entries: { name: string; src: string; caption: string }[] }>();
defineEmits<{ select: [index: number] }>();
</script>

<template>
  <section class="starters">
    <h2>{{ title }}</h2>
    <p>{{ note }}</p>
    <div class="tiles">
      <button v-for="(entry, i) in entries" :key="entry.name" type="button" @click="$emit('select', i)">
        <img :src="entry.src" alt="" />
        <span>0{{ i + 1 }} &nbsp; / &nbsp; {{ entry.caption }}</span>
        <strong>{{ entry.name }} <i aria-hidden="true">↗</i></strong>
      </button>
    </div>
    <slot />
  </section>
</template>
<style scoped>
.starters {
  width: min(870px, 100%);
  margin: auto;
  container-type: inline-size;
  text-align: left;
}
h2 {
  font-size: clamp(20px, 4cqw, 32px);
  font-weight: 680;
  letter-spacing: -0.04em;
}
p {
  font-size: 13px;
  color: #a6abbe;
  line-height: 1.8;
  margin: 8px 0 24px;
}
.tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 18px;
}
button {
  border-radius: 18px;
  overflow: hidden;
  isolation: isolate;
  position: relative;
  min-height: 160px;
  aspect-ratio: 1.03;
  padding: 18px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  box-shadow: 0 0 0 1px #ffffff12;
  color: #fff;
  text-align: left;
}
img,
button:after {
  position: absolute;
  inset: 0;
  height: 100%;
  width: 100%;
  object-fit: cover;
  z-index: -2;
  transition: transform 0.45s ease;
}
button:after {
  content: '';
  z-index: -1;
  background: linear-gradient(#02051694, transparent 40%, #0404131f 55%, #030717e0);
}
button:hover,
button:focus-visible {
  outline: 2px solid #bfb7ff;
  outline-offset: 2px;
}
button:hover img {
  transform: scale(1.06);
}
span {
  font-weight: 550;
  font-size: 11px;
  letter-spacing: 0.06em;
}
strong {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  font-size: clamp(15px, 2.45cqw, 22px);
}
i {
  font-style: normal;
  font-weight: 400;
  font-size: 17px;
}
@container (max-width:540px) {
  .tiles {
    grid-template-columns: 1fr;
    gap: 10px;
  }
  button {
    min-height: 98px;
    aspect-ratio: auto;
    padding: 12px 18px;
  }
  p {
    margin-bottom: 14px;
  }
}
</style>
