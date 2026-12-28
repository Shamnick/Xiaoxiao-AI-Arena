<template>
  <BaseDialog :show="spec !== null" :title="t('studio.code.title')" width="wide" close-on-click-outside @close="emit('close')">
    <p class="mb-4 text-sm text-gray-600 dark:text-dark-200">{{ t('studio.code.desc') }}</p>
    <CodeSample v-if="spec" :spec="spec" />
  </BaseDialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BaseDialog from '@/components/common/BaseDialog.vue'
import CodeSample from './CodeSample.vue'
import type { RequestSpec } from '@/studio/types'

defineProps<{ spec: RequestSpec | null }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
</script>
