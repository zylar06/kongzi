import { onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'
import { rmsDb } from './signal'

const limit = 8

export function useVoice(speaker: Ref<number>, audioContext: () => AudioContext, accept: (blob: Blob, current: () => boolean) => Promise<boolean>) {
  const recording = ref(false), waiting = ref(false), hint = ref('')
  let recorder: MediaRecorder | undefined
  let timer: number | undefined
  let session = 0

  const seconds = ref(0), micDb = ref(-100)
  const levels = shallowRef<number[]>([])
  let input: MediaStreamAudioSourceNode | undefined
  let frame = 0

  function monitor(ctx: AudioContext, stream: MediaStream) {
    // 只读时域数据，不接扬声器，避免投影教室里麦克风啸叫。
    const meter = ctx.createAnalyser()
    meter.fftSize = 2048
    input = ctx.createMediaStreamSource(stream)
    input.connect(meter)
    const samples = new Float32Array(meter.fftSize)
    const startTime = performance.now()
    const history = Array<number>(160).fill(-100)
    let previous = -1
    function sample(now: number) {
      const elapsed = Math.max(0, now - startTime)
      const index = Math.floor(elapsed / 50)
      if (index !== previous) {
        previous = index
        meter.getFloatTimeDomainData(samples)
        seconds.value = Math.min(limit, elapsed / 1000)
        micDb.value = rmsDb(samples)
        history.shift()
        history.push(micDb.value)
        levels.value = history.slice()
      }
      frame = requestAnimationFrame(sample)
    }
    sample(startTime)
  }
  function release() {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    input?.disconnect()
    input = undefined
    levels.value = []
    micDb.value = -100
    seconds.value = 0
  }
  function stop() {
    release()
    if (recorder?.state === 'recording') {
      waiting.value = true
      recorder.stop()
    }
    recorder?.stream.getTracks().forEach(track => track.stop())
    recording.value = false
  }
  function discard() {
    session++
    stop()
    recorder = undefined
    waiting.value = false
    hint.value = ''
  }
  watch(speaker, discard)
  onBeforeUnmount(discard)

  async function start() {
    discard()
    const token = session
    waiting.value = true
    let stream: MediaStream | undefined
    try {
      const ctx = audioContext()
      await ctx.resume()
      if (token !== session) return
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (token !== session) {
        stream.getTracks().forEach(t => t.stop())
        return
      }
      const mic = recorder = new MediaRecorder(stream)
      const chunks: Blob[] = []
      mic.ondataavailable = event => chunks.push(event.data)
      mic.onstop = async () => {
        mic.stream.getTracks().forEach(t => t.stop())
        if (session !== token) return
        release()
        recording.value = false
        waiting.value = true
        try {
          const ok = await accept(new Blob(chunks, { type: mic.mimeType }), () => session === token)
          if (session === token && !ok) hint.value = '未检测到足够声音，请靠近麦克风重录。'
        } catch {
          if (session === token) hint.value = '录音解码失败，请重试或使用示范音。'
        } finally {
          if (session === token) waiting.value = false
        }
      }
      monitor(ctx, stream)
      mic.start()
      recording.value = true
      timer = window.setTimeout(stop, limit * 1000)
    } catch {
      stream?.getTracks().forEach(t => t.stop())
      if (session === token) {
        release()
        hint.value = '麦克风不可用，请检查权限或使用示范音。'
      }
    } finally {
      if (session === token) waiting.value = false
    }
  }
  return { seconds, levels, micDb, limit, recording, waiting, hint, start, stop, discard }
}
