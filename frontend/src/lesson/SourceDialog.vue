<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { Role } from '../api'
import Icon from '../Icon.vue'
import ReadAloud from '../ReadAloud.vue'

const { role } = defineProps<{ role: Role }>()
const passage = role.source
// 本地底本在冉有的答语末尾漏了收引号。只校正显示标点，保留原始数据。
const text = passage.id === 'ly-11-022'
  ? passage.text.replace('闻斯行之。公西华曰', '闻斯行之。”公西华曰')
  : passage.text
const quote = role.clips.map(([, line]) => line).join('')
// 先找当前弟子，跳过同章中其他人的话，再定位这次播放的答语。
const start = text.indexOf(quote, text.indexOf(role.name + role.verb))
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
onMounted(() => dialog.value?.showModal())
</script>

<template>
  <dialog ref="dialog" class="source-dialog" aria-labelledby="source-title" @close="emit('close')">
    <header>
      <h2 id="source-title">《{{ passage.book }}》{{ passage.chapter }} · 第 {{ passage.section }} 章</h2>
      <button class="text-button" aria-label="关闭原文" @click="dialog?.close()"><Icon name="close" :size="22"/></button>
    </header>
    <p class="original" v-if="start >= 0">{{ text.slice(0, start) }}<mark>{{ quote }}</mark>{{ text.slice(start + quote.length) }}</p>
    <p class="original" v-else>{{ text }}</p>
    <p class="source-note">{{ role.name }}问 · 今解　{{ role.meaning }}</p>
    <p v-if="passage.note" class="source-note">项目释义 · {{ passage.note }}</p>
    <small v-if="text !== passage.text" class="edition-note">底本「闻斯行之。」后缺少引号，本页已补。</small>
    <footer>
      <ReadAloud :src="`/audio/${passage.id}.mp3`" />
      <a class="text-button" :href="passage.source_url" target="_blank" rel="noopener noreferrer">查看原始资料<Icon name="external" :size="15"/></a>
    </footer>
  </dialog>
</template>
