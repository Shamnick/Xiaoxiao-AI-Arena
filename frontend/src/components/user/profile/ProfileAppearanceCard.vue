<template>
  <section class="card p-6" :aria-label="t('features.appearance.title')">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-lg font-bold text-gray-900 dark:text-white">{{ t('features.appearance.title') }}</h2>
        <p class="mt-1 text-sm text-gray-500 dark:text-dark-300">{{ t('features.appearance.desc') }}</p>
      </div>
      <button type="button" class="btn btn-secondary btn-sm" @click="resetAppearance">{{ t('features.appearance.reset') }}</button>
    </div>

    <div class="mt-5 space-y-5">
      <div class="flex items-start justify-between gap-4 rounded-xl border border-gray-200 p-4 dark:border-primary-400/20">
        <div>
          <p class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('features.appearance.reducedMotion') }}</p>
          <p class="mt-0.5 text-xs text-gray-500 dark:text-dark-300">{{ t('features.appearance.reducedMotionDesc') }}</p>
        </div>
        <button
          type="button"
          role="switch"
          :aria-checked="prefs.reducedMotion"
          :aria-label="t('features.appearance.reducedMotion')"
          class="relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
          :class="prefs.reducedMotion ? 'bg-primary-500' : 'bg-gray-300 dark:bg-dark-600'"
          @click="setReducedMotion(!prefs.reducedMotion)"
        >
          <span
            class="inline-block h-4 w-4 rounded-full bg-white shadow transition-transform"
            :class="prefs.reducedMotion ? 'translate-x-6' : 'translate-x-1'"
          ></span>
        </button>
      </div>

      <div>
        <p class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('features.appearance.accent') }}</p>
        <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" :aria-label="t('features.appearance.accent')">
          <button
            v-for="tone in ACCENT_TONES"
            :key="tone"
            type="button"
            role="radio"
            :aria-checked="prefs.accent === tone"
            class="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-sm transition-colors"
            :class="prefs.accent === tone ? 'border-primary-500 bg-primary-500/10 font-semibold text-gray-900 dark:text-white' : 'border-gray-200 text-gray-600 hover:border-primary-400/60 dark:border-primary-400/20 dark:text-dark-200'"
            @click="setAccentTone(tone)"
          >
            <span class="h-4 w-4 shrink-0 rounded-full" :style="{ background: swatch(tone) }" aria-hidden="true"></span>
            <span class="min-w-0 truncate">{{ t(`features.appearance.accents.${tone}`) }}</span>
            <Icon v-if="prefs.accent === tone" name="check" size="xs" class="ml-auto shrink-0 text-primary-600 dark:text-primary-300" />
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import { ACCENT_TONES, resetAppearance, setAccentTone, setReducedMotion, useAppearance, type AccentTone } from '@/utils/appearance'

const { t } = useI18n()
const { prefs } = useAppearance()

function swatch(tone: AccentTone): string {
  switch (tone) {
    case 'aurora':
      return 'linear-gradient(135deg, #34d399, #22d3ee 55%, #6366f1)'
    case 'sunset':
      return 'linear-gradient(135deg, #f59e0b, #f97316 55%, #e11d48)'
    case 'sakura':
      return 'linear-gradient(135deg, #f9a8d4, #ec4899 55%, #8b5cf6)'
    default:
      return 'linear-gradient(135deg, #22d3ee, #9b8cff 55%, #f03dff)'
  }
}
</script>
