<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import type { Inscription } from './scroll/inscription'
import type { createStage } from './scroll/stage'
import Icon from '../Icon.vue'
import { characters } from './scroll/passage'

const props=defineProps<{ chapter:string; lines:string[]; ink?:Inscription; cover?:string[]; range:number[]; pupil:number; energy:number; paused:boolean; playing:boolean; playable:boolean }>()
const emit=defineEmits<{ toggle: [] }>()
const canvas=ref<HTMLCanvasElement>()
const failed=ref(false), ready=ref(false), expanded=ref(false)
const controls={yaw:0,pitch:0,zoom:1,energy:0,pupil:props.pupil,paused:props.paused}
let stage:ReturnType<typeof createStage> | undefined
let drag:{id:number;x:number;y:number}|undefined
function reset() { controls.yaw=0; controls.pitch=0; controls.zoom=1 }
function move(dx:number,dy:number) {
  controls.yaw+=dx
  controls.pitch=Math.max(-1.37,Math.min(1.05,controls.pitch+dy))
}
function begin(e:PointerEvent) {
  if (!e.isPrimary || e.button!==0) return
  canvas.value?.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY}
}
function rotate(e:PointerEvent){
  if (!drag || drag.id!==e.pointerId) return
  move((e.clientX-drag.x)*.009,(e.clientY-drag.y)*.007)
  drag.x=e.clientX; drag.y=e.clientY
}
function end(){ drag=undefined }
function enlarge() {
  expanded.value=!expanded.value
  reset()
  canvas.value?.focus({preventScroll:true})
}
function escape(e:KeyboardEvent) {
  if (!expanded.value) return
  if (e.key==='Escape') enlarge()
  if (e.key==='Tab') {
    const last=canvas.value?.parentElement?.querySelector<HTMLButtonElement>('.view-tools button:last-child')
    if (e.shiftKey && document.activeElement===canvas.value) { e.preventDefault(); last?.focus() }
    else if (!e.shiftKey && document.activeElement===last) { e.preventDefault(); canvas.value?.focus() }
  }
}
function update() {
  stage?.update(props.chapter,characters(props.lines.join('')),props.range,props.cover,props.ink)
}
function fallback() {
  stage?.destroy()
  stage=undefined
  expanded.value=false
  failed.value=true
}
watch([()=>props.chapter,()=>props.ink?.label],reset)
watch([()=>props.range,()=>props.cover,()=>props.ink,()=>props.lines],update)
watch(()=>props.energy,value=>{controls.energy=value})
watch(()=>props.pupil,value=>{controls.pupil=value;reset()})
watch(()=>props.paused,value=>{controls.paused=value;expanded.value=false})
onMounted(async()=>{
  window.addEventListener('keydown',escape)
  try {
    const [lib]=await Promise.all([
      import('./scroll/stage'),
      document.fonts.load('72px "Ma Shan Zheng"','论语孔子').catch(()=>[])
    ])
    if(!canvas.value || !canvas.value.getContext('webgl2', { alpha:true,antialias:true,powerPreference:'low-power' })) return fallback()
    stage=lib.createStage(canvas.value,controls)
    update()
    ready.value=true
  } catch { fallback() }
})
onBeforeUnmount(()=>{
  window.removeEventListener('keydown',escape)
  stage?.destroy()
})
</script>
<template>
  <div class="scroll-stage" :class="{ expanded, ready, failed }">
    <canvas v-if="!failed" ref="canvas" tabindex="0" aria-label="三维竹简。拖动或用方向键旋转，按 Home 键复位"
      @pointerdown="begin" @pointermove="rotate" @lostpointercapture="end" @pointercancel="end"
      @keydown.left.prevent="move(-.18,0)" @keydown.right.prevent="move(.18,0)"
      @keydown.up.prevent="move(0,-.12)" @keydown.down.prevent="move(0,.12)" @keydown.home.prevent="reset"
      @keydown.space.prevent="playable && !($event as KeyboardEvent).repeat && emit('toggle')" @webglcontextlost="fallback"></canvas>
    <div v-else-if="ink" class="paper-copy"><h2>{{ ink.label }}</h2><p>{{ ink.text }}</p></div>
    <div v-else class="paper-copy"><h2>论语 · {{ chapter }}</h2><p v-for="line in cover ?? lines" :key="line">{{ line }}</p></div>
    <div v-if="!failed" class="view-tools">
      <span v-if="!ready">正在展卷…</span>
      <template v-else>
        <span><Icon name="orbit" :size="20"/>拖动旋转</span>
        <button v-if="expanded && playable" class="stage-play" :disabled="!playable" title="空格键播放或暂停" @click="emit('toggle')">
          <Icon :name="playing?'pause':'play'" />{{ playing ? '暂停' : '播放' }}
        </button>
        <button v-if="expanded" aria-label="缩小" @click="controls.zoom=Math.max(.65,controls.zoom-.15)"><Icon name="minus"/></button>
        <button v-if="expanded" aria-label="放大" @click="controls.zoom=Math.min(1.6,controls.zoom+.15)"><Icon name="plus"/></button>
        <button aria-label="复位竹简" title="复位竹简" @click="reset"><Icon name="replay" /></button>
        <button :aria-label="expanded?'退出赏卷':'放大赏卷'" :title="expanded?'退出赏卷':'放大赏卷'" @click="enlarge"><Icon :name="expanded?'close':'expand'" /></button>
      </template>
    </div>
  </div>
</template>
