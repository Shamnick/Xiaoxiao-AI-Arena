<template>
  <section>
    <h4 class="text-sm font-semibold text-gray-900 dark:text-white">{{ title }}</h4>
    <dl class="mt-1 divide-y divide-gray-200 dark:divide-primary-400/15">
      <div v-for="item in items" :key="item.name" class="py-3">
        <dt class="flex flex-wrap items-baseline gap-x-3">
          <code class="break-all font-mono text-sm font-semibold text-gray-900 dark:text-white">{{ item.name }}</code>
          <span class="font-mono text-xs text-gray-500 dark:text-dark-300">{{ item.type }}</span>
          <span v-if="item.required" class="text-xs text-amber-700 dark:text-amber-300">{{ t('apiDocs.required') }}</span>
        </dt>
        <dd class="mt-1 break-words text-sm leading-relaxed text-gray-600 dark:text-dark-200">{{ pick(item.desc) }}</dd>
      </div>
    </dl>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { DocParam, Localized } from '@/docs/types'

defineProps<{ title: string; items: DocParam[] }>()
const { t, locale } = useI18n()
const pick = (text: Localized) => (locale.value === 'zh' ? text.zh : text.en)
</script>
