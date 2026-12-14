<script setup lang="ts">
withDefaults(defineProps<{ name: string; size?: number }>(), { size: 18 })
const paths: Record<string, string> = {
  ink: 'M6 14 18 2a2.6 2.6 0 0 1 4 3L10 17M6 14c-4 0-2 6-5 7 6 1 10-1 9-5l-4-2ZM15 6l3 3',
  ensemble: 'M3 9v6m4-10v14m5-16v18m5-15v12m4-9v6',
  orbit: 'M4 8C-3 13 5 17 12 17s15-4 8-9M8 7l-4 1 1 4M12 4a5 5 0 1 1-.01 0M12 17v4',
  collapse: 'M10 3v7H3m11-7v7h7M3 14h7v7m4 0v-7h7',
  expand: 'M3 10V3h7m4 0h7v7m0 4v7h-7m-4 0H3v-7',
  mic: 'M9 5a3 3 0 1 1 6 0v6a3 3 0 1 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8',
  play: 'M7 4l13 8-13 8z',
  pause: 'M8 5v14M16 5v14',
  audio: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  tune: 'M3 6h4m4 0h10M3 18h10m4 0h4M3 12h12m4 0h2M11 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M19 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  replay: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  minus: 'M5 12h14',
  plus: 'M12 5v14M5 12h14',
  book: 'M12 5v15M12 5C8 2 3 3 3 3v15s5-1 9 2c4-3 9-2 9-2V3s-5-1-9 2Z',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  external: 'M14 3h7v7m0-7L10 14M10 3H4a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-6',
  close: 'm6 6 12 12M6 18 18 6',
  chevron: 'm9 5 7 7-7 7',
}
</script>
<template><svg :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="paths[name] || paths.arrow" /></svg></template>
