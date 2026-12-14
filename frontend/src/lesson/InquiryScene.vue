<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { inquire, type ResponsePage, type Role } from '../api'
import Icon from '../Icon.vue'
import ReadAloud from '../ReadAloud.vue'
import ScrollStage from './ScrollStage.vue'
import type { Inscription } from './scroll/inscription'
import { characters } from './scroll/passage'

const props = defineProps<{role:Role; topic:string}>()
const emit = defineEmits<{close:[]}>()
const prompts: Record<string,string> = {
  问行:'我想换专业，应该立刻行动，还是先问家人？',
  问仁:'我替朋友做了决定，他却生气了，为什么？',
  问孝:'我想去外地工作，父母希望我留下，怎么办？',
  问政:'组员不愿干活，我这个组长该怎么办？',
  问君子:'同学都在争排名，我也想赢，算不算好胜？',
}
const draft = ref(''), input = ref<HTMLInputElement>()
const pages = ref<ResponsePage[]>([])
const page = computed(() => pages.value.at(-1))
const source = computed(() => page.value?.reading)
const original = ref(false), busy = ref(false), problem = ref('')
const visible = ref(0)
const glyphs = computed(() => Array.from(page.value?.answer.replace(/\s+/gu,'') ?? ''))
const writing = computed(() => visible.value < glyphs.value.length && !original.value)
const cover = computed(() => {
  if (busy.value) return ['问学', '展卷思量', '待答']
  if (!page.value && !draft.value.trim()) return ['孔门', '有问皆可书', '听讲']
})
const ink = computed<Inscription | undefined>(() => {
  if (original.value || cover.value) return
  if (!page.value) return {text:draft.value,label:'今问',visible:120}
  return {text:page.value.answer,label:'夫子拟答',visible:visible.value}
})
const lines = computed(() => original.value && source.value ? [source.value.passage.text] : [])
const range = computed(() => {
  if (!original.value || !source.value) return [-1,-1]
  const quote = characters(source.value.quote)
  const at = characters(source.value.passage.text).indexOf(quote)
  return [at,at+quote.length]
})
let timeout:number | undefined
let request:AbortController | undefined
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
    if (writing.value) timeout = window.setTimeout(write, /[，。！？；]/.test(glyphs.value[visible.value-1]) ? 320 : 148)
  }
  write()
}
function stop() {
  request?.abort()
  request = undefined
  busy.value = false
}
function reset() {
  stop()
  finish()
  original.value = false
  draft.value = problem.value = ''
  pages.value = []
  nextTick(() => input.value?.focus())
}
function example(text:string) {
  draft.value = text
  input.value?.focus()
}
async function submit() {
  const question = draft.value.trim()
  if (!question || busy.value) return
  finish()
  original.value = false
  problem.value = ''
  busy.value = true
  const controller = request = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 58000)
  try {
    const response = await inquire(props.role.voice,question,pages.value,controller.signal)
    if (controller !== request) return
    pages.value.push(response)
    draft.value = ''
    inscribe()
  } catch (error) {
    if (controller !== request) return
    problem.value = controller.signal.aborted ? '等待超时，请重试。'
      : error instanceof Error && !(error instanceof TypeError) ? error.message : '连接中断，请检查本地服务。'
  } finally {
    clearTimeout(timer)
    if (controller === request) {
      busy.value = false
      request = undefined
      nextTick(() => input.value?.focus({preventScroll:true}))
    }
  }
}
onMounted(() => input.value?.focus({preventScroll:true}))
onBeforeUnmount(() => { stop(); clearTimeout(timeout) })
</script>

<template>
  <div class="painting inquiry">
    <ScrollStage :chapter="original && source ? source.passage.chapter : '问学'" :lines="lines" :ink="ink"
      :range="range" :cover="cover" :pupil="1" :energy="writing ? .52 : 0"
      :paused="false" :playing="false" :playable="false"/>
    <div class="scene">
      <div class="inquiry-nav">
        <button class="text-button" @click="emit('close')"><Icon class="back" name="arrow" :size="16"/>返回听讲</button>
        <span>{{ role.name }} · {{ topic }}</span>
        <button v-if="page || problem" class="text-button" @click="reset"><Icon name="replay" :size="15"/>重新问</button>
      </div>
      <template v-if="busy">
        <h1>展卷中</h1>
        <p class="modern question">{{ draft }}</p>
        <p class="cue-line" role="status">夫子正在斟酌你的问题…</p>
      </template>
      <template v-else-if="!page">
        <h1>我有一问</h1>
        <p class="modern">听罢{{ role.name }}{{ topic }}，你想问夫子什么？</p>
        <div class="examples">
          <p>从这里起笔，或在下方写自己的问题</p>
          <button v-for="text in [prompts[topic], '用 AI 做完了作业，我却讲不出来，算学会了吗？']"
            :key="text" @click="example(text)"><Icon name="ink" :size="16"/>{{ text }}</button>
        </div>
      </template>
      <template v-else>
        <div class="leaf" :key="pages.length">
          <div class="leaf-label">第 {{ pages.length }} 问</div>
          <h2 class="question" :class="{long:page.question.length>26}">{{ page.question }}</h2>
          <p class="sr-answer" aria-live="polite">AI 拟答　{{ page.answer }}</p>
          <div class="leaf-actions">
            <button class="text-button" @click="original ? original=false : writing ? finish() : inscribe()">
              <Icon :name="writing?'book':'ink'" :size="16"/>{{ original ? '回看拟答' : writing ? '直接看完' : '重放落字' }}
            </button>
            <button v-if="source && !original" class="text-button" @click="finish(); original=true">
              <Icon name="book" :size="16"/>对照原文
            </button>
            <ReadAloud v-if="source && original" :src="`/audio/${source.passage.id}.mp3`"/>
          </div>
          <div v-if="original && source" class="reflection">
            <div class="leaf-label">《论语》{{ source.passage.chapter }} · 第 {{ source.passage.section }} 章</div>
            <p>{{ source.quote }}</p>
            <a class="text-button" :href="source.passage.source_url" target="_blank" rel="noopener noreferrer">查看底本<Icon name="external" :size="14"/></a>
          </div>
          <div v-else class="reflection gloss">
            <div class="leaf-label">白话解</div>
            <p>{{ page.explanation }}</p>
            <div class="follow-up"><span>夫子又问</span>{{ page.follow }}</div>
          </div>
        </div>
      </template>
    </div>
  </div>
  <form class="ask-bar" @submit.prevent="submit">
    <label for="own-question"><Icon name="ink" :size="21"/>{{ page ? '再问' : '请教' }}</label>
    <input id="own-question" ref="input" v-model="draft" maxlength="120" autocomplete="off" :disabled="busy"
      :placeholder="page ? '说说你的想法，或接着问…' : '把你此刻的困惑写在这里…'"/>
    <small>{{ draft.length }} / 120</small>
    <button v-if="busy" type="button" @click="stop">取消</button>
    <button v-else type="submit" :disabled="!draft.trim()">{{ problem ? '重试' : page ? '追问' : '问夫子' }}<Icon name="arrow"/></button>
  </form>
  <div class="credits inquiry-note">
    <span v-if="problem" role="alert">{{ problem }}</span>
    <span v-else>提交后，问题和最近三轮对话会发送给模型服务。请勿填写隐私信息。</span>
    <span>竹简 · {{ original ? '《论语》原文' : 'AI 文言拟答与白话解' }}</span>
  </div>
</template>
