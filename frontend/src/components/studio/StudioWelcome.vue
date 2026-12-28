<template>
  <div class="flex h-full min-h-[18rem] flex-col items-center justify-center px-4 py-10 text-center">
    <h2 class="text-neon text-2xl font-black sm:text-3xl">{{ title }}</h2>
    <p class="mt-3 max-w-xl leading-relaxed text-gray-600 dark:text-dark-200">{{ desc }}</p>
    <ul class="mt-7 flex max-w-3xl flex-wrap justify-center gap-2.5">
      <li v-for="example in examples" :key="example">
        <button type="button" class="rounded-xl border border-gray-200 px-4 py-2.5 text-left text-sm text-gray-700 transition-colors hover:border-primary-500 hover:text-primary-800 dark:border-primary-400/25 dark:text-dark-100 dark:hover:border-neon-400 dark:hover:text-white" @click="emit('pick', example)">{{ example }}</button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
defineProps<{ title: string; desc: string; examples: string[] }>()
const emit = defineEmits<{ pick: [example: string] }>()
</script>
