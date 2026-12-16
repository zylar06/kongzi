<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import type { Passage } from '../api'
import Icon from '../Icon.vue'
import { citation } from './search'
import { useReading } from './useReading'
import { asQuestion, matchesOrder, puzzle, shuffle, swap, type Board, type Mode, type Reading, type Slip } from './practice'

const props = defineProps<{
  mode: Mode; passage: Passage; reading?: Reading; start: number; recorded: Set<string>
}>()
const emit = defineEmits<{ exit: []; ask: [question: string]; next: [] }>()
const { playing, label, toggle, stop, error } = useReading(computed(() => props.passage), props.recorded)
const lesson = props.reading
const mode = props.mode
const { quote, slips } = lesson ?? puzzle(props.passage, props.start)
const faces: Slip[] = mode === 'draw' && lesson
  ? lesson.choices.map(([label, verse]) => [label, slips[verse][0]])
  : slips
const order = ref(mode === 'order' ? shuffle(faces) : faces.map((_, i) => i))
const picked = ref(-1)
const turned = ref<number[]>([])
const moves = ref(0)
const hint = ref(false)
const solved = computed(() => mode === 'order' && matchesOrder(faces, order.value))
const mismatch = computed(() => order.value.findIndex((id, i) => faces[id][0] !== faces[i][0]))
const choice = computed(() => mode === 'draw' ? lesson?.choices[picked.value] : undefined)
const board = computed<Board>(() => ({
  faces, mode, order: order.value, turned: turned.value, picked: picked.value, solved: solved.value,
}))
const follow = computed(() => choice.value?.[3] ?? '这句话该怎么理解？')
const sound = defineModel<boolean>('sound', { required: true })
let audio: AudioContext | undefined
function knock() {
  if (!sound.value || !window.AudioContext) return
  try { audio ??= new AudioContext() }
  catch { return }
  if (audio.state === 'suspended') void audio.resume().catch(() => {})
  const t = audio.currentTime
  // 短促衰减的两组共振，模拟简片相碰。
  for (const [frequency, level] of [[647, .055], [1620, .027]]) {
    const osc = audio.createOscillator(), gain = audio.createGain()
    osc.frequency.value = frequency
    gain.gain.setValueAtTime(.0001, t)
    gain.gain.linearRampToValueAtTime(level, t + .003)
    gain.gain.exponentialRampToValueAtTime(.0001, t + .105)
    osc.connect(gain).connect(audio.destination)
    osc.start(t)
    osc.stop(t + .11)
  }
}
function changeSound() {
  sound.value = !sound.value
  if (!sound.value) stop()
}
function exchange(a: number, b: number) {
  if (mode !== 'order' || solved.value || a === b || !faces[a] || !faces[b]) return
  order.value = swap(order.value, a, b)
  picked.value = -1
  moves.value++
  hint.value = false
  knock()
  if (solved.value && sound.value && !playing.value) void toggle()
}
function select(id: number) {
  if (!faces[id] || solved.value) return
  if (mode === 'order' && picked.value !== -1 && id !== picked.value) return exchange(picked.value, id)
  knock()
  if (mode === 'order') {
    picked.value = id === picked.value ? -1 : id
  } else if (mode === 'flip') {
    if (turned.value.includes(id)) {
      turned.value = turned.value.filter(n => n !== id)
      picked.value = turned.value.at(-1) ?? -1
    } else {
      turned.value = [...turned.value, id]
      picked.value = id
    }
  } else {
    picked.value = picked.value === id ? -1 : id
    turned.value = picked.value < 0 ? [] : [id]
    stop()
    if (sound.value && picked.value >= 0) void toggle()
  }
}
function reset() {
  stop()
  picked.value = -1
  turned.value = []
  moves.value = 0
  hint.value = false
  if (mode === 'order') order.value = shuffle(faces)
}
onBeforeUnmount(() => { void audio?.close() })
defineExpose({ board, select, exchange, toggle, playing })
</script>

<template>
  <section class="inquiry practice" :aria-label="mode === 'flip' ? '翻简释义' : mode === 'draw' ? '抽简选择' : '散简重编'">
    <div class="writing-desk">
      <div class="practice-head">
        <button class="text-button" @click="emit('exit')"><Icon name="chevron" class="back" :size="16"/>返回提问</button>
        <button class="text-button" @click="emit('next')"><Icon name="refresh" :size="16"/>换一则</button>
      </div>
      <h1>{{ lesson?.title ?? '散简重编' }}<span class="small-seal" aria-hidden="true">{{ mode === 'flip' ? '释义' : mode === 'draw' ? '问心' : '重编' }}</span></h1>
      <div class="leaf-label">{{ citation(passage) }}</div>
      <div class="practice-body" aria-live="polite">
        <template v-if="mode === 'flip'">
          <p class="practice-lead">{{ quote }}</p>
          <div class="practice-rule">已翻开 {{ turned.length }} / {{ faces.length }} 片</div>
          <p v-if="picked < 0">点右侧任意一片竹简，翻到背面看白话释义。再点一次，翻回原文。</p>
          <template v-else>
            <p class="gloss-line"><strong>{{ faces[picked][0] }}</strong><Icon name="arrow"/>{{ faces[picked][1] }}</p>
            <p v-if="turned.length === faces.length">每一片都翻开了。试试把它们连起来，用自己的话讲一遍。</p>
          </template>
        </template>
        <template v-else-if="mode === 'draw'">
          <p class="practice-lead">{{ lesson?.question }}</p>
          <template v-if="choice">
            <div class="practice-rule">你选了「{{ choice[0] }}」</div>
            <p class="chosen-quote">{{ quote }}</p>
            <p>{{ choice[2] }}</p>
          </template>
          <template v-else>
            <div class="practice-rule">从三支简中选一支</div>
            <p>点选最贴近你处境的简片，听原文、看建议。换一支简，看看建议会怎样变化。</p>
          </template>
        </template>
        <template v-else>
          <p class="practice-lead">{{ solved ? '简已成篇' : '从右往左，排回原文。' }}</p>
          <div class="practice-rule">{{ faces.length }} 片散简　·　已交换 {{ moves }} 次</div>
          <p v-if="solved" class="chosen-quote">{{ quote }}</p>
          <template v-else>
            <p v-if="picked >= 0">已选「{{ faces[picked][0] }}」，再点一片交换位置。</p>
            <p v-else>把一片简拖到另一片上换位，或依次点选两片。排对后，编绳会重新穿起竹简。</p>
            <p v-if="hint" class="clue">从右数第 {{ mismatch+1 }} 片应为「{{ faces[mismatch][0] }}」。</p>
            <p v-else-if="moves" class="clue">{{ mismatch ? '右侧前 ' + mismatch + ' 片已排好。' : '先想想原文从哪一句开始。' }}</p>
          </template>
        </template>
      </div>
      <div class="practice-actions">
        <button v-if="mode === 'order' && !solved" class="text-button" @click="hint = !hint"><Icon name="info" :size="16"/>{{ hint ? '收起提示' : '给个提示' }}</button>
        <button class="text-button" @click="reset"><Icon name="replay" :size="16"/>{{ mode === 'order' ? '重新打乱' : mode === 'flip' ? '全部翻回' : '重新抽简' }}</button>
        <button class="text-button" @click="toggle"><Icon :name="playing ? 'stop' : 'audio'" :size="16"/>{{ label }}</button>
      </div>
      <button v-if="choice || solved || (mode === 'flip' && picked >= 0)" class="practice-ask"
        title="将问题填入输入框，确认后再发送" @click="emit('ask', asQuestion(quote, follow))">
        <Icon name="ink"/><span>{{ follow }}</span><Icon name="arrow"/>
      </button>
      <p v-if="error" class="read-error" role="alert">{{ error }}</p>
    </div>
    <div class="inquiry-note">
      <button class="text-button" :aria-pressed="sound" @click="changeSound"><Icon :name="sound ? 'audio' : 'muted'" :size="16"/>{{ sound ? '关闭音效与自动朗读' : '开启音效与自动朗读' }}</button>
      <span>本地练习 · {{ mode === 'order' ? '按原文核对顺序' : '白话内容为项目今解' }}</span>
    </div>
  </section>
</template>
