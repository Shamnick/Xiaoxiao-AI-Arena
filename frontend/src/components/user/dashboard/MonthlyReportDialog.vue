<template>
  <PosterDialog :show="show" :title="t('usageCalendar.reportTitle')" :filename="`usage-report-${month}`" :draw="draw" :revision="`${month}:${showCost}`" @close="emit('close')">
    <template #options>
      <div class="mb-4 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Select v-model="month" class="w-40" :options="months.map((value) => ({ value, label: monthLabel(value) }))" :aria-label="t('usageCalendar.month')" />
        <label class="flex cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-dark-100">
          <input v-model="showCost" type="checkbox" class="rounded" />{{ t('usageCalendar.showCost') }}
        </label>
      </div>
    </template>
  </PosterDialog>
</template>

<script setup lang="ts">
/** 月度报告海报：默认不带金额，方便直接分享 */
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { usageAPI } from '@/api/usage'
import PosterDialog from '@/components/common/PosterDialog.vue'
import Select from '@/components/common/Select.vue'
import { usePosterBrand } from '@/composables/usePosterBrand'
import type { ModelStat, TrendDataPoint } from '@/types'
import { formatNumber, formatTokensK } from '@/utils/format'
import { drawReportPoster } from '@/utils/poster'
import { buildDays, monthRange, recentMonths, summarize, toWeeks } from '@/utils/usageCalendar'

const props = defineProps<{
  show: boolean
  /** 明细从哪天开始完整保留；更早的月份只剩一部分数据，不提供 */
  availableFrom?: string
}>()
const emit = defineEmits<{ close: [] }>()
const { t, locale } = useI18n()
const brand = usePosterBrand()

const months = recentMonths(12).filter((value, index) => index === 0 || `${value}-01` >= (props.availableFrom ?? ''))
const month = ref(months[0])
const showCost = ref(false)
const intlLocale = () => (locale.value === 'zh' ? 'zh-CN' : 'en-US')
const monthLabel = (value: string) => new Intl.DateTimeFormat(intlLocale(), { year: 'numeric', month: 'long' }).format(new Date(`${value}-01T12:00:00`))

/** 切换“显示金额”时不用重新请求 */
const cache = new Map<string, { trend: TrendDataPoint[]; models: ModelStat[] }>()
async function loadMonth(value: string) {
  const known = cache.get(value)
  if (known) return known
  const { start, end } = monthRange(value)
  const [trend, models] = await Promise.all([
    usageAPI.getDashboardTrend({ start_date: start, end_date: end, granularity: 'day' }),
    usageAPI.getDashboardModels({ start_date: start, end_date: end })
  ])
  const data = { trend: trend.trend ?? [], models: models.models ?? [] }
  cache.set(value, data)
  return data
}

async function draw() {
  const value = month.value
  const { trend, models } = await loadMonth(value)
  const { start, end } = monthRange(value)
  const days = buildDays(trend, start, end, 'total_tokens')
  const { activeDays, longestStreak } = summarize(days)
  const sum = (field: 'total_tokens' | 'requests' | 'actual_cost') => trend.reduce((total, point) => total + point[field], 0)
  const tokens = sum('total_tokens')
  const weekday = new Intl.DateTimeFormat(intlLocale(), { weekday: 'narrow' })
  return drawReportPoster({
    brand: brand.value,
    title: t('usageCalendar.reportTitle'),
    period: monthLabel(value),
    hero: { label: t('usageCalendar.metrics.total_tokens'), value: formatTokensK(tokens) },
    stats: [
      { label: t('usageCalendar.metrics.requests'), value: formatNumber(sum('requests')) },
      { label: t('usageCalendar.activeDaysShort'), value: t('usageCalendar.days', { n: activeDays }) },
      showCost.value
        ? { label: t('usageCalendar.metrics.actual_cost'), value: `$${sum('actual_cost').toFixed(2)}` }
        : { label: t('usageCalendar.streak'), value: t('usageCalendar.days', { n: longestStreak }) }
    ],
    calendar: {
      label: t('usageCalendar.dailyTokens'),
      weeks: toWeeks(days),
      weekdays: Array.from({ length: 7 }, (_, index) => weekday.format(new Date(2024, 0, 1 + index, 12)))
    },
    models: {
      label: t('usageCalendar.topModels'),
      empty: t('usageCalendar.noUsage'),
      items: [...models].sort((a, b) => b.total_tokens - a.total_tokens).slice(0, 5).filter((item) => item.total_tokens > 0)
        .map((item) => ({ name: item.model, share: tokens > 0 ? item.total_tokens / tokens : 0 }))
    },
    scan: t('usageCalendar.scan', { name: brand.value.name }),
    url: window.location.origin
  })
}
</script>
