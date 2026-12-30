<template>
  <nav :aria-label="t('success.next')">
    <p class="mb-2.5 text-sm font-medium text-gray-700 dark:text-dark-100">{{ t('success.next') }}</p>
    <div class="grid gap-3 sm:grid-cols-3">
      <router-link
        v-for="step in STEPS"
        :key="step.key"
        :to="step.to"
        class="flex items-center gap-2.5 rounded-xl border border-gray-200 px-3 py-3 text-sm font-medium text-gray-700 transition-colors hover:border-primary-400 hover:text-gray-950 dark:border-primary-400/20 dark:text-dark-100 dark:hover:text-white"
      >
        <Icon :name="step.icon" size="sm" class="shrink-0 text-primary-600 dark:text-primary-300" />{{ t(`success.steps.${step.key}`) }}
      </router-link>
    </div>
  </nav>
</template>

<script setup lang="ts">
/** 充值或兑换成功后的下一步入口 */
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'

const STEPS = [
  { key: 'studio', to: '/studio', icon: 'sparkles' },
  { key: 'keys', to: '/keys', icon: 'key' },
  { key: 'docs', to: '/docs', icon: 'book' }
] as const
const { t } = useI18n()
</script>
