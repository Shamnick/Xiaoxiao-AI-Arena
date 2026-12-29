<template>
  <section v-if="!onboardingTaskState.dismissed" class="card p-5 sm:p-6" :aria-label="t('features.checklist.title')">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-lg font-bold text-gray-900 dark:text-white">{{ t('features.checklist.title') }}</h2>
        <p class="mt-1 text-sm text-gray-500 dark:text-dark-300">{{ t('features.checklist.subtitle') }}</p>
      </div>
      <div class="flex items-center gap-3">
        <span class="text-sm font-semibold tabular-nums text-primary-700 dark:text-primary-300">{{ t('features.checklist.progress', { done: doneCount, total: steps.length }) }}</span>
        <button type="button" class="text-xs text-gray-400 hover:text-gray-700 dark:hover:text-dark-100" @click="dismissOnboardingChecklist">{{ t('features.checklist.dismiss') }}</button>
      </div>
    </div>

    <div class="mt-4 h-1.5 overflow-hidden rounded-full bg-gray-100 dark:bg-dark-800">
      <div class="h-full rounded-full bg-gradient-to-r from-primary-400 to-neon-400 transition-all duration-500" :style="{ width: `${progressPercent}%` }"></div>
    </div>

    <p v-if="doneCount === steps.length" class="mt-4 flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-300">
      <Icon name="checkCircle" size="sm" />{{ t('features.checklist.allDone') }}
    </p>
    <ol v-else class="mt-4 grid gap-3 sm:grid-cols-2">
      <li
        v-for="step in steps"
        :key="step.id"
        class="flex items-start gap-3 rounded-xl border p-3.5 transition-colors"
        :class="step.done ? 'border-primary-400/40 bg-primary-400/5' : 'border-gray-200 dark:border-primary-400/20'"
      >
        <span
          class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold"
          :class="step.done ? 'border-primary-500 bg-primary-500 text-white' : 'border-gray-300 text-gray-400 dark:border-dark-600'"
          aria-hidden="true"
        >
          <Icon v-if="step.done" name="check" size="xs" />
          <template v-else>{{ step.index }}</template>
        </span>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-semibold text-gray-900 dark:text-white" :class="{ 'line-through opacity-60': step.done }">{{ step.title }}</p>
          <p class="mt-0.5 text-xs text-gray-500 dark:text-dark-300">{{ step.desc }}</p>
        </div>
        <component
          :is="step.anchor ? 'a' : 'router-link'"
          v-if="!step.done"
          :to="step.anchor ? undefined : step.to"
          :href="step.anchor ? step.anchor : undefined"
          class="shrink-0 text-xs font-semibold text-primary-700 hover:underline dark:text-primary-300"
        >{{ step.action }}</component>
      </li>
    </ol>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import type { UserDashboardStats } from '@/api/usage'
import { FeatureFlags, isFeatureFlagEnabled } from '@/utils/featureFlags'
import { dismissOnboardingChecklist, onboardingTaskState } from '@/utils/onboardingTasks'

const props = defineProps<{ stats: UserDashboardStats }>()
const { t } = useI18n()

const steps = computed(() => {
  const plazaEnabled = isFeatureFlagEnabled(FeatureFlags.modelPlaza)
  return [
    {
      id: 'key',
      index: 1,
      title: t('features.checklist.steps.key'),
      desc: t('features.checklist.steps.keyDesc'),
      action: t('features.checklist.actions.key'),
      done: props.stats.total_api_keys > 0,
      to: '/keys',
      anchor: ''
    },
    {
      id: 'request',
      index: 2,
      title: t('features.checklist.steps.request'),
      desc: t('features.checklist.steps.requestDesc'),
      action: t('features.checklist.actions.request'),
      done: props.stats.total_requests > 0,
      to: plazaEnabled ? '/model-plaza' : '/studio',
      anchor: ''
    },
    {
      id: 'studio',
      index: 3,
      title: t('features.checklist.steps.studio'),
      desc: t('features.checklist.steps.studioDesc'),
      action: t('features.checklist.actions.studio'),
      done: onboardingTaskState.studio_created,
      to: '/studio',
      anchor: ''
    },
    {
      id: 'insight',
      index: 4,
      title: t('features.checklist.steps.insight'),
      desc: t('features.checklist.steps.insightDesc'),
      action: t('features.checklist.actions.insight'),
      done: onboardingTaskState.insight_viewed,
      to: '',
      anchor: '#usage-insights'
    }
  ]
})

const doneCount = computed(() => steps.value.filter((step) => step.done).length)
const progressPercent = computed(() => Math.round((doneCount.value / steps.value.length) * 100))
</script>
