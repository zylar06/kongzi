import { computed, onBeforeUnmount, ref, watch, type ComputedRef } from 'vue'
import type { Passage } from '../api'

function localMandarin() {
  const voices = window.speechSynthesis?.getVoices().filter(v =>
    v.localService && /^(zh|cmn)(-|_|$)/i.test(v.lang) && !/HK|MO/i.test(v.lang))
  return voices?.find(v => /CN|Hans/i.test(v.lang)) ?? voices?.[0]
}

export function useReading(passage: ComputedRef<Passage | undefined>, recorded: Set<string>) {
  const playing = ref(false)
  const error = ref('')
  const label = computed(() => playing.value ? '停止朗读' : '朗读原文')
  let player: HTMLAudioElement | undefined
  let speech: SpeechSynthesisUtterance | undefined
  localMandarin() // 浏览器可能异步加载语音列表。

  function stop() {
    if (player) {
      player.pause()
      player = undefined
    }
    if (speech) {
      speech = undefined
      window.speechSynthesis.cancel()
    }
    playing.value = false
    error.value = ''
  }

  function speak(text: string) {
    const voice = localMandarin()
    if (!voice) {
      playing.value = false
      error.value = '此段需要本机中文语音，请在系统中安装普通话语音后重试。'
      return
    }
    // 明确指定本地语音，避免默认语音调用网络服务。
    const line = speech = new SpeechSynthesisUtterance(text)
    line.voice = voice
    line.lang = voice.lang
    line.rate = .88
    line.onend = () => {
      if (speech !== line) return
      speech = undefined
      playing.value = false
    }
    line.onerror = () => {
      if (speech !== line) return
      speech = undefined
      playing.value = false
      error.value = '本机语音朗读失败，请重试。'
    }
    window.speechSynthesis.speak(line)
  }

  async function toggle() {
    if (playing.value) return stop()
    const current = passage.value
    if (!current) return
    error.value = ''
    playing.value = true
    if (!recorded.has(current.id)) return speak(current.text)
    const audio = player = new Audio(`/audio/${current.id}.mp3`)
    audio.onended = () => { if (player === audio) stop() }
    const fallback = () => {
      if (player !== audio) return
      player = undefined
      speak(current.text)
    }
    audio.onerror = fallback
    try { await audio.play() }
    catch { fallback() }
  }

  watch(passage, stop)
  onBeforeUnmount(stop)
  return { playing, label, toggle, error, stop }
}
