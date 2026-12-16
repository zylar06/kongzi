<script setup lang="ts">
withDefaults(defineProps<{ name: string; size?: number }>(), { size: 18 })
const paths: Record<string, string> = {
  flip: 'M10 3 4 5v14l6 2zM14 3l6 2v5M14 21l6-2v-4M16 9l-3 3 3 3M13 12h7q3 0 2-3',
  draw: 'M4 8h4v13H4zM10 3h4v15h-4zM16 8h4v13h-4zM5 11h2m4-5h2m4 5h2',
  order: 'M5 3 2 19l4 1L9 4zM12 4h3v16h-3zM19 4h3v16h-3zM12 7h10M12 17h10',
  muted: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
  ink: 'M6 14 18 2a2.6 2.6 0 0 1 4 3L10 17M6 14c-4 0-2 6-5 7 6 1 10-1 9-5l-4-2ZM15 6l3 3',
  orbit: 'M4 8C-3 13 5 17 12 17s15-4 8-9M8 7l-4 1 1 4M12 4a5 5 0 1 1-.01 0M12 17v4',
  collapse: 'M10 3v7H3m11-7v7h7M3 14h7v7m4 0v-7h7',
  expand: 'M3 10V3h7m4 0h7v7m0 4v7h-7m-4 0H3v-7',
  play: 'M7 4l13 8-13 8z',
  stop: 'M6 6h12v12H6Z',
  audio: 'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  refresh: 'M3 4v6h6M3 10a9 9 0 0 1 16-4l2 3m0 11v-6h-6m6 0a9 9 0 0 1-16 4l-2-3',
  insert: 'M5 18 19 4M7 4h12v12',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5M12 8h.01',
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
