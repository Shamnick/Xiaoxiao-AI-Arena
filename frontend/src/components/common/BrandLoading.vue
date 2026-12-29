<template>
  <div class="relative overflow-hidden rounded-2xl border border-gray-200/70 dark:border-dark-700 p-6" role="status" :aria-label="t('common.loading')">
    <KnotMark
      class="pointer-events-none absolute -right-8 -top-10 h-44 w-44 text-primary-500/[0.08] dark:text-primary-300/[0.1] animate-[spin_18s_linear_infinite]"
    />
    <span class="sr-only">{{ t('common.loading') }}</span>
    <div v-if="title" class="mb-4 h-5 w-40 rounded-lg bg-gray-200 dark:bg-dark-700 animate-pulse"></div>
    <div class="grid gap-4" :class="gridClass">
      <div v-for="index in count" :key="index" class="rounded-xl border border-gray-100 dark:border-dark-800 p-4 space-y-3">
        <div class="h-4 w-1/3 rounded bg-gray-200 dark:bg-dark-700 animate-pulse"></div>
        <div class="h-7 w-2/3 rounded bg-gray-100 dark:bg-dark-800 animate-pulse"></div>
        <div class="h-3 w-1/2 rounded bg-gray-100 dark:bg-dark-800 animate-pulse"></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import KnotMark from '@/components/brand/KnotMark.vue'

const { t } = useI18n()

const props = withDefaults(defineProps<{
  count?: number
  columns?: 1 | 2 | 3 | 4
  title?: boolean
}>(), {
  count: 3,
  columns: 3,
  title: true
})

const gridClass = computed(() => {
  const map: Record<number, string> = {
    1: 'grid-cols-1',
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-3',
    4: 'grid-cols-2 lg:grid-cols-4'
  }
  return map[props.columns]
})
</script>
