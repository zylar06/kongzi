<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import Icon from './Icon.vue'
import InquiryScene from './lesson/InquiryScene.vue'
import '@fontsource/ma-shan-zheng/chinese-simplified-400.css'
import './lesson/room.css'

const fullscreen = ref(!!document.fullscreenElement)
const supported = document.fullscreenEnabled
const message = ref('')

function syncFullscreen() {
  fullscreen.value = !!document.fullscreenElement
  message.value = ''
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    message.value = '浏览器未允许全屏，可使用浏览器菜单切换。'
  }
}
document.addEventListener('fullscreenchange', syncFullscreen)
onBeforeUnmount(() => document.removeEventListener('fullscreenchange', syncFullscreen))
</script>

<template>
  <div class="nocturne">
    <header class="site-header">
      <div class="brand"><span aria-hidden="true" class="seal">孔</span>孔子问答<span class="section-name">我来问</span></div>
      <div class="screen-actions">
        <span v-if="message" role="status">{{ message }}</span>
        <button v-if="supported" class="text-button" @click="toggleFullscreen">
          <Icon :name="fullscreen ? 'collapse' : 'expand'" />
          {{ fullscreen ? '退出全屏' : '全屏' }}
        </button>
      </div>
    </header>
    <main id="room" class="room">
      <InquiryScene/>
    </main>
  </div>
</template>
