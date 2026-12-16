<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import type { Board } from './practice'
import type { StageView } from './scroll/inscription'
import type { createStage } from './scroll/stage'
import Icon from '../Icon.vue'

const props = defineProps<StageView & { board?: Board; wordMap: number[] }>()
const emit = defineEmits<{ toggle: []; flip: [id: number]; choose: [id: number]; exchange: [from: number, to: number]; exit: [] }>()
const canvas = ref<HTMLCanvasElement>()
const failed = ref(false), ready = ref(false), expanded = ref(false)
const controls = { yaw: 0, pitch: 0, zoom: 1, energy: props.energy }
const label = computed(() => props.ink?.label === '原典' ? '论语 · ' + props.ink.chapter
  : props.ink?.label ?? props.chapter)
const words = computed(() => props.ink ? Array.from(props.ink.text).slice(0, props.ink.visible).join('')
  : props.text)
let stage: ReturnType<typeof createStage> | undefined
let drag: { id: number; x: number; y: number; slip?: number; moved?: boolean } | undefined
const hovered = ref(-1)
const fallbackSlips = ref<HTMLElement>()
const moving = ref(false)
let flipTimer: number | undefined
function face(id: number) {
  const board = props.board
  return board?.faces[id][board.turned.includes(id) ? 1 : 0]
}
const orderText = computed(() => props.board?.order.map(id => face(id)).join('、'))
const activeSlip = computed(() => {
  const board = props.board
  if (!board || hovered.value < 0 || board.solved) return ''
  return '从右数第 ' + (board.order.indexOf(hovered.value) + 1) + ' 片，' + face(hovered.value)
})
function highlight(id: number) {
  hovered.value = id
  stage?.highlight(id)
}
function focusBoard() {
  if (failed.value) fallbackSlips.value?.querySelector('button')?.focus()
  else canvas.value?.focus({ preventScroll: true })
}
defineExpose({focusBoard})
function reset() {
  clearTimeout(flipTimer)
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
  clearTimeout(flipTimer)
  const slip = props.board ? stage?.locate(e.clientX, e.clientY) : undefined
  if (props.board && (slip === undefined || slip < 0)) return
  canvas.value?.setPointerCapture(e.pointerId)
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, slip }
}
function rotate(e: PointerEvent) {
  if (props.board && stage) {
    if (drag?.id === e.pointerId && drag.slip !== undefined) {
      if (Math.hypot(e.clientX-drag.x, e.clientY-drag.y) > 5) drag.moved = true
      if (props.board.mode === 'order' && drag.moved) {
        moving.value = true
        stage.locate(e.clientX, e.clientY, drag.slip)
      }
    } else highlight(stage.locate(e.clientX, e.clientY))
    return
  }
  if (!drag || drag.id !== e.pointerId) return
  if (!drag.moved && Math.hypot(e.clientX-drag.x, e.clientY-drag.y) < 4) return
  drag.moved = true
  move((e.clientX-drag.x)*.009, (e.clientY-drag.y)*.007)
  drag.x = e.clientX
  drag.y = e.clientY
}
function drop(e: PointerEvent) {
  if (drag?.id !== e.pointerId) return
  const id = drag.slip
  if (stage && !props.board && !expanded.value && !drag.moved && props.wordMap.length) {
    const word = props.wordMap[stage.characterAt(e.clientX, e.clientY)]
    // 为双击复位留出时间，拖动整卷不会触发点字翻简。
    if (word !== undefined) flipTimer = window.setTimeout(() => emit('flip', word), 290)
  }
  if (id !== undefined && props.board) {
    if (moving.value) {
      const other = stage?.locate(e.clientX, e.clientY, id) ?? -1
      const rect = canvas.value!.getBoundingClientRect()
      if (other >= 0 && e.clientX >= rect.left && e.clientX <= rect.right &&
        e.clientY >= rect.top && e.clientY <= rect.bottom) emit('exchange', id, other)
    } else if (!drag.moved) emit('choose', id)
    highlight(-1)
  }
  end()
}
function end() {
  drag = undefined
  moving.value = false
  stage?.release()
}
function keyboard(e: KeyboardEvent) {
  if (e.altKey || e.metaKey || e.ctrlKey) return
  const board = props.board
  if (board && ['ArrowLeft', 'ArrowRight', 'Home', 'Enter'].includes(e.key)) {
    e.preventDefault()
    if (e.key === 'Enter') {
      if (!e.repeat) emit('choose', hovered.value < 0 ? board.order[0] : hovered.value)
      return
    }
    const i = board.order.indexOf(hovered.value), n = board.order.length
    const step = e.key === 'ArrowLeft' ? 1 : -1
    highlight(board.order[i < 0 || e.key === 'Home' ? 0 : (i+step+n)%n])
    return
  }
  if (e.key === ' ' && props.playable) {
    e.preventDefault()
    if (!e.repeat) emit('toggle')
    return
  }
  if (board) return
  const directions: Record<string, () => void> = {
    ArrowLeft: () => move(-.18,0), ArrowRight: () => move(.18,0),
    ArrowUp: () => move(0,-.12), ArrowDown: () => move(0,.12), Home: reset,
  }
  if (Object.hasOwn(directions, e.key)) { e.preventDefault(); directions[e.key]() }
}
function enlarge() {
  expanded.value = !expanded.value
  reset()
  canvas.value?.focus({ preventScroll: true })
}
function escape(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.board) { emit('exit'); return }
  if (!expanded.value) return
  if (e.key === 'Escape') enlarge()
  if (e.key === 'Tab') {
    const last = canvas.value?.parentElement?.querySelector<HTMLButtonElement>('.view-tools button:last-child')
    if (e.shiftKey && document.activeElement === canvas.value) { e.preventDefault(); last?.focus() }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); canvas.value?.focus() }
  }
}
function update() {
  stage?.update(props.chapter, props.text, props.range, props.ink, props.board)
}
function fallback() {
  stage?.destroy()
  stage = undefined
  expanded.value = false
  ready.value = false
  failed.value = true
}
watch([() => props.chapter, () => props.ink?.label], reset)
watch(() => props.wordMap, () => clearTimeout(flipTimer))
watch(() => props.board?.faces, () => { end(); highlight(-1); reset() })
watch([() => props.chapter, () => props.range, () => props.ink, () => props.text, () => props.board], update)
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
  clearTimeout(flipTimer)
  window.removeEventListener('keydown', escape)
  stage?.destroy()
})
</script>
<template>
  <div class="scroll-stage" :class="{ expanded, ready, failed, practicing: board, hovering: hovered >= 0, moving }" :role="expanded ? 'dialog' : 'group'"
    :aria-modal="expanded || undefined" aria-label="竹简赏读">
    <canvas v-if="!failed" ref="canvas" tabindex="0"
      :aria-label="board ? '互动竹简。左右键选简，按回车确认，按 Esc 返回' : '三维竹简。拖动或用方向键旋转，双击或按 Home 键复位'"
      :title="wordMap.length && !expanded ? '点击原文中的字翻简释义' : undefined"
      :aria-description="board ? '从右至左，' + orderText : label + '　' + words"
      @pointerdown="begin" @pointermove="rotate" @pointerup="drop" @pointerleave="!drag && highlight(-1)"
      @lostpointercapture="end" @pointercancel="end" @wheel="wheel" @dblclick="!board && reset()"
      @keydown="keyboard" @webglcontextlost="fallback"></canvas>
    <div v-else-if="board" ref="fallbackSlips" class="paper-slips">
      <button v-for="id in board.order" :key="id" :aria-pressed="board.picked === id"
        :disabled="board.solved" @click="emit('choose', id)">{{ face(id) }}</button>
    </div>
    <div v-else class="paper-copy"><h2>{{ label }}</h2><p>{{ words }}</p></div>
    <span v-if="board && !failed" class="slip-status" role="status">{{ activeSlip }}</span>
    <slot v-if="!expanded" name="activities"/>
    <div class="view-tools" v-if="board">
      <span v-if="failed">点选简片</span>
      <span v-else>← → 选简　 Enter 确认</span>
      <span>Esc 返回提问</span>
    </div>
    <div class="view-tools" v-else>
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
