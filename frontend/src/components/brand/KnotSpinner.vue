<template>
  <!-- 整块区域的加载状态：暗色的结上有一段光沿三股依次流过。按钮里的小转圈不用它 -->
  <div class="flex flex-col items-center justify-center gap-3" role="status">
    <svg viewBox="20 4 280 248" fill="none" stroke="currentColor" :class="size === 'lg' ? 'h-14 w-16' : 'h-9 w-10'" class="text-primary-400" aria-hidden="true">
      <mask v-for="index in [0, 1, 2]" :id="`${id}-${index}`" :key="index" maskUnits="userSpaceOnUse" x="0" y="0" width="320" height="280">
        <rect width="320" height="280" fill="#fff" stroke="none" />
        <path v-for="other in [0, 1, 2].filter((value) => value !== index)" :key="other" :d="KNOT_CROSSINGS[other]" stroke="#000" stroke-width="51" />
      </mask>
      <g v-for="(strand, index) in KNOT_STRANDS" :key="index" :mask="`url(#${id}-${index})`" stroke-width="33">
        <path :d="strand" class="opacity-20" />
        <path :d="strand" pathLength="1" class="flow" :style="{ animationDelay: `${index * 0.5}s` }" />
      </g>
    </svg>
    <p v-if="label" class="text-sm text-gray-600 dark:text-dark-300">{{ label }}</p>
    <span v-else class="sr-only">{{ t('common.loading') }}</span>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { KNOT_CROSSINGS, KNOT_STRANDS } from './knotPaths'

withDefaults(defineProps<{ size?: 'md' | 'lg'; label?: string }>(), { size: 'md', label: '' })
const { t } = useI18n()
const id = useId()
</script>

<style scoped>
.flow { stroke-dasharray: 1; stroke-dashoffset: 1; animation: flow 1.5s linear infinite both; }
@keyframes flow {
  0% { stroke-dashoffset: 1; }
  33% { stroke-dashoffset: 0; }
  66%, 100% { stroke-dashoffset: -1; }
}
@keyframes breathe { 50% { opacity: 0.35; } }
/* 减少动效时不移动，只做缓慢明暗变化，仍能看出在加载 */
@media (prefers-reduced-motion: reduce) {
  html:not([data-motion='full']) .flow { stroke-dashoffset: 0; animation: breathe 2.4s ease-in-out infinite !important; animation-duration: 2.4s !important; }
}
html[data-motion='reduced'] .flow { stroke-dashoffset: 0; animation: breathe 2.4s ease-in-out infinite !important; }
</style>
