<template>
  <AppLayout>
    <div class="space-y-6">
      <!-- Loading State -->
      <BrandLoading v-if="loading" :count="4" :columns="4" />

      <template v-else-if="stats">
        <!-- 今日总览：光丝流速随当前 RPM 变化 -->
        <section class="relative overflow-hidden nebula rounded-3xl bg-dark-950 text-white dark:bg-dark-950/30 dark:bg-none dark:border dark:border-primary-400/25">
          <SilkMark
            class="!absolute inset-0"
            :network="0"
            :flow="silkFlow"
            :placement="{ x: 0.55, y: 0.27, scale: 0.52 }"
            :narrow-placement="{ x: 0.7, y: 0.74, scale: 0.17 }"
          />
          <div class="relative p-6 sm:p-8">
            <p class="text-sm text-dark-200">{{ t('admin.dashboard.billedToday') }}</p>
            <p class="mt-2 break-all font-display text-5xl font-black !leading-none tracking-tight text-neon-figure sm:text-7xl">
              {{ signedCost(stats.today_actual_cost) }}
            </p>
            <dl class="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div v-for="item in billing" :key="item.label">
                <dt class="text-dark-300">{{ item.label }}</dt>
                <dd class="mt-0.5 text-lg font-semibold tabular-nums">{{ item.value }}</dd>
              </div>
            </dl>
          </div>
          <dl class="relative grid grid-cols-2 gap-px border-t border-primary-400/20 bg-primary-400/15 dark:bg-transparent lg:grid-cols-4">
            <div v-for="item in load" :key="item.label" class="bg-dark-950/90 px-6 py-4 dark:border-primary-400/15 dark:bg-dark-950/35 lg:dark:border-r sm:px-8">
              <dt class="text-xs text-dark-300">{{ item.label }}</dt>
              <dd class="mt-1 text-2xl font-semibold tabular-nums">{{ item.value }}</dd>
            </div>
          </dl>
        </section>

        <AdminAttentionCard />

        <div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
          <!-- 账号状态：同一账号可能同时处于多个状态，所以只列数量，不画占比 -->
          <section class="card p-6">
            <div class="flex items-baseline justify-between gap-3">
              <h2 class="font-semibold text-gray-900 dark:text-white">{{ t('admin.dashboard.accountStatus') }}</h2>
              <button type="button" class="text-sm font-medium text-primary-700 hover:underline dark:text-primary-300" @click="router.push('/admin/accounts')">
                {{ t('admin.dashboard.manageAccounts') }}
              </button>
            </div>
            <ul class="mt-4 divide-y divide-gray-100 dark:divide-dark-800">
              <li v-for="item in accountStatus" :key="item.label" class="flex items-center gap-3 py-2.5">
                <Icon :name="item.icon" size="sm" :class="item.count > 0 ? item.tone : 'text-gray-300 dark:text-dark-600'" />
                <span class="flex-1 text-sm text-gray-700 dark:text-dark-200">{{ item.label }}</span>
                <span class="text-lg font-semibold tabular-nums" :class="item.count > 0 ? 'text-gray-900 dark:text-white' : 'text-gray-400 dark:text-dark-500'">{{ formatNumber(item.count) }}</span>
              </li>
            </ul>
          </section>

          <section class="card flex flex-col justify-between gap-6 p-6">
            <dl class="grid grid-cols-2 gap-x-6 gap-y-7">
              <div v-for="item in totals" :key="item.label" class="relative min-w-0 sm:pl-14">
                <dt class="text-sm text-gray-500 dark:text-dark-300">
                  <span class="mb-2 flex h-10 w-10 items-center justify-center rounded-xl sm:absolute sm:left-0 sm:top-0.5 sm:mb-0" :class="item.tone" aria-hidden="true"><Icon :name="item.icon" size="md" /></span>
                  {{ item.label }}
                </dt>
                <dd class="mt-1 text-3xl font-bold tabular-nums tracking-tight text-gray-900 dark:text-white">{{ item.value }}</dd>
                <dd class="mt-1 text-xs text-gray-500 dark:text-dark-300">{{ item.detail }}</dd>
              </div>
            </dl>
            <nav class="flex flex-wrap gap-2 border-t border-gray-100 pt-5 dark:border-dark-800" :aria-label="t('admin.dashboard.quickActions')">
              <button v-for="item in shortcuts" :key="item.path" type="button" class="btn btn-secondary btn-sm" :title="item.hint" @click="router.push(item.path)">
                {{ item.label }}
                <Icon name="arrowRight" size="xs" />
              </button>
            </nav>
          </section>
        </div>

        <!-- Charts Section -->
        <div class="space-y-6">
          <div class="flex flex-wrap items-center gap-3 pt-2">
            <DateRangePicker
              v-model:start-date="startDate"
              v-model:end-date="endDate"
              :aria-label="t('admin.dashboard.timeRange')"
              @change="onDateRangeChange"
            />
            <div class="w-28">
              <Select
                v-model="granularity"
                :options="granularityOptions"
                :aria-label="t('admin.dashboard.granularity')"
                @change="loadChartData"
              />
            </div>
            <button @click="loadDashboardStats" :disabled="chartsLoading" class="btn btn-secondary sm:ml-auto">
              <Icon name="refresh" size="sm" :class="chartsLoading && 'animate-spin'" />
              {{ t('common.refresh') }}
            </button>
          </div>

          <!-- Charts Grid -->
          <div class="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <ModelDistributionChart
              :model-stats="modelStats"
              :enable-ranking-view="true"
              :ranking-items="rankingItems"
              :ranking-total-actual-cost="rankingTotalActualCost"
              :ranking-total-requests="rankingTotalRequests"
              :ranking-total-tokens="rankingTotalTokens"
              :loading="chartsLoading"
              :ranking-loading="rankingLoading"
              :ranking-error="rankingError"
              :start-date="startDate"
              :end-date="endDate"
              @ranking-click="goToUserUsage"
            />
            <TokenUsageTrend :trend-data="trendData" :loading="chartsLoading" />
          </div>

          <!-- User Usage Trend (Full Width) -->
          <div class="card p-4">
            <div class="mb-4 flex items-center justify-between gap-3">
              <h3 class="text-sm font-semibold text-gray-900 dark:text-white">{{ t('admin.dashboard.userUsageTrend') }}</h3>
              <div class="inline-flex rounded-lg bg-gray-100 p-1 dark:bg-dark-950/50 dark:ring-1 dark:ring-inset dark:ring-primary-400/25" role="group" :aria-label="t('admin.dashboard.recentUsage')">
                <button v-for="metric in (['tokens', 'actual_cost'] as const)" :key="metric" type="button"
                  class="rounded-md px-2.5 py-1 text-xs font-medium transition-colors" :class="userTrendMetric === metric ? 'bg-white text-gray-900 shadow-sm dark:bg-primary-400/20 dark:text-white' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'"
                  :aria-pressed="userTrendMetric === metric" @click="setUserTrendMetric(metric)">
                  {{ t(metric === 'tokens' ? 'admin.dashboard.tokens' : 'admin.dashboard.actualSpending') }}
                </button>
              </div>
            </div>
            <div class="h-64">
              <div v-if="userTrendLoading" class="flex h-full items-center justify-center">
                <LoadingSpinner size="md" />
              </div>
              <Line v-else-if="userTrendChartData" :data="userTrendChartData" :options="lineOptions" />
              <div
                v-else
                class="flex h-full items-center justify-center text-sm text-gray-500 dark:text-gray-400"
              >
                {{ t('admin.dashboard.noDataAvailable') }}
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>
  </AppLayout>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/app'

const { t } = useI18n()
import { adminAPI } from '@/api/admin'
import AdminAttentionCard from '@/components/admin/AdminAttentionCard.vue'
import type {
  DashboardStats,
  TrendDataPoint,
  ModelStat,
  UserUsageTrendPoint,
  UserSpendingRankingItem
} from '@/types'
import AppLayout from '@/components/layout/AppLayout.vue'
import LoadingSpinner from '@/components/common/LoadingSpinner.vue'
import BrandLoading from '@/components/common/BrandLoading.vue'
import Icon from '@/components/icons/Icon.vue'
import DateRangePicker from '@/components/common/DateRangePicker.vue'
import Select from '@/components/common/Select.vue'
import ModelDistributionChart from '@/components/charts/ModelDistributionChart.vue'
import TokenUsageTrend from '@/components/charts/TokenUsageTrend.vue'
import SilkMark from '@/components/brand/SilkMark.vue'
import { LEGEND_LABELS, MAX_SERIES, OTHER_COLOR, timeTicks, useChartTheme } from '@/composables/useChartTheme'
import { useBatchImageAccess } from '@/composables/useBatchImageAccess'

import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'
import { Line } from 'vue-chartjs'

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler
)

const appStore = useAppStore()
const router = useRouter()
const { canUseBatchImage, refreshBatchImageAccess } = useBatchImageAccess()
const stats = ref<DashboardStats | null>(null)
const loading = ref(false)
const chartsLoading = ref(false)
const userTrendLoading = ref(false)
const rankingLoading = ref(false)
const rankingError = ref(false)

// Chart data
const trendData = ref<TrendDataPoint[]>([])
const modelStats = ref<ModelStat[]>([])
const userTrend = ref<UserUsageTrendPoint[]>([])
const userTrendMetric = ref<'tokens' | 'actual_cost'>('tokens')
const rankingItems = ref<UserSpendingRankingItem[]>([])
const rankingTotalActualCost = ref(0)
const rankingTotalRequests = ref(0)
const rankingTotalTokens = ref(0)
let chartLoadSeq = 0
let usersTrendLoadSeq = 0
let rankingLoadSeq = 0
const rankingLimit = 12

// Helper function to format date in local timezone
const formatLocalDate = (date: Date): string => {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const getLast24HoursRangeDates = (): { start: string; end: string } => {
  const end = new Date()
  const start = new Date(end.getTime() - 24 * 60 * 60 * 1000)
  return {
    start: formatLocalDate(start),
    end: formatLocalDate(end)
  }
}

// Date range
const granularity = ref<'day' | 'hour'>('hour')
const defaultRange = getLast24HoursRangeDates()
const startDate = ref(defaultRange.start)
const endDate = ref(defaultRange.end)

// Granularity options for Select component
const granularityOptions = computed(() => [
  { value: 'day', label: t('admin.dashboard.day') },
  { value: 'hour', label: t('admin.dashboard.hour') }
])

const { theme, seriesColor } = useChartTheme()

// Line chart options (for user trend chart)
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
      itemSort: (a: any, b: any) => {
        const aValue = typeof a?.raw === 'number' ? a.raw : Number(a?.parsed?.y ?? 0)
        const bValue = typeof b?.raw === 'number' ? b.raw : Number(b?.parsed?.y ?? 0)
        return bValue - aValue
      },
      callbacks: {
        label: (context: any) => {
          return `${context.dataset.label}: ${formatUserTrendValue(Number(context.raw))}`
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
        ...timeTicks(userTrendChartData.value?.labels ?? []),
        color: theme.value.text,
        font: {
          size: 10
        }
      }
    },
    y: {
      grid: {
        color: theme.value.grid
      },
      ticks: {
        color: theme.value.text,
        font: {
          size: 10
        },
        callback: (value: string | number) => formatUserTrendValue(Number(value))
      }
    }
  }
}))

// 用量最高的几位各占一个颜色；切换指标或时间后仍在榜上的用户保持原色，其余合并为「其他」
const userColorSlots = ref(new Map<number, number>())
const assignUserColors = (points: UserUsageTrendPoint[]) => {
  const totals = new Map<number, number>()
  for (const point of points) {
    const value = userTrendMetric.value === 'tokens' ? point.tokens : point.actual_cost
    totals.set(point.user_id, (totals.get(point.user_id) ?? 0) + value)
  }
  const top = [...totals].sort((a, b) => b[1] - a[1]).slice(0, MAX_SERIES).map(([id]) => id)
  const slots = new Map([...userColorSlots.value].filter(([id]) => top.includes(id)))
  const free = Array.from({ length: MAX_SERIES }, (_, i) => i).filter((i) => ![...slots.values()].includes(i))
  for (const id of top) if (!slots.has(id)) slots.set(id, free.shift()!)
  userColorSlots.value = slots
}

// User trend chart data
const userTrendChartData = computed(() => {
  if (!userTrend.value?.length) return null

  const getDisplayName = (point: UserUsageTrendPoint): string => {
    const username = point.username?.trim()
    if (username) {
      return username
    }

    const email = point.email?.trim()
    if (email) {
      return email
    }

    return t('admin.redeem.userPrefix', { id: point.user_id })
  }

  // Group by user_id to avoid merging different users with the same display name
  const userGroups = new Map<number, { name: string; data: Map<string, number> }>()
  const allDates = new Set<string>()

  userTrend.value.forEach((point) => {
    allDates.add(point.date)
    const key = point.user_id
    if (!userGroups.has(key)) {
      userGroups.set(key, { name: getDisplayName(point), data: new Map() })
    }
    userGroups.get(key)!.data.set(point.date, userTrendMetric.value === 'tokens' ? point.tokens : point.actual_cost)
  })

  const sortedDates = Array.from(allDates).sort()
  const valuesOf = (data: Map<string, number>) => sortedDates.map((date) => data.get(date) || 0)
  const line = (label: string, data: number[], color: string) => ({
    label,
    data,
    borderColor: color,
    backgroundColor: color,
    borderWidth: 2,
    pointRadius: sortedDates.length === 1 ? 4 : 0,
    pointHoverRadius: 4,
    pointHitRadius: 10,
    fill: false,
    tension: 0.3
  })

  const datasets = []
  const rest: number[][] = []
  for (const [userId, group] of userGroups) {
    const slot = userColorSlots.value.get(userId)
    if (slot === undefined) rest.push(valuesOf(group.data))
    else datasets.push(line(group.name, valuesOf(group.data), seriesColor(slot)))
  }
  if (rest.length) {
    datasets.push(line(t('admin.dashboard.spendingRankingOther'), sortedDates.map((_, i) => rest.reduce((sum, data) => sum + data[i], 0)), OTHER_COLOR))
  }

  return {
    labels: sortedDates,
    datasets
  }
})

// Format helpers
const formatUserTrendValue = (value: number): string =>
  userTrendMetric.value === 'tokens' ? formatTokens(value) : `$${formatCost(value)}`

const formatTokens = (value: number | undefined): string => {
  if (value === undefined || value === null) return '0'
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(2)}B`
  } else if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(2)}M`
  } else if (value >= 1_000) {
    return `${(value / 1_000).toFixed(2)}K`
  }
  return value.toLocaleString()
}

const toFiniteNumber = (value: unknown): number => {
  const numberValue = Number(value)
  return Number.isFinite(numberValue) ? numberValue : 0
}

const formatNumber = (value: number | null | undefined): string => {
  return toFiniteNumber(value).toLocaleString()
}

const formatCost = (value: number | null | undefined): string => {
  const safeValue = toFiniteNumber(value)
  if (safeValue >= 1000) {
    return (safeValue / 1000).toFixed(2) + 'K'
  } else if (safeValue >= 1) {
    return safeValue.toFixed(2)
  } else if (safeValue >= 0.01) {
    return safeValue.toFixed(3)
  }
  return safeValue.toFixed(4)
}

const formatDuration = (ms: number): string => {
  if (ms >= 1000) {
    return `${(ms / 1000).toFixed(2)}s`
  }
  return `${Math.round(ms)}ms`
}

const signedCost = (value: number) => value === 0 ? '$0.00' : `${value < 0 ? '−' : ''}$${formatCost(Math.abs(value))}`

const silkFlow = computed(() => 0.5 + Math.min(Math.log10(1 + toFiniteNumber(stats.value?.rpm)), 3) * 0.7)

const billing = computed(() => {
  const s = stats.value!
  return [
    { label: t('admin.dashboard.accountCost'), value: signedCost(toFiniteNumber(s.today_account_cost)) },
    { label: t('admin.dashboard.billedMinusCost'), value: signedCost(toFiniteNumber(s.today_actual_cost) - toFiniteNumber(s.today_account_cost)) },
    { label: t('admin.dashboard.standard'), value: signedCost(toFiniteNumber(s.today_cost)) }
  ]
})

const load = computed(() => {
  const s = stats.value!
  return [
    { label: t('admin.dashboard.requestsPerMinute'), value: formatTokens(s.rpm) },
    { label: t('admin.dashboard.tokensPerMinute'), value: formatTokens(s.tpm) },
    { label: t('admin.dashboard.avgResponse'), value: formatDuration(s.average_duration_ms) },
    { label: t('admin.dashboard.activeUsers'), value: formatNumber(s.active_users) }
  ]
})

const accountStatus = computed(() => {
  const s = stats.value!
  return [
    { label: t('admin.dashboard.accountNormal'), count: s.normal_accounts, icon: 'checkCircle' as const, tone: 'text-emerald-600 dark:text-emerald-400' },
    { label: t('admin.dashboard.accountRateLimited'), count: s.ratelimit_accounts, icon: 'clock' as const, tone: 'text-amber-600 dark:text-amber-400' },
    { label: t('admin.dashboard.accountOverload'), count: s.overload_accounts, icon: 'bolt' as const, tone: 'text-orange-600 dark:text-orange-400' },
    { label: t('admin.dashboard.accountError'), count: s.error_accounts, icon: 'xCircle' as const, tone: 'text-red-600 dark:text-red-400' }
  ]
})

const TONES = ['bg-primary-100 text-primary-700 dark:bg-primary-400/15 dark:text-primary-300', 'bg-neon-300/25 text-neon-700 dark:bg-neon-500/15 dark:text-neon-300']
const totals = computed(() => {
  const s = stats.value!
  const total = (value: string) => `${t('common.total')} ${value}`
  return [
    { label: t('admin.dashboard.todayRequests'), icon: 'chart' as const, tone: TONES[0], value: formatNumber(s.today_requests), detail: total(formatNumber(s.total_requests)) },
    { label: t('admin.dashboard.todayTokens'), icon: 'cpu' as const, tone: TONES[1], value: formatTokens(s.today_tokens), detail: `${total(formatTokens(s.total_tokens))} · ${t('admin.dashboard.actual')} $${formatCost(s.total_actual_cost)}` },
    { label: t('admin.dashboard.newUsersToday'), icon: 'userPlus' as const, tone: TONES[0], value: formatNumber(s.today_new_users), detail: total(formatNumber(s.total_users)) },
    { label: t('admin.dashboard.activeApiKeys'), icon: 'key' as const, tone: TONES[1], value: formatNumber(s.active_api_keys), detail: total(formatNumber(s.total_api_keys)) }
  ]
})

const shortcuts = computed(() => [
  { path: '/admin/users', label: t('admin.dashboard.manageUsers'), hint: t('admin.dashboard.viewUserAccounts') },
  { path: '/admin/groups', label: t('admin.dashboard.groupPricing'), hint: t('admin.dashboard.groupPricingDesc') },
  ...(canUseBatchImage.value ? [{ path: '/batch-image', label: t('admin.dashboard.batchImage'), hint: t('admin.dashboard.batchImageDesc') }] : [])
])

const goToUserUsage = (item: UserSpendingRankingItem) => {
  void router.push({
    path: '/admin/usage',
    query: {
      user_id: String(item.user_id),
      start_date: startDate.value,
      end_date: endDate.value
    }
  })
}

// Date range change handler
const onDateRangeChange = (range: {
  startDate: string
  endDate: string
  preset: string | null
}) => {
  // Auto-select granularity based on date range
  const start = new Date(range.startDate)
  const end = new Date(range.endDate)
  const daysDiff = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))

  // If range is 1 day, use hourly granularity
  if (daysDiff <= 1) {
    granularity.value = 'hour'
  } else {
    granularity.value = 'day'
  }

  loadChartData()
}

// Load data
const loadDashboardSnapshot = async (includeStats: boolean) => {
  const currentSeq = ++chartLoadSeq
  if (includeStats && !stats.value) {
    loading.value = true
  }
  chartsLoading.value = true
  try {
    const response = await adminAPI.dashboard.getSnapshotV2({
      start_date: startDate.value,
      end_date: endDate.value,
      granularity: granularity.value,
      include_stats: includeStats,
      include_trend: true,
      include_model_stats: true,
      include_group_stats: false,
      include_users_trend: false
    })
    if (currentSeq !== chartLoadSeq) return
    if (includeStats && response.stats) {
      stats.value = response.stats
    }
    trendData.value = response.trend || []
    modelStats.value = response.models || []
  } catch (error) {
    if (currentSeq !== chartLoadSeq) return
    appStore.showError(t('admin.dashboard.failedToLoad'))
    console.error('Error loading dashboard snapshot:', error)
  } finally {
    if (currentSeq === chartLoadSeq) {
      loading.value = false
      chartsLoading.value = false
    }
  }
}

const setUserTrendMetric = (metric: 'tokens' | 'actual_cost') => {
  if (userTrendMetric.value === metric) return
  userTrendMetric.value = metric
  userTrend.value = []
  loadUsersTrend()
}

const loadUsersTrend = async () => {
  const currentSeq = ++usersTrendLoadSeq
  userTrendLoading.value = true
  try {
    const response = await adminAPI.dashboard.getUserUsageTrend({
      start_date: startDate.value,
      end_date: endDate.value,
      granularity: granularity.value,
      limit: 12,
      metric: userTrendMetric.value
    })
    if (currentSeq !== usersTrendLoadSeq) return
    assignUserColors(response.trend || [])
    userTrend.value = response.trend || []
  } catch (error) {
    if (currentSeq !== usersTrendLoadSeq) return
    console.error('Error loading users trend:', error)
    userTrend.value = []
  } finally {
    if (currentSeq === usersTrendLoadSeq) {
      userTrendLoading.value = false
    }
  }
}

const loadUserSpendingRanking = async () => {
  const currentSeq = ++rankingLoadSeq
  rankingLoading.value = true
  rankingError.value = false
  try {
    const response = await adminAPI.dashboard.getUserSpendingRanking({
      start_date: startDate.value,
      end_date: endDate.value,
      limit: rankingLimit
    })
    if (currentSeq !== rankingLoadSeq) return
    rankingItems.value = response.ranking || []
    rankingTotalActualCost.value = response.total_actual_cost || 0
    rankingTotalRequests.value = response.total_requests || 0
    rankingTotalTokens.value = response.total_tokens || 0
  } catch (error) {
    if (currentSeq !== rankingLoadSeq) return
    console.error('Error loading user spending ranking:', error)
    rankingItems.value = []
    rankingTotalActualCost.value = 0
    rankingTotalRequests.value = 0
    rankingTotalTokens.value = 0
    rankingError.value = true
  } finally {
    if (currentSeq === rankingLoadSeq) {
      rankingLoading.value = false
    }
  }
}

const loadDashboardStats = async () => {
  await Promise.all([
    loadDashboardSnapshot(true),
    loadUsersTrend(),
    loadUserSpendingRanking()
  ])
}

const loadChartData = async () => {
  await Promise.all([
    loadDashboardSnapshot(false),
    loadUsersTrend(),
    loadUserSpendingRanking()
  ])
}

onMounted(() => {
  void refreshBatchImageAccess()
  loadDashboardStats()
})
</script>

