<template>
  <div class="heading" :class="!start && 'mx-auto max-w-4xl text-center'">
    <p class="font-mono text-xs tracking-[0.42em] text-primary-400" aria-hidden="true">{{ eyebrow }}</p>
    <h2 class="mt-4 whitespace-pre-line text-balance font-display font-black !leading-[1.18]" :class="large ? 'text-5xl sm:text-7xl' : start ? 'text-4xl sm:text-5xl' : 'text-4xl sm:text-6xl'">
      {{ title }}<span class="text-neon">{{ accent }}</span>
    </h2>
    <p v-if="desc" class="mt-5 text-lg leading-relaxed text-dark-200" :class="!start && 'mx-auto max-w-2xl'">{{ desc }}</p>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  eyebrow: string
  title: string
  /** 标题中用霓虹渐变强调的后半句 */
  accent: string
  desc?: string
  start?: boolean
  large?: boolean
}>()
</script>

<style scoped>
.heading .text-neon { filter: drop-shadow(0 0 22px rgba(150, 90, 255, 0.45)); }
</style>
