<template>
  <div class="space-y-6">
    <!-- Date Range Filter -->
    <div class="card p-4">
      <div class="flex flex-wrap items-center gap-4">
        <div class="flex items-center gap-2">
          <span class="text-sm font-medium text-gray-700 dark:text-gray-300">{{ t('dashboard.timeRange') }}:</span>
          <DateRangePicker :start-date="startDate" :end-date="endDate" @update:startDate="$emit('update:startDate', $event)" @update:endDate="$emit('update:endDate', $event)" @change="$emit('dateRangeChange', $event)" />
        </div>
        <button @click="$emit('refresh')" :disabled="loading" class="btn btn-secondary">
          {{ t('common.refresh') }}
        </button>
        <div class="ml-auto flex items-center gap-2">
          <span class="text-sm font-medium text-gray-700 dark:text-gray-300">{{ t('dashboard.granularity') }}:</span>
          <div class="w-28">
            <Select :model-value="granularity" :options="[{value:'day', label:t('dashboard.day')}, {value:'hour', label:t('dashboard.hour')}]" @update:model-value="$emit('update:granularity', $event)" @change="$emit('granularityChange')" />
          </div>
        </div>
      </div>
    </div>

    <!-- Charts Grid -->
    <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <!-- Model Distribution Chart -->
      <div class="card relative overflow-hidden p-4">
        <div v-if="loading" class="absolute inset-0 z-10 flex items-center justify-center bg-white/50 backdrop-blur-sm dark:bg-dark-800/50">
          <LoadingSpinner size="md" />
        </div>
        <h3 class="mb-4 text-sm font-semibold text-gray-900 dark:text-white">{{ t('dashboard.modelDistribution') }}</h3>
        <div v-if="!modelData" class="flex h-48 items-center justify-center text-sm text-gray-500 dark:text-gray-400">{{ t('dashboard.noDataAvailable') }}</div>
        <div v-else class="flex flex-col items-center gap-4 sm:flex-row sm:gap-5">
          <div class="h-40 w-40 shrink-0">
            <Doughnut :data="modelData" :options="doughnutOptions" />
          </div>
          <div class="max-h-72 w-full min-w-0 flex-1 overflow-auto">
            <table class="w-full text-xs">
              <thead>
                <tr class="text-gray-500 dark:text-gray-400">
                  <th class="pb-2 text-left">{{ t('dashboard.model') }}</th>
                  <th class="whitespace-nowrap pb-2 pl-2.5 text-right">{{ t('dashboard.requests') }}</th>
                  <th class="whitespace-nowrap pb-2 pl-2.5 text-right">{{ t('dashboard.tokens') }}</th>
                  <th class="whitespace-nowrap pb-2 pl-2.5 text-right">{{ t('dashboard.actual') }}</th>
                  <th class="whitespace-nowrap pb-2 pl-2.5 text-right">{{ t('dashboard.standard') }}</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(model, index) in rankedModels" :key="model.model" class="border-t border-gray-100 dark:border-dark-700">
                  <td class="max-w-[140px] truncate py-1.5 font-medium text-gray-900 dark:text-white" :title="model.model"><span class="mr-1.5 inline-block h-2 w-2 rounded-sm" :style="{ backgroundColor: seriesColor(index) }"></span>{{ model.model }}</td>
                  <td class="whitespace-nowrap py-1.5 pl-2.5 text-right text-gray-600 dark:text-gray-400">{{ formatNumber(model.requests) }}</td>
                  <td class="whitespace-nowrap py-1.5 pl-2.5 text-right text-gray-600 dark:text-gray-400">{{ formatTokens(model.total_tokens) }}</td>
                  <td class="whitespace-nowrap py-1.5 pl-2.5 text-right font-medium text-gray-900 dark:text-white">${{ formatCost(model.actual_cost) }}</td>
                  <td class="whitespace-nowrap py-1.5 pl-2.5 text-right text-gray-400 dark:text-gray-500">${{ formatCost(model.cost) }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Token Usage Trend Chart -->
      <TokenUsageTrend :trend-data="trend" :loading="loading" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { foldTail, useChartTheme } from '@/composables/useChartTheme'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import DateRangePicker from '@/components/common/DateRangePicker.vue'
import Select from '@/components/common/Select.vue'
import { Doughnut } from 'vue-chartjs'
import TokenUsageTrend from '@/components/charts/TokenUsageTrend.vue'
import type { TrendDataPoint, ModelStat } from '@/types'
import { formatCostFixed as formatCost, formatNumberLocaleString as formatNumber, formatTokensK as formatTokens } from '@/utils/format'
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Title, Tooltip, Legend, Filler } from 'chart.js'
ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Title, Tooltip, Legend, Filler)

const props = defineProps<{ loading: boolean, startDate: string, endDate: string, granularity: string, trend: TrendDataPoint[], models: ModelStat[] }>()
defineEmits(['update:startDate', 'update:endDate', 'update:granularity', 'dateRangeChange', 'granularityChange', 'refresh'])
const { t } = useI18n()

const { theme, seriesColor } = useChartTheme()
const rankedModels = computed(() => [...(props.models ?? [])].sort((a, b) => b.total_tokens - a.total_tokens))
const modelData = computed(() => {
  if (!rankedModels.value.length) return null
  const folded = foldTail(rankedModels.value.map((m) => m.model), rankedModels.value.map((m) => m.total_tokens), t('admin.dashboard.spendingRankingOther'))
  return {
    labels: folded.labels,
    datasets: [{
      data: folded.values,
      backgroundColor: folded.labels.map((_, index) => seriesColor(index)),
      borderColor: theme.value.surface,
      borderWidth: 2
    }]
  }
})

const doughnutOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { display: false },
    tooltip: {
      callbacks: {
        label: (context: any) => `${context.label}: ${formatTokens(context.parsed)} tokens`
      }
    }
  }
}
</script>
