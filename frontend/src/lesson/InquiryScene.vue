<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { inquire, type ResponsePage } from '../api'
import Icon from '../Icon.vue'
import ScrollStage from './ScrollStage.vue'
import SourceDialog from './SourceDialog.vue'
import PracticeDesk from './PracticeDesk.vue'
import { readings, lessonFor, wordMap, type Mode } from './practice'
import type { StageView } from './scroll/inscription'
import { citation, createSearch, quoteMatch, scrollExcerpt, snippet } from './search'
import { useReading } from './useReading'
import corpus from '../../../data/passages.json'
import excerpts from '../../../data/excerpts.json'
import './inquiry.css'
import './practice.css'

const recorded = new Set(excerpts.map(row => row.id))
const search = createSearch(corpus, recorded)
const quotes = ['ly-02-015', 'ly-13-023', 'ly-04-017'].map(id => ({
  passage: corpus.find(p => p.id === id)!,
  text: excerpts.find(p => p.id === id)!.quote,
}))
const prompts = [
  ['为学', '书读了不少，为什么一用起来就忘？'],
  ['处世', '朋友做错了事，我该不该直说？'],
  ['抉择', '想做的事，父母不赞成，怎么办？'],
  ['知己', '我总在意别人怎么看我，该怎么办？'],
  ['求知', '用 AI 做完作业，讲不出来算学会了吗？'],
  ['交友', '和好朋友意见不同，还能相处好吗？'],
  ['修身', '明知是自己的错，却说不出对不起。'],
  ['志向', '我有很多想做的事，该先做哪一件？'],
  ['相处', '组员都不愿出力，我该怎么做？'],
]
const group = ref(0)
const examples = computed(() => prompts.slice(group.value, group.value + 3))
const opening = computed(() => quotes[group.value / 3])

type Leaf = ResponsePage & { previous?: Leaf }
const draft = ref('')
const input = ref<HTMLTextAreaElement>()
const pages = ref<Leaf[]>([])
const index = ref(0)
const page = computed(() => pages.value[index.value])
const source = computed(() => page.value?.reading)
const original = ref(false)
const problem = ref('')
const request = shallowRef<AbortController>()
const busy = computed(() => !!request.value)
const canAskQuote = computed(() => !page.value && !draft.value.trim())
function askQuote() {
  example('「' + opening.value.text.replace(/。$/, '') + '」这句话该怎么理解？')
}

// 输入过程仅在浏览器里查找。提交模型请求后暂停预览，失败时恢复原来的命中项。
const cursor = ref(0)
const detail = ref(false)
const matches = computed(() => search(draft.value))
const hit = computed(() => !busy.value && !original.value ? matches.value[cursor.value] : undefined)
const preview = computed(() => hit.value && snippet(hit.value))
const selected = computed(() => {
  if (original.value && source.value) {
    const { passage, quote } = source.value
    return quoteMatch(passage, quote)
  }
  return hit.value
})
const reading = computed(() => selected.value?.passage ?? (canAskQuote.value ? opening.value.passage : undefined))
const { playing, label, toggle, error: readError, stop: stopReading } = useReading(reading, recorded)
const practice = ref<InstanceType<typeof PracticeDesk>>()
const stage = ref<InstanceType<typeof ScrollStage>>()
const mode = ref<Mode>()
const exerciseId = ref('')
const sound = ref(true)
const subject = computed(() => mode.value ? corpus.find(p => p.id === exerciseId.value) : reading.value)
const matchPosition = computed(() => {
  const current = selected.value
  if (current && current.passage.id === subject.value?.id && current.end > current.start) return current.start
})
const lesson = computed(() => subject.value && lessonFor(subject.value, matchPosition.value))
const actions = [
  { id: 'flip', name: '翻简释义' }, { id: 'draw', name: '抽简选择' }, { id: 'order', name: '散简重编' },
] as const
function start(kind: Mode, id = subject.value?.id) {
  if (!id || busy.value) return
  stopReading()
  finish()
  exerciseId.value = id
  mode.value = kind
  nextTick(() => stage.value?.focusBoard())
}
function nextReading() {
  const i = readings.findIndex(p => p.id === exerciseId.value)
  if (mode.value) start(mode.value, readings[(i+1) % readings.length].id)
}
function leave(question?: string) {
  mode.value = undefined
  if (question) draft.value = question
  nextTick(() => {
    if (question) {
      const match = matches.value.findIndex(m => m.passage.id === exerciseId.value)
      if (match >= 0) cursor.value = match
    }
    focus()
  })
}
function play() {
  if (practice.value) practice.value.toggle()
  else toggle()
}
watch(draft, () => {
  cursor.value = 0
  original.value = false
  detail.value = false
  problem.value = ''
  stopReading()
})
const visible = ref(0)
const glyphs = computed(() => Array.from(page.value?.answer ?? ''))
const writing = computed(() => visible.value < glyphs.value.length && !original.value)
const view = computed<StageView>(() => {
  const base = { chapter: '问学', text: '', range: [-1, -1], energy: playing.value ? .28 : 0,
    playing: playing.value, playable: !!reading.value }
  if (selected.value) return { ...base, ...scrollExcerpt(selected.value) }
  if (busy.value || (!page.value && draft.value.trim())) {
    return { ...base, energy: busy.value ? .35 : 0,
      ink: { text: draft.value, label: '今问', visible: 120 } }
  }
  if (!page.value) return { ...base, ink: { label: '原典', text: opening.value.text,
    chapter: opening.value.passage.chapter.replace(/篇$/, ''), visible: opening.value.text.length } }
  return { ...base, energy: writing.value ? .5 : 0,
    ink: { text: page.value.answer, label: '夫子拟答', visible: visible.value } }
})
const wordsToSlips = computed(() => {
  if (mode.value || !lesson.value || busy.value) return []
  return wordMap(view.value.ink?.text ?? view.value.text, lesson.value)
})
function flipWord(id: number) {
  start('flip')
  nextTick(() => practice.value?.select(id))
}
let timeout: number | undefined
function focus() {
  if (!detail.value && !document.querySelector('.scroll-stage.expanded')) input.value?.focus({ preventScroll: true })
}
function finish() {
  clearTimeout(timeout)
  visible.value = glyphs.value.length
}
function inscribe() {
  clearTimeout(timeout)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish()
  visible.value = 0
  function write() {
    visible.value++
    if (writing.value) timeout = window.setTimeout(write, /[，。？]/.test(glyphs.value[visible.value-1]) ? 310 : 142)
  }
  write()
}
function stop() {
  request.value?.abort()
  request.value = undefined
  nextTick(focus)
}
function reset() {
  stop()
  original.value = false
  draft.value = ''
  pages.value = []
  index.value = 0
  finish()
}
function turn(to: number) {
  if (to < 0 || to >= pages.value.length) return
  original.value = false
  index.value = to
  finish()
}
function example(text: string) {
  draft.value = text
  focus()
}
function enter(event: KeyboardEvent) {
  if (event.isComposing || event.keyCode === 229 || event.shiftKey) return
  event.preventDefault()
  if (!event.repeat) submit()
}
async function submit() {
  const question = draft.value.trim()
  if (!question || busy.value) return
  const reference = hit.value && { id: hit.value.passage.id, start: hit.value.start }
  finish()
  original.value = false
  problem.value = ''
  const controller = request.value = new AbortController()
  // 从正在阅读的这一问接续，不把其后其他分支的回答混进来。
  const previous = page.value
  const history: ResponsePage[] = []
  for (let item: Leaf | undefined = previous; item && history.length < 3; item = item.previous) history.unshift(item)
  const timer = window.setTimeout(() => controller.abort(), 58000)
  try {
    const response = await inquire(question, history, controller.signal, reference)
    if (controller !== request.value) return
    pages.value.push({ ...response, previous })
    index.value = pages.value.length - 1
    draft.value = ''
    inscribe()
  } catch (error) {
    if (controller !== request.value) return
    problem.value = controller.signal.aborted ? '等待超时，请重试。'
      : error instanceof Error && !(error instanceof TypeError) ? error.message : '连接中断，请检查本地服务。'
  } finally {
    clearTimeout(timer)
    if (controller === request.value) {
      request.value = undefined
      nextTick(focus)
    }
  }
}
onMounted(focus)
onBeforeUnmount(() => {
  request.value?.abort()
  clearTimeout(timeout)
})
</script>

<template>
  <PracticeDesk v-if="mode && subject" ref="practice" :key="mode+exerciseId" :mode="mode"
    :passage="subject" :reading="lesson" :recorded="recorded" v-model:sound="sound"
    :start="matchPosition ?? 0"
    @exit="leave()" @next="nextReading" @ask="leave"/>
  <section v-show="!mode" class="inquiry" :class="{ answered: page }" aria-label="我来问">
    <div class="writing-desk">
      <h1 v-if="!page">夫子<span class="comma">，</span>敢问<span class="small-seal" aria-hidden="true">请益</span></h1>
      <div v-else class="leaf">
        <div class="leaf-nav">
          <button v-if="pages.length > 1" aria-label="上一问" :disabled="!index || busy" @click="turn(index-1)"><Icon name="chevron" class="back"/></button>
          <span>第 {{ index + 1 }} 问<template v-if="pages.length > 1"> / {{ pages.length }}</template></span>
          <button v-if="pages.length > 1" aria-label="下一问" :disabled="index===pages.length-1 || busy" @click="turn(index+1)"><Icon name="chevron"/></button>
          <button class="text-button" :disabled="busy" @click="reset"><Icon name="plus" :size="16"/>重新问</button>
        </div>
        <h2 class="question" :class="{ long: page.question.length > 28 }">{{ page.question }}</h2>
        <div class="reflection" aria-live="polite">
          <template v-if="original && source">
            <div class="leaf-label">{{ citation(source.passage) }}</div>
            <p class="classical">{{ source.quote }}</p>
            <button v-if="selected" class="text-button" @click="detail=true">展开原文<Icon name="chevron" :size="15"/></button>
          </template>
          <template v-else>
            <div class="leaf-label">夫子拟答</div>
            <p class="classical">{{ page.answer }}</p>
            <p class="gloss"><span>白话解</span>{{ page.explanation }}</p>
            <p class="follow-up"><span>夫子又问</span>{{ page.follow }}</p>
          </template>
        </div>
        <div class="leaf-actions" v-if="!busy">
          <button class="text-button" @click="original ? original=false : writing ? finish() : inscribe()">
            <Icon :name="original || writing ? 'book' : 'replay'" :size="16"/>{{ original ? '回看拟答' : writing ? '直接看完' : '重放落字' }}
          </button>
          <button v-if="source && !original" class="text-button" @click="finish(); original=true">
            <Icon name="book" :size="16"/>对照原文
          </button>
          <button v-if="source && original" class="text-button" @click="toggle">
            <Icon :name="playing ? 'stop' : 'audio'" :size="16"/>{{ label }}
          </button>
        </div>
      </div>
      <form class="ask-bar" @submit.prevent="submit">
        <textarea id="own-question" ref="input" v-model="draft" maxlength="120" autocomplete="off" :readonly="busy"
          :aria-label="page ? '追问夫子' : '向夫子提问'" :aria-describedby="problem ? 'ask-error' : 'ask-note'"
          :placeholder="page ? '说说你的想法，或接着问…' : '写下困惑，或输入原句、篇名…'"
          @keydown.enter="enter"></textarea>
        <div class="submit-line">
          <span v-if="busy" role="status" class="pending">夫子正在思量…</span>
          <small v-else>{{ draft.length }} / 120</small>
          <button v-if="busy" type="button" class="cancel" @click="stop">取消</button>
          <template v-else>
            <small v-if="draft.trim()" class="key-hint">Enter 提问</small>
            <button type="submit" :disabled="!draft.trim()">{{ problem ? '重试' : page ? '追问' : '问夫子' }}<Icon name="arrow" :size="20"/></button>
          </template>
        </div>
      </form>
      <p v-if="problem" id="ask-error" role="alert">{{ problem }}</p>
      <div v-if="hit && preview" class="found" aria-label="本地原典">
        <div class="match-heading">
          <button class="text-button citation" @click="detail=true" :title="citation(hit.passage)">
            <Icon name="book" :size="16"/>{{ citation(hit.passage) }}
          </button>
          <div v-if="matches.length > 1" class="leaf-nav">
            <button aria-label="上一条原典" :disabled="cursor===0" @click="cursor--"><Icon name="chevron" class="back" :size="15"/></button>
            <span aria-live="polite">{{ cursor + 1 }} / {{ matches.length }}</span>
            <button aria-label="下一条原典" :disabled="cursor===matches.length-1" @click="cursor++"><Icon name="chevron" :size="15"/></button>
          </div>
        </div>
        <p v-if="!page" class="excerpt">{{ preview[0] }}<mark v-if="preview[1]">{{ preview[1] }}</mark>{{ preview[2] }}</p>
        <div class="match-actions">
          <button class="text-button" @click="toggle"><Icon :name="playing ? 'stop' : 'audio'" :size="16"/>{{ label }}</button>
          <button class="text-button" @click="detail=true">展开原文<Icon name="chevron" :size="15"/></button>
        </div>
      </div>
      <div v-else-if="!page" class="examples">
        <div class="example-heading">
          <h2>{{ draft.trim() && !busy ? '未找到相关原典，试试其他关键词' : '可以这样问' }}</h2>
          <button class="text-button" :disabled="busy" @click="group = (group + 3) % prompts.length"><Icon name="refresh" :size="15"/>换一组</button>
        </div>
        <button v-for="[topic, text] in examples" :key="text" :disabled="busy" @click="example(text)">
          <span>{{ topic }}</span>{{ text }}<Icon name="insert" :size="16"/>
        </button>
      </div>
      <p v-if="readError && !detail" class="read-error" role="alert">{{ readError }}</p>
    </div>
    <div class="inquiry-note" id="ask-note">
      <Icon name="info" :size="15"/>
      <span>输入即查本地原典。提问时向 AI 发送问题、相关引文和最近三轮对话。</span>
    </div>
  </section>
  <ScrollStage ref="stage" v-bind="view" :board="practice?.board" :word-map="wordsToSlips" @flip="flipWord" @toggle="play"
    @choose="practice?.select($event)" @exchange="(a, b) => practice?.exchange(a, b)" @exit="leave()">
    <template #activities v-if="subject && !busy">
      <div class="slip-actions" role="group" aria-label="竹简互动">
        <template v-for="item in actions" :key="item.id">
          <button v-if="lesson || item.id === 'order'" :aria-pressed="mode === item.id"
            @click="mode === item.id ? leave() : start(item.id)">
            <Icon :name="item.id" :size="20"/>{{ item.name }}
          </button>
        </template>
      </div>
    </template>
    <template v-if="canAskQuote && !mode">
      <button class="quote-action" @click="askQuote"><Icon name="ink" :size="16"/>问这句</button>
      <button class="quote-action" @click="toggle"><Icon :name="playing ? 'stop' : 'audio'" :size="16"/>{{ label }}</button>
    </template>
  </ScrollStage>
  <SourceDialog v-if="detail && selected" :match="selected" @close="detail=false">
    <button class="text-button" @click="toggle"><Icon :name="playing ? 'stop' : 'audio'" :size="16"/>{{ label }}</button>
    <span v-if="readError" class="read-error" role="alert">{{ readError }}</span>
  </SourceDialog>
</template>
