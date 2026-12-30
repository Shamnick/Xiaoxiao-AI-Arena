<template>
  <span class="inline-block shrink-0 rounded-md px-2 py-0.5 text-center font-mono text-xs font-bold" :class="tone">{{ method }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ method: string }>()
const tone = computed(() => {
  if (props.method === 'GET') return 'bg-primary-400/20 text-primary-800 dark:text-primary-200'
  if (props.method === 'DELETE') return 'bg-red-500/15 text-red-700 dark:text-red-300'
  return 'bg-neon-500/20 text-neon-700 dark:text-neon-300'
})
</script>
