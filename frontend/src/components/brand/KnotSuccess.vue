<template>
  <!-- 成功动画：三股依次编入，最后合成完整的结。减少动效时直接显示完成的样子 -->
  <div class="knot-success relative mx-auto h-28 w-32" aria-hidden="true">
    <span class="halo absolute inset-0 rounded-full"></span>
    <svg viewBox="20 4 280 248" fill="none" class="relative h-full w-full overflow-visible">
      <defs>
        <linearGradient :id="`${id}-tone`" x1="20" y1="16" x2="300" y2="264" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="rgb(var(--c-primary-300))" />
          <stop offset="0.55" stop-color="rgb(var(--c-glow-mid))" />
          <stop offset="1" stop-color="rgb(var(--c-glow-end))" />
        </linearGradient>
        <mask v-for="index in [0, 1, 2]" :id="`${id}-${index}`" :key="index" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="280">
          <rect width="320" height="280" fill="#fff" />
          <path v-for="other in [0, 1, 2].filter((value) => value !== index)" :key="other" :d="KNOT_CROSSINGS[other]" stroke="#000" stroke-width="51" />
        </mask>
      </defs>
      <g v-for="(strand, index) in KNOT_STRANDS" :key="index" :mask="`url(#${id}-${index})`">
        <path :d="strand" pathLength="1" class="strand" :stroke="`url(#${id}-tone)`" stroke-width="33" :style="{ animationDelay: `${index * 0.32}s` }" />
      </g>
    </svg>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import { KNOT_CROSSINGS, KNOT_STRANDS } from './knotPaths'

const id = useId()
</script>

<style scoped>
.strand { stroke-dasharray: 1; stroke-dashoffset: 1; animation: weave-in 0.62s cubic-bezier(0.6, 0, 0.3, 1) forwards; }
.halo { background: radial-gradient(closest-side, rgb(var(--c-primary-400) / 0.4), transparent); opacity: 0; animation: bloom 1.1s 0.95s ease-out forwards; }
@keyframes weave-in { to { stroke-dashoffset: 0; } }
@keyframes bloom {
  0% { opacity: 0; transform: scale(0.6); }
  45% { opacity: 1; transform: scale(1.35); }
  100% { opacity: 0.65; transform: scale(1.15); }
}
@media (prefers-reduced-motion: reduce) {
  html:not([data-motion='full']) .strand { animation: none; stroke-dashoffset: 0; }
  html:not([data-motion='full']) .halo { animation: none; opacity: 0.65; }
}
html[data-motion='reduced'] .strand { animation: none; stroke-dashoffset: 0; }
html[data-motion='reduced'] .halo { animation: none; opacity: 0.65; }
</style>
