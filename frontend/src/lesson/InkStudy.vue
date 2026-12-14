<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { sobel } from './signal'
const canvas = ref<HTMLCanvasElement>()
const threshold = ref(65), split = ref(50), failed = ref(false)
let edges: Float32Array | undefined
function paint() {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx || !edges) return
  const copy = ctx.createImageData(960, 480)
  for (let i = 0; i < edges.length; i++) {
    const tone = Math.min(1, Math.max(0, (edges[i] - threshold.value) / 112))
    copy.data[i*4] = 246 - 215*tone
    copy.data[i*4+1] = 242 - 196*tone
    copy.data[i*4+2] = 230 - 192*tone
    copy.data[i*4+3] = 255
  }
  ctx.putImageData(copy, 0, 0)
}
onMounted(async () => {
  try {
    const img = new Image()
    img.src = '/images/confucius-study.webp'
    await img.decode()
    const ctx = canvas.value?.getContext('2d')
    if (!ctx) return
    ctx.drawImage(img, 0, 0, 960, 480)
    edges = sobel(ctx.getImageData(0, 0, 960, 480).data, 960, 480)
    paint()
  } catch { failed.value = true }
})
watch(threshold, paint)
</script>
<template>
  <section class="ink-study">
    <h3>从设色到墨线</h3>
    <p>将画卷转成灰度图，用 Sobel 算子计算相邻像素的亮度变化。提高阈值，观察远山和松针哪些先消失。</p>
    <p v-if="failed" role="alert">画卷加载失败，请刷新后再试。</p>
    <div class="print">
      <canvas ref="canvas" width="960" height="480" :style="{clipPath: 'inset(0 0 0 ' + split + '%)'}" aria-label="右侧为提取的画卷轮廓"></canvas>
      <input v-model.number="split" type="range" aria-label="原图与墨线分界" />
    </div>
    <label>边缘阈值 <input v-model.number="threshold" type="range" min="0" max="350" /> {{ threshold }}</label>
  </section>
</template>
