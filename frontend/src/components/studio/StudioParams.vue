<template>
  <div class="space-y-5">
    <label class="block">
      <span class="input-label">{{ t('studio.params.system') }}</span>
      <textarea v-model="text.system" rows="3" class="input" :placeholder="t('studio.params.systemPlaceholder')"></textarea>
    </label>
    <div class="grid grid-cols-2 gap-3">
      <label class="block">
        <span class="input-label">{{ t('studio.params.temperature') }}</span>
        <input :value="text.temperature ?? ''" type="number" min="0" max="2" step="0.1" class="input" :placeholder="t('studio.params.default')" @input="text.temperature = number($event)" />
      </label>
      <label class="block">
        <span class="input-label">{{ t('studio.params.maxTokens') }}</span>
        <input :value="text.maxTokens ?? ''" type="number" min="1" step="1" class="input" :placeholder="t('studio.params.default')" @input="text.maxTokens = number($event)" />
      </label>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { TextOptions } from '@/studio/types'

/** 媒体类参数直接放在生成表单里，侧栏只留对话参数 */
const text = defineModel<TextOptions>('text', { required: true })
const { t } = useI18n()

function number(event: Event) {
  const value = (event.target as HTMLInputElement).valueAsNumber
  return Number.isFinite(value) ? value : null
}
</script>
