<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import Icon from './Icon.vue'

defineProps<{ src: string }>()
const player = ref<HTMLAudioElement>()
const active = ref(false), failed = ref(false)

async function toggle() {
  const audio = player.value
  if (!audio) return
  if (!audio.paused) {
    audio.pause()
    audio.currentTime = 0
    return
  }
  if (failed.value) audio.load()
  failed.value = false
  try { await audio.play() }
  catch { failed.value = true }
}
onBeforeUnmount(() => player.value?.pause())
</script>
<template>
  <audio ref="player" :src="src" preload="none" @playing="active=true" @pause="active=false" @error="failed=true; active=false" />
  <button class="text-button" @click="toggle">
    <Icon name="audio" :size="16" />{{ active ? '停止朗读' : failed ? '朗读失败，重试' : '朗读原文' }}
  </button>
</template>
