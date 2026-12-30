<template>
  <!-- 品牌图形：三股编成一个没有断点的结。active 高亮其中一股，用来表示三步中的当前一步。 -->
  <svg viewBox="20 4 280 248" fill="none" stroke="currentColor" stroke-width="33" aria-hidden="true">
    <!-- 每股在另外两股从上方穿过的地方留出空隙 -->
    <mask v-for="index in [0, 1, 2]" :id="`${id}-${index}`" :key="index" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="280">
      <rect width="320" height="280" fill="#fff" stroke="none" />
      <path v-for="other in [0, 1, 2].filter((value) => value !== index)" :key="other" :d="KNOT_CROSSINGS[other]" stroke="#000" stroke-width="51" />
    </mask>
    <path
      v-for="(strand, index) in KNOT_STRANDS"
      :key="index"
      :d="strand"
      :mask="`url(#${id}-${index})`"
      class="transition-[stroke,opacity] duration-300"
      :class="active === undefined ? '' : active === index ? 'stroke-primary-300' : 'opacity-25'"
    />
  </svg>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import { KNOT_CROSSINGS, KNOT_STRANDS } from './knotPaths'

defineProps<{ active?: number }>()
const id = useId()
</script>
