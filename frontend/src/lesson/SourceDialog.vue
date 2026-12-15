<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { citation, type Match } from './search'
import Icon from '../Icon.vue'

const { match } = defineProps<{ match: Match }>()
const { passage, start, end } = match
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const mark = ref<HTMLElement>()
onMounted(() => {
  dialog.value?.showModal()
  mark.value?.scrollIntoView({ block: 'nearest' })
})
</script>

<template>
  <dialog ref="dialog" class="source-dialog" aria-labelledby="source-title" @close="emit('close')">
    <header>
      <h2 id="source-title">{{ citation(passage) }}</h2>
      <button class="text-button" aria-label="关闭原文" @click="dialog?.close()"><Icon name="close" :size="22"/></button>
    </header>
    <div class="source-body">
      <p class="original">{{ passage.text.slice(0, start) }}<mark v-if="end > start" ref="mark">{{ passage.text.slice(start, end) }}</mark>{{ passage.text.slice(end) }}</p>
      <p v-if="passage.note" class="source-note">项目释义（待复核）　{{ passage.note }}</p>
    </div>
    <footer>
      <slot/>
      <a class="text-button" :href="passage.source_url" target="_blank" rel="noopener noreferrer">查看底本<Icon name="external" :size="15"/></a>
    </footer>
  </dialog>
</template>
