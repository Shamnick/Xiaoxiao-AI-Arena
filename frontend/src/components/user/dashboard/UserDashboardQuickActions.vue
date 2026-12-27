<template>
  <nav class="card p-3" :aria-label="t('dashboard.quickActions')">
    <h2 class="px-3 pb-2 pt-3 font-semibold text-gray-900 dark:text-white">{{ t('dashboard.quickActions') }}</h2>
    <router-link
      v-for="action in actions"
      :key="action.to"
      :to="action.to"
      class="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-gray-100 dark:hover:bg-dark-800"
    >
      <Icon :name="action.icon" size="md" class="shrink-0 text-primary-700 dark:text-primary-300" />
      <span class="min-w-0">
        <span class="block text-sm font-medium text-gray-900 dark:text-white">{{ action.title }}</span>
        <span class="block text-xs text-gray-500 dark:text-dark-300">{{ action.desc }}</span>
      </span>
    </router-link>
  </nav>
</template>

<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import { useBatchImageAccess } from '@/composables/useBatchImageAccess'

const { t } = useI18n()
const { canUseBatchImage, refreshBatchImageAccess } = useBatchImageAccess()

const actions = computed(() => [
  { to: '/arena', icon: 'trophy' as const, title: t('dashboard.compareModels'), desc: t('dashboard.compareModelsDesc') },
  { to: '/keys', icon: 'key' as const, title: t('dashboard.createApiKey'), desc: t('dashboard.generateNewKey') },
  { to: '/usage', icon: 'chart' as const, title: t('dashboard.viewUsage'), desc: t('dashboard.checkDetailedLogs') },
  ...(canUseBatchImage.value
    ? [{ to: '/batch-image', icon: 'sparkles' as const, title: t('dashboard.batchImageAgent'), desc: t('dashboard.batchImageAgentDesc') }]
    : []),
  { to: '/redeem', icon: 'gift' as const, title: t('dashboard.redeemCode'), desc: t('dashboard.addBalanceWithCode') }
])

onMounted(() => {
  void refreshBatchImageAccess()
})
</script>
