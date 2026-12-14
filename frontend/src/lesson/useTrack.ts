import { computed, onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'
import type { Role } from '../api'
import { compose, loudness, splitReply, stereo, trimRecording } from './signal'

export function useTrack(roles: Ref<Role[]>, chapter: Ref<number>) {
  const clips = computed(() => roles.value.flatMap((role, turn) =>
    [role.voice, ...role.clips.map(c => c[0])].map((id, cue) => ({
      id, turn, cue, line: cue ? '#'+id : role.line,
      pan: cue || roles.value.length === 1 ? 0 : [-.45, .45, -.22][turn],
    }))
  ))
  const gap = ref(360), position = ref(0), playing = ref(false), problem = ref('')
  const starts = ref<number[]>([])
  const analysis = shallowRef<ReturnType<typeof loudness>>()
  const duration = computed(() => analysis.value?.duration ?? 0)
  const current = computed(() => clips.value[starts.value.filter(s => s <= position.value).length - 1])
  const cue = computed(() => current.value?.cue ?? -1)
  const turn = computed(() => current.value?.turn ?? 0)
  const markers = computed(() => starts.value.filter((_, i) => clips.value[i].cue === 0))
  const recordings = shallowRef(new Map<string, Float32Array>())
  const custom = computed(() => clips.value.some(c => recordings.value.has(c.line)))
  const allCustom = computed(() => clips.value.every(c => recordings.value.has(c.line)))
  function hasVoice(reply: boolean) {
    return clips.value.some(c => Boolean(c.cue) === reply && recordings.value.has(c.line))
  }
  const cache = new Map<number, Float32Array>()
  let context: AudioContext | undefined
  let buffer: AudioBuffer | undefined
  let node: AudioBufferSourceNode | undefined
  let frame = 0, version = 0

  function audioContext() {
    return context ??= new AudioContext()
  }

  function pause() {
    cancelAnimationFrame(frame)
    playing.value = false
    if (node) {
      node.onended = null
      node.stop()
      node.disconnect()
      node = undefined
    }
  }

  function play() {
    if (!buffer || !context) return
    pause()
    if (position.value >= buffer.duration) position.value = 0
    const ctx = context
    void ctx.resume().catch(() => { pause(); problem.value = '请允许浏览器播放声音。' })
    const start = ctx.currentTime - position.value
    node = ctx.createBufferSource()
    node.buffer = buffer
    node.connect(ctx.destination)
    node.onended = () => { pause(); position.value = duration.value }
    node.start(0, position.value)
    playing.value = true
    function tick() {
      position.value = Math.min(duration.value, ctx.currentTime - start)
      frame = requestAnimationFrame(tick)
    }
    tick()
  }

  function seek(seconds: number) {
    position.value = seconds
    if (playing.value) {
      if (seconds >= duration.value) pause()
      else play()
    }
  }

  function rebuild() {
    if (!context || !clips.value.length || !clips.value.every(c => cache.has(c.id))) return
    pause()
    const rate = context.sampleRate
    const parts = clips.value.map(c => recordings.value.get(c.line) ?? cache.get(c.id)!)
    const data = compose(parts, rate, gap.value)
    const channels = stereo(data.pcm, data.starts, rate, clips.value.map(c => c.pan))
    buffer = context.createBuffer(2, data.pcm.length, rate)
    buffer.getChannelData(0).set(channels[0])
    buffer.getChannelData(1).set(channels[1])
    starts.value = data.starts
    analysis.value = loudness(data.pcm, rate)
    position.value = 0
  }

  async function load() {
    pause()
    const token = ++version
    buffer = undefined
    starts.value = []
    analysis.value = undefined
    problem.value = ''
    position.value = 0
    if (!clips.value.length) return
    try {
      const ctx = audioContext()
      await Promise.all(clips.value.map(async ({id}) => {
        if (cache.has(id)) return
        const response = await fetch('/audio/' + id + '.wav')
        if (!response.ok) throw new Error()
        const sound = await ctx.decodeAudioData(await response.arrayBuffer())
        cache.set(id, sound.getChannelData(0))
      }))
      if (token === version) {
        rebuild()
        if (roles.value.length > 1) play()
      }
    } catch {
      if (token === version) problem.value = '音频加载失败，可重试或直接查看原文。'
    }
  }
  async function accept(blob: Blob, current: () => boolean, reply: boolean) {
    const ctx = context
    if (!ctx) return false
    const scene = clips.value
    const result = await ctx.decodeAudioData(await blob.arrayBuffer())
    if (!current() || scene !== clips.value || ctx.state === 'closed') return false
    const sample = trimRecording(result.getChannelData(0), ctx.sampleRate)
    if (!sample) return false
    const targets = reply ? scene.slice(1) : scene.slice(0,1)
    let parts = [sample]
    if (targets.length === 2) {
      const [a,b] = targets.map(c => cache.get(c.id)!.length)
      parts = splitReply(sample, ctx.sampleRate, a/(a+b))
    }
    const updated = new Map(recordings.value)
    targets.forEach((c, i) => updated.set(c.line, parts[i]))
    recordings.value = updated
    return true
  }
  function restore() {
    const remaining = new Map(recordings.value)
    for (const clip of clips.value) remaining.delete(clip.line)
    recordings.value = remaining
  }
  watch(chapter, () => { recordings.value = new Map() })
  watch(recordings, rebuild)
  watch(clips, load, { immediate: true })
  watch(gap, rebuild)
  onBeforeUnmount(() => { version++; pause(); void context?.close() })
  return { turn, markers, restore, audioContext, custom, allCustom, hasVoice, accept, gap, position, playing, problem, analysis, duration, cue, play, seek, pause, load }
}
