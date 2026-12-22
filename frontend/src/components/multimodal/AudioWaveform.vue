<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ src: string }>()
const canvasRef = ref<HTMLCanvasElement | null>(null)
let audioCtx: AudioContext | null = null
let rafId = 0

function drawWaveform(peaks: number[]) {
  const cv = canvasRef.value
  if (!cv) return
  const dpr = window.devicePixelRatio || 1
  const w = cv.clientWidth
  const h = cv.clientHeight
  cv.width = w * dpr
  cv.height = h * dpr
  const ctx = cv.getContext('2d')
  if (!ctx) return
  ctx.scale(dpr, dpr)
  ctx.clearRect(0, 0, w, h)

  const mid = h / 2
  const step = w / peaks.length
  ctx.fillStyle = 'rgba(139,92,246,0.65)'
  for (let i = 0; i < peaks.length; i++) {
    const amp = Math.max(0.02, peaks[i])
    const bw = Math.max(1, step * 0.7)
    const bh = amp * h * 0.9
    ctx.fillRect(i * step, mid - bh / 2, bw, bh)
  }
}

async function loadRealWaveform() {
  if (!props.src) return
  try {
    const res = await fetch(props.src)
    const buf = await res.arrayBuffer()
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    audioCtx = new AC()
    const decoded = await audioCtx.decodeAudioData(buf)
    const ch = decoded.getChannelData(0)
    // 降采样到 240 个峰值
    const n = 240
    const peaks: number[] = []
    const block = Math.floor(ch.length / n) || 1
    for (let i = 0; i < n; i++) {
      let max = 0
      for (let j = 0; j < block; j++) {
        const v = Math.abs(ch[i * block + j] || 0)
        if (v > max) max = v
      }
      peaks.push(max)
    }
    const mx = Math.max(0.001, ...peaks)
    drawWaveform(peaks.map((p) => p / mx))
  } catch {
    // 解码失败（或未接入态）→ 绘制模拟波形
    drawMock()
  }
}

function drawMock() {
  const n = 240
  const peaks: number[] = []
  for (let i = 0; i < n; i++) {
    peaks.push(0.25 + 0.55 * Math.abs(Math.sin(i * 0.18) * Math.sin(i * 0.07 + 1.3)) + Math.random() * 0.15)
  }
  drawWaveform(peaks)
}

onMounted(() => {
  loadRealWaveform()
})

watch(() => props.src, loadRealWaveform)

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
  audioCtx?.close()
  audioCtx = null
})
</script>

<template>
  <canvas ref="canvasRef" class="w-full h-full"></canvas>
</template>
