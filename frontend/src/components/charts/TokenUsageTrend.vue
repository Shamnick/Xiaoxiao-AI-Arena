<template>
  <div class="card p-4">
    <h3 class="mb-4 text-sm font-semibold text-gray-900 dark:text-white">
      {{ t('admin.dashboard.tokenUsageTrend') }}
    </h3>
    <div v-if="loading" class="flex h-48 items-center justify-center">
      <LoadingSpinner />
    </div>
    <div v-else-if="trendData.length > 0 && chartData">
      <div class="h-52"><Line :data="chartData" :options="lineOptions" /></div>
      <p class="mb-1 mt-3 flex items-center gap-1.5 text-xs text-gray-600 dark:text-dark-300">
        <span class="h-2 w-2 rounded-full" :style="{ backgroundColor: seriesColor(3) }"></span>{{ t('usage.cacheHitRate') }}
      </p>
      <div class="h-16"><Line :data="hitRateData" :options="hitRateOptions" /></div>
    </div>
    <div
      v-else
      class="flex h-48 items-center justify-center text-sm text-gray-500 dark:text-gray-400"
    >
      {{ t('admin.dashboard.noDataAvailable') }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Line } from 'vue-chartjs'
import { LEGEND_LABELS, timeTicks, useChartTheme } from '@/composables/useChartTheme'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import type { TrendDataPoint } from '@/types'

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
)

const { t } = useI18n()

const props = defineProps<{
  trendData: TrendDataPoint[]
  loading?: boolean
}>()

const { theme, seriesColor } = useChartTheme()

const lineStyle = (index: number) => ({
  borderColor: seriesColor(index),
  backgroundColor: seriesColor(index),
  borderWidth: 2,
  pointRadius: props.trendData.length === 1 ? 4 : 0,
  pointHoverRadius: 4,
  pointHitRadius: 10,
  tension: 0.3
})

const chartData = computed(() => {
  if (!props.trendData?.length) return null

  return {
    labels: props.trendData.map((d) => d.date),
    datasets: [
      {
        label: t('dashboard.input'),
        data: props.trendData.map((d) => d.input_tokens),
        ...lineStyle(0)
      },
      {
        label: t('dashboard.output'),
        data: props.trendData.map((d) => d.output_tokens),
        ...lineStyle(1)
      },
      {
        label: t('keyUsage.cacheCreationTokens'),
        data: props.trendData.map((d) => d.cache_creation_tokens),
        ...lineStyle(2)
      },
      {
        label: t('keyUsage.cacheReadTokens'),
        data: props.trendData.map((d) => d.cache_read_tokens),
        ...lineStyle(3)
      }
    ]
  }
})

// 命中率单位不同，单独成图，与上图共用时间轴
const hitRateData = computed(() => ({
  labels: props.trendData.map((d) => d.date),
  datasets: [
    {
      label: t('usage.cacheHitRate'),
      data: props.trendData.map((d) => {
        const totalPromptTokens = d.input_tokens + d.cache_read_tokens + d.cache_creation_tokens
        return totalPromptTokens > 0 ? (d.cache_read_tokens / totalPromptTokens) * 100 : 0
      }),
      ...lineStyle(3),
      backgroundColor: `${seriesColor(3)}26`,
      fill: true,
      yAxisID: 'yPercent'
    }
  ]
}))

// 两图纵轴等宽，时间点才能上下对齐
const alignAxis = (axis: { width: number }) => { axis.width = 52 }

const lineOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: {
    intersect: false,
    mode: 'index' as const
  },
  plugins: {
    legend: {
      position: 'top' as const,
      labels: {
        color: theme.value.text,
        ...LEGEND_LABELS
      }
    },
    tooltip: {
      ...theme.value.tooltip,
      callbacks: {
        label: (context: any) => {
          return `${context.dataset.label}: ${formatTokens(context.raw)}`
        },
        footer: (tooltipItems: any) => {
          const dataIndex = tooltipItems[0]?.dataIndex
          if (dataIndex !== undefined && props.trendData[dataIndex]) {
            const data = props.trendData[dataIndex]
            return `${t('dashboard.actual')}: $${formatCost(data.actual_cost)} | ${t('dashboard.standard')}: $${formatCost(data.cost)}`
          }
          return ''
        }
      }
    }
  },
  scales: {
    x: {
      grid: {
        display: false
      },
      ticks: {
        ...timeTicks(props.trendData.map((d) => d.date)),
        color: theme.value.text,
        font: {
          size: 10
        }
      }
    },
    y: {
      afterFit: alignAxis,
      grid: {
        color: theme.value.grid
      },
      ticks: {
        color: theme.value.text,
        font: {
          size: 10
        },
        callback: (value: string | number) => formatTokens(Number(value))
      }
    }
  }
}))

const hitRateOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: { intersect: false, mode: 'index' as const },
  plugins: {
    legend: { display: false },
    tooltip: {
      ...theme.value.tooltip,
      callbacks: { label: (context: any) => `${context.dataset.label}: ${context.raw.toFixed(1)}%` }
    }
  },
  scales: {
    x: { grid: { display: false }, ticks: { display: false } },
    yPercent: {
      min: 0,
      max: 100,
      afterFit: alignAxis,
      grid: { color: theme.value.grid },
      ticks: { color: theme.value.text, font: { size: 10 }, stepSize: 50, callback: (value: string | number) => `${value}%` }
    }
  }
}))

const formatTokens = (value: number): string => {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B`
  } else if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`
  } else if (value >= 1_000) {
    return `${(value / 1_000).toFixed(2)}K`
  }
  return value.toLocaleString()
}

const formatCost = (value: number): string => {
  if (value >= 1000) {
    return (value / 1000).toFixed(2) + 'K'
  } else if (value >= 1) {
    return value.toFixed(2)
  } else if (value >= 0.01) {
    return value.toFixed(3)
  }
  return value.toFixed(4)
}
</script>
