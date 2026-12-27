<template>
  <!-- 品牌字形「小」：左点、竖钩、右点。active 高亮其中一笔，用来表示三步中的当前一步。 -->
  <svg viewBox="96 128 320 264" fill="none" stroke="currentColor" stroke-width="46" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path
      v-for="(stroke, index) in STROKES"
      :key="index"
      :d="stroke"
      class="transition-[stroke,opacity] duration-300"
      :class="active === undefined ? '' : active === index ? 'stroke-amber-400' : 'opacity-20'"
    />
  </svg>
</template>

<script setup lang="ts">
const STROKES = ['M162 224l-44 76', 'M256 150v168c0 34-20 52-54 52h-14', 'M350 224l44 76']

defineProps<{ active?: number }>()
</script>
