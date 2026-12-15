<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import type { StageView } from './scroll/inscription'
import type { createStage } from './scroll/stage'
import Icon from '../Icon.vue'

const props = defineProps<StageView>()
const emit = defineEmits<{ toggle: [] }>()
const canvas = ref<HTMLCanvasElement>()
const failed = ref(false), ready = ref(false), expanded = ref(false)
const controls = { yaw: 0, pitch: 0, zoom: 1, energy: props.energy }
const label = computed(() => props.ink?.label === '原典' ? '论语 · ' + props.ink.chapter
  : props.ink?.label ?? props.chapter)
const words = computed(() => props.ink ? Array.from(props.ink.text).slice(0, props.ink.visible).join('')
  : props.text)
let stage: ReturnType<typeof createStage> | undefined
let drag: { id: number; x: number; y: number } | undefined
function reset() {
  controls.yaw = controls.pitch = 0
  controls.zoom = 1
  stage?.wake()
}
function zoom(delta: number) {
  controls.zoom = Math.max(.68, Math.min(1.65, controls.zoom + delta))
  stage?.wake()
}
function wheel(e: WheelEvent) {
  if (!expanded.value || e.ctrlKey) return
  e.preventDefault()
  zoom(-Math.sign(e.deltaY)*.08)
}
function move(dx: number, dy: number) {
  controls.yaw += dx
  controls.pitch = Math.max(-1.37, Math.min(1.05, controls.pitch+dy))
  stage?.wake()
}
function begin(e: PointerEvent) {
  if (!e.isPrimary || e.button !== 0) return
  canvas.value?.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
}
function rotate(e: PointerEvent) {
  if (!drag || drag.id !== e.pointerId) return
  move((e.clientX-drag.x)*.009, (e.clientY-drag.y)*.007)
  drag.x = e.clientX
  drag.y = e.clientY
}
function end() { drag = undefined }
function enlarge() {
  expanded.value = !expanded.value
  reset()
  canvas.value?.focus({ preventScroll: true })
}
function escape(e: KeyboardEvent) {
  if (!expanded.value) return
  if (e.key === 'Escape') enlarge()
  if (e.key === 'Tab') {
    const last = canvas.value?.parentElement?.querySelector<HTMLButtonElement>('.view-tools button:last-child')
    if (e.shiftKey && document.activeElement === canvas.value) { e.preventDefault(); last?.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); canvas.value?.focus() }
  }
}
function update() {
  stage?.update(props.chapter, props.text, props.range, props.ink)
}
function fallback() {
  stage?.destroy()
  stage = undefined
  expanded.value = false
  ready.value = false
  failed.value = true
}
watch([() => props.chapter, () => props.ink?.label], reset)
watch([() => props.chapter, () => props.range, () => props.ink, () => props.text], update)
watch(() => props.energy, value => { controls.energy = value })
onMounted(async () => {
  window.addEventListener('keydown', escape)
  try {
    if (!canvas.value?.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' })) return fallback()
    const [lib] = await Promise.all([
      import('./scroll/stage'),
      document.fonts.load('72px "Ma Shan Zheng"', '论语孔子').catch(() => []),
    ])
    if (!canvas.value) return
    stage = lib.createStage(canvas.value, controls)
    update()
    ready.value = true
  } catch { fallback() }
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', escape)
  stage?.destroy()
})
</script>
<template>
  <div class="scroll-stage" :class="{ expanded, ready, failed }" :role="expanded ? 'dialog' : 'group'"
    :aria-modal="expanded || undefined" aria-label="竹简赏读">
    <canvas v-if="!failed" ref="canvas" tabindex="0" aria-label="三维竹简。拖动或用方向键旋转，双击或按 Home 键复位"
      :aria-description="label + '　' + words"
      @pointerdown="begin" @pointermove="rotate" @lostpointercapture="end" @pointercancel="end" @wheel="wheel" @dblclick="reset"
      @keydown.left.prevent="move(-.18,0)" @keydown.right.prevent="move(.18,0)"
      @keydown.up.prevent="move(0,-.12)" @keydown.down.prevent="move(0,.12)" @keydown.home.prevent="reset"
      @keydown.space.prevent="playable && !($event as KeyboardEvent).repeat && emit('toggle')" @webglcontextlost="fallback"></canvas>
    <div v-else class="paper-copy"><h2>{{ label }}</h2><p>{{ words }}</p></div>
    <div class="view-tools">
      <slot v-if="!expanded"/>
      <span v-if="!ready && !failed">正在展卷…</span>
      <template v-if="ready">
        <span><Icon name="orbit" :size="21"/>拖动旋转{{ expanded ? ' · 滚轮缩放' : '' }}</span>
        <button v-if="expanded && playable" class="stage-play" title="空格键朗读或停止" @click="emit('toggle')">
          <Icon :name="playing?'stop':'play'" />{{ playing ? '停止' : '朗读' }}
        </button>
        <button v-if="expanded" aria-label="缩小" @click="zoom(-.15)"><Icon name="minus"/></button>
        <button v-if="expanded" aria-label="放大" @click="zoom(.15)"><Icon name="plus"/></button>
        <button aria-label="复位竹简" title="复位竹简" @click="reset"><Icon name="replay" /></button>
        <button :aria-label="expanded?'退出赏卷':'放大赏卷'" :title="expanded?'退出赏卷':'放大赏卷'" @click="enlarge"><Icon :name="expanded?'close':'expand'" /></button>
      </template>
    </div>
  </div>
</template>
