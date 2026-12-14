<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { loadLessons, type Lesson, type Role } from '../api'
import InquiryScene from './InquiryScene.vue'
import SourceDialog from './SourceDialog.vue'
import Icon from '../Icon.vue'
import InkStudy from './InkStudy.vue'
import { useVoice } from './useVoice'
import { useTrack } from './useTrack'
import { findPauses } from './signal'
import ScrollStage from './ScrollStage.vue'
import { characters, cueRange } from './scroll/passage'
import { landscape } from './scroll/landscape'
import '@fontsource/ma-shan-zheng/chinese-simplified-400.css'
import './room.css'

const asking = ref(false)
const askButton = ref<HTMLButtonElement>()
function enterInquiry() {
  pause()
  clearGuess()
  study.value = compare.value = false
  asking.value = true
  document.getElementById('room')?.scrollIntoView({ block:'start' })
}
async function leaveInquiry() {
  asking.value = false
  await nextTick()
  askButton.value?.focus({ preventScroll:true })
}
const selected = ref<Role>()
const lessons = ref<Lesson[]>([]), error = ref('')
const chapter = ref(0), single = ref(0), ensemble = ref(false)
const study = ref(false), compare = ref(false), threshold = ref(-38)
const lesson = computed(() => lessons.value[chapter.value])
const cast = computed(() => {
  if (!lesson.value) return []
  return ensemble.value ? lesson.value.roles : [lesson.value.roles[single.value]]
})
const { audioContext, custom, allCustom, hasVoice, restore, accept, gap, position, playing, problem, analysis, duration,
  turn, markers, cue, play, seek, pause, load } = useTrack(cast, chapter)
const pupil = computed(() => ensemble.value ? turn.value : single.value)
const role = computed(() => lesson.value?.roles[pupil.value])
const nextPupil = computed(() => (pupil.value + 1) % lesson.value.roles.length)
const heading = computed(() => role.value.quote || lesson.value.question)
const studio = ref<HTMLDialogElement>()
const dubbingReply = ref(false)
const replyLine = computed(() => role.value.clips.map(c => c[1]).join(''))
const { seconds, levels, micDb, limit, recording, waiting, hint, start, stop, discard } = useVoice(
  computed(() => role.value?.voice ?? -1), audioContext,
  (blob, current) => accept(blob, current, dubbingReply.value))
const playable = computed(() => !!duration.value && !recording.value && !waiting.value)
// 猜答是同一段问答的可选开场，播放时钟决定何时揭晓。
const guessing = ref(false)
const picked = ref<number>()
const options = ref<number[]>([])
const cover = computed(() => {
  if (!guessing.value && (picked.value === undefined || cue.value > 0)) return
  return [role.value.name + '问', characters(heading.value), '子曰…']
})
const feedback = computed(() => {
  if (picked.value === undefined || cue.value < 1) return ''
  const choice = lesson.value.roles[picked.value].choice
  return picked.value === pupil.value
    ? '猜中了 · ' + role.value.meaning
    : '你选了「' + choice + '」，这句更接近「' + role.value.choice + '」。'
})
function clearGuess() {
  guessing.value = false
  picked.value = undefined
}
watch([chapter, pupil, ensemble, gap, custom], clearGuess)
async function beginGuess() {
  pause()
  seek(0)
  compare.value = false
  picked.value = undefined
  const order = lesson.value.roles.map((_, i) => i)
  for (let i = order.length-1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  options.value = order
  guessing.value = true
  await nextTick()
  document.querySelector<HTMLButtonElement>('.choices button')?.focus({ preventScroll: true })
}
async function pick(index: number) {
  if (!playable.value || !guessing.value) return
  picked.value = index
  guessing.value = false
  play()
  await nextTick()
  document.querySelector<HTMLButtonElement>('.listen')?.focus({ preventScroll: true })
}
function movePlayhead(event: Event) {
  guessing.value = false
  seek(Number((event.target as HTMLInputElement).value))
}
function openStudio() {
  if (recording.value) return stop()
  pause()
  studio.value?.showModal()
}
function dub(reply: boolean) {
  studio.value?.close()
  dubbingReply.value = reply
  clearGuess()
  seek(0)
  study.value = false
  compare.value = false
  document.getElementById('room')?.scrollIntoView({ block: 'start' })
  start()
}
function togglePlayback() {
  if (!playable.value) return
  guessing.value = false
  if (playing.value) pause()
  else play()
}
const pauses = computed(() => analysis.value ? findPauses(analysis.value, threshold.value) : [])
const progress = computed(() => duration.value ? position.value / duration.value * 100 : 0)
const volume = computed(() => {
  const data = analysis.value
  return data?.db[Math.floor(position.value / data.frame)] ?? -100
})
const energy = computed(() => {
  const db = recording.value ? micDb.value : playing.value ? volume.value : -100
  return Math.max(0, Math.min(1, (db + 50) / 50))
})
const samples = computed(() => recording.value ? levels.value : analysis.value?.db ?? [])
const plot = computed(() => {
  return samples.value.map((db, i) => {
    const amp = Math.max(1, (db + 56) * 0.9)
    return 'M' + (i + 0.5) + ',' + (50 - amp) + 'v' + (2 * amp)
  }).join('')
})
async function init() {
  error.value = ''
  try {
    lessons.value = await loadLessons()
  } catch {
    error.value = '暂时无法加载听讲内容，请检查本地服务后重试。'
  }
}
const scenery=ref<HTMLCanvasElement>()
// 一卷只题一篇。多篇共用同一主题时，跟随提问人切换底本。
const excerpts = computed(() => {
  const passage = role.value.source
  const texts = [...new Set(lesson.value.roles.filter(r => r.source.chapter === passage.chapter).map(r => r.source.text))]
  return characters(texts.join('')).length > 140 ? [passage.text] : texts
})
const range=computed(()=>cueRange(
  characters(excerpts.value.join('')), role.value.name, heading.value,
  role.value.clips.map(c=>c[1]), cue.value, role.value.verb
))
onMounted(()=>{
  init()
  if(scenery.value) landscape(scenery.value)
})
function choose(index: number) {
  if (index === chapter.value) return
  chapter.value = index
  study.value = false
  single.value = 0
  ensemble.value = false
  compare.value = false
}
function selectRole(i: number) {
  single.value = i
  ensemble.value = false
}
function toggleEnsemble() {
  if (ensemble.value) return selectRole(pupil.value)
  discard()
  compare.value = false
  ensemble.value = true
}
function source(p: Role) {
  guessing.value = false
  pause()
  discard()
  selected.value = p
}
async function toggleCompare() {
  clearGuess()
  study.value = false
  compare.value = !compare.value
  await nextTick()
  document.getElementById(compare.value ? 'comparison' : 'room')?.scrollIntoView({ block: compare.value ? 'nearest' : 'start' })
}
async function toggleStudy() {
  clearGuess()
  compare.value = false
  study.value = !study.value
  await nextTick()
  document.getElementById(study.value ? 'controls' : 'room')?.scrollIntoView({ block: 'start' })
}
</script>
<template>
  <section id="room" class="room" aria-label="孔门听讲">
    <canvas ref="scenery" aria-hidden="true" class="scenery"></canvas>
    <p v-if="error" role="alert">{{ error }} <button class="text-button" @click="init">重试</button></p>
    <p v-else-if="!lesson" role="status">正在展卷…</p>
    <InquiryScene v-else-if="asking" :role="role" :topic="lesson.title" @close="leaveInquiry"/>
    <template v-else>
      <div class="painting">
        <ScrollStage :chapter="role.source.chapter" :lines="excerpts" :range="range" :paused="!!selected" :playing="playing" :playable="playable" @toggle="togglePlayback"
          :pupil="pupil" :energy="energy" :cover="cover" />
        <div class="scene">
          <div class="chapters" role="group" aria-label="选择主题">
            <button v-for="(l,i) in lessons" :key="l.title" :aria-pressed="i === chapter" @click="choose(i)">{{ l.title }}</button>
            <button ref="askButton" class="ask-entry" :disabled="recording || waiting" @click="enterInquiry"><Icon name="ink" :size="18"/>我来问</button>
          </div>
          <h1 :key="heading" :class="{ compact: heading.length > 5, recite: role.quote && playing && cue === 0 }">{{ heading }}</h1>
          <p class="modern" :class="{ recite: !role.quote && playing && cue === 0 }">{{ role.prompt }}</p>
          <button class="chapter-source" @click="source(role)"><Icon name="book" :size="16" />《论语》{{ role.source.chapter }} · 第 {{ role.source.section }} 章<Icon name="chevron" :size="14"/></button>
          <div class="pupils" role="group" aria-label="选择提问人">
            <span>{{ ensemble ? `第 ${pupil+1} 问` : "提问人" }}</span>
            <button v-for="(r,i) in lesson.roles" :key="r.name" :aria-pressed="i === pupil" @click="selectRole(i)"><i aria-hidden="true"></i>{{ r.name }}</button>
          </div>
          <div class="reply" aria-live="polite">
            <div v-if="recording" class="record-line">
              <i></i>{{ dubbingReply ? '夫子' : role.name }} · {{ dubbingReply ? replyLine : role.line }}
            </div>
            <div v-else-if="guessing" class="choices" role="group" @keydown.esc="clearGuess" :aria-label="'猜猜夫子会怎么回答' + role.name">
              <button v-for="index in options" :key="index" :disabled="!playable" @click="pick(index)">{{ lesson.roles[index].choice }}</button>
              <button class="text-button" aria-label="取消猜答" @click="clearGuess"><Icon name="close"/></button>
            </div>
            <template v-else-if="cue > 0 || compare">
              <div class="spoken">
                <span>子曰</span>
                <strong v-for="([id, line],i) in role.clips" :key="id" :class="{ recite: playing && cue === i+1 }">{{ line }}</strong>
              </div>
              <p v-if="feedback" class="feedback">{{ feedback }}</p>
              <p v-else-if="!playing && !compare" class="feedback">今解 · {{ role.meaning }}</p>
            </template>
            <span v-else-if="picked !== undefined">你选了「{{ lesson.roles[picked].choice }}」，听听夫子怎么说。</span>
            <div v-else-if="ensemble" class="invite">
              <span>{{ role.name }}{{ role.verb === '曰' ? '追问' : '提问' }} · {{ pupil+1 }} / {{ lesson.roles.length }}</span>
            </div>
            <div v-else class="invite">
              <span>{{ role.name }}问，夫子将如何作答？</span>
              <button v-if="!playing" class="text-button" :disabled="!playable" @click="beginGuess">猜一猜<Icon name="arrow" :size="16"/></button>
            </div>
          </div>
        </div>
      </div>
      <div id="controls" class="transport">
        <div v-if="recording" class="record-line"><i></i>录音中</div>
        <button v-else class="listen" :disabled="!playable" @click="togglePlayback">
          <span class="play-disc"><Icon :name="playing ? 'pause' : position >= duration && duration ? 'replay' : 'play'" :size="21"/></span>
          {{ playing ? '暂停' : position >= duration && duration ? '再听一遍' : position ? '继续听' : '听问答' }}
        </button>
        <button v-if="!recording" class="ensemble" :aria-pressed="ensemble" :disabled="waiting" @click="toggleEnsemble">
          <Icon name="ensemble"/>{{ ensemble ? '退出连听' : '连听三人' }}
        </button>
        <div v-if="recording" class="graph live" aria-label="麦克风实时音量">
          <svg :viewBox="'0 0 ' + samples.length + ' 100'" preserveAspectRatio="none" aria-hidden="true">
            <path :d="plot" stroke="#ffcc87" stroke-width=".62" />
          </svg>
        </div>
        <div v-else-if="analysis" class="graph">
          <svg :viewBox="'0 0 ' + analysis.db.length + ' 100'" preserveAspectRatio="none" aria-hidden="true">
            <path :d="plot" stroke="#9bafa9" stroke-width=".58" />
            <path :d="plot" stroke="#ffda91" stroke-width=".58" :style="{clipPath: 'inset(0 ' + (100-progress) + '% 0 0)'}" />
          </svg>
          <template v-if="study">
            <i v-for="p in pauses" :key="p.start" :style="{left: p.start/duration*100+'%',width: (p.end-p.start)/duration*100+'%'}"></i>
          </template>
          <template v-if="ensemble">
            <span v-for="(at, i) in markers" :key="i" class="track-name" :class="{current:i === pupil}"
              :style="{left: at / duration * 100 + '%'}">{{ lesson.roles[i].name }}</span>
          </template>
          <b :style="{left: progress+'%'}"></b>
          <input aria-label="问答播放进度" type="range" min="0" :max="duration" step="0.001" :value="position" @input="movePlayhead" />
        </div>
        <span v-if="recording" class="time">{{ seconds.toFixed(1) }} / {{ limit }} 秒</span>
        <span v-else-if="problem" role="alert">{{ problem }} <button @click="load">重试</button></span>
        <span v-else-if="!duration" role="status">正在载入声音…</span>
        <span v-else class="time">{{ position.toFixed(1) }} / {{ duration.toFixed(1) }} 秒</span>
        <button v-if="!ensemble" class="dub" :class="{recording}" :disabled="(!duration && !recording) || waiting" @click="openStudio">
          <Icon name="mic" />{{ recording ? '结束录音' : waiting ? '请稍候' : custom ? '重新配音' : '我来配音' }}
        </button>
        <button class="experiment" :disabled="recording || waiting" :aria-expanded="study" @click="toggleStudy"><Icon name="tune" />{{ study ? '收起实验' : '音画实验' }}</button>
      </div>
      <div v-if="hint || recording || waiting || custom" class="mic-info" role="status">
        <span v-if="hint">{{ hint }}</span>
        <span v-else-if="recording">波形显示麦克风音量，{{ limit }} 秒后自动结束。录音只在本页使用。</span>
        <span v-else-if="waiting">正在准备配音，录音只在本机处理。</span>
        <span v-else>已使用你的配音。相同问句共用录音，切换主题或刷新后清除。</span>
        <button v-if="custom && !recording && !waiting" class="text-button" @click="discard(); restore()">恢复示范音</button>
        <button v-else-if="waiting || hint" class="text-button" @click="discard()">取消</button>
      </div>
      <div v-if="study" class="workbench">
        <section>
          <h3>听见停顿</h3>
          <p>上下对称的波形表示每 20 毫秒的均方根音量。连续 120 毫秒低于阈值的区域标为金色。拖动停顿时长，重新播放听听变化。</p>
          <label>分句间隔 <input type="range" min="0" max="1200" step="20" v-model.number="gap" />{{ gap }} ms</label>
          <label>弱音阈值 <input type="range" min="-60" max="-12" v-model.number="threshold" />{{ threshold }} dBFS</label>
          <div class="metrics">
            <span>当前音量 <strong>{{ volume.toFixed(1) }} dBFS</strong></span>
            <span>弱音区间 <strong>{{ pauses.length }} 段</strong></span>
            <span>合计 <strong>{{ pauses.reduce((s,p)=>s+p.end-p.start,0).toFixed(2) }} 秒</strong></span>
          </div>
          <button class="text-button" @click="gap=360; threshold=-38">重置音频参数</button>
        </section>
        <InkStudy/>
      </div>
      <div class="credits">
        <button class="text-button" :disabled="recording || waiting" :aria-expanded="compare" aria-controls="comparison" @click="toggleCompare">{{ compare ? '收起解读' : '对照三段答语' }}<Icon name="arrow" :size="16"/></button>
        <button v-if="cue > 0 && !playing && !compare && !study && !ensemble" class="text-button next-pupil" @click="selectRole(nextPupil)">换{{ lesson.roles[nextPupil].name }}来问<Icon name="arrow" :size="16"/></button>
        <span>三维竹简　/　{{ allCustom ? '现场配音' : custom ? '现场配音与合成朗读' : '合成朗读' }} · 夫子答语节选{{ role.quote ? '' : '，问句为改写' }}</span>
      </div>
      <div v-show="compare" id="comparison" class="compare">
        <div>
          <h2>同问，为何异答？</h2>
          <p>{{ lesson.insight }}</p>
        </div>
        <div class="parallels">
          <button v-for="r in lesson.roles" :key="r.name" @click="source(r)">
            <span>{{ r.name }}{{ r.verb === '曰' ? '追问' : '问' }}</span>
            <span>{{ r.clips.map(c=>c[1]).join('') }}<small>今解 · {{ r.meaning }}</small></span>
            <Icon name="external" :size="15"/>
          </button>
        </div>
      </div>
      <dialog ref="studio" class="source-dialog studio" aria-labelledby="dub-title">
        <header>
          <h2 id="dub-title">为谁配音？</h2>
          <button class="text-button" aria-label="关闭配音" @click="studio?.close()"><Icon name="close"/></button>
        </header>
        <p class="source-note">点击角色开始录音，每段最多 {{ limit }} 秒。两人可以轮流录，声音只留在本页。</p>
        <button v-for="(name, index) in [role.name, '夫子']" :key="name" class="actor" :aria-label="'为'+name+'配音'" @click="dub(index===1)">
          <span>{{ name }}</span>
          <strong>{{ index ? replyLine : role.line }}</strong>
          <small><Icon name="mic" :size="16"/> {{ hasVoice(index===1) ? '重录' : '录制' }}</small>
        </button>
      </dialog>
      <SourceDialog v-if="selected" :role="selected" @close="selected = undefined" />
    </template>
  </section>
</template>
