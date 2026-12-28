<template>
  <div class="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-400/40 dark:bg-red-500/10 dark:text-red-200" role="alert">
    <p v-if="hint" class="font-medium">{{ hint }}</p>
    <p v-if="message" class="break-words" :class="hint && 'mt-1 text-xs opacity-80'">{{ message }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { INTERRUPTED } from '@/studio/types'

/** 先用一句话说明原因和下一步，再附上接口返回的原文 */
const props = defineProps<{ message?: string; status?: number }>()
const { t } = useI18n()
const hint = computed(() => {
  const { status, message } = props
  if (status === INTERRUPTED) return t('studio.errors.interrupted')
  if (status === 0) return t('studio.errors.network')
  if (status === 401) return t('studio.errors.key')
  if (status === 402 || status === 403) return t('studio.errors.denied')
  if (status === 404) return t('studio.errors.unavailable')
  if (status === 413) return t('studio.errors.tooLarge')
  if (status === 429) return t('studio.errors.busy')
  if (status === 503) return t('studio.errors.noAccount')
  if (status && status >= 500) return t('studio.errors.upstream')
  return message ? '' : t('studio.errors.unknown')
})
</script>
