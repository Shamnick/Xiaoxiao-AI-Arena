<template>
  <section class="card p-5 sm:p-6" :aria-label="t('usageCalendar.title')">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 class="text-lg font-bold text-gray-900 dark:text-white">{{ t('usageCalendar.title') }}</h2>
        <p class="mt-1 text-sm text-gray-500 dark:text-dark-300">{{ rangeLabel }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <div class="flex rounded-xl border border-gray-200 p-0.5 dark:border-primary-400/25" role="group" :aria-label="t('usageCalendar.metric')">
          <button
            v-for="item in HEAT_METRICS"
            :key="item"
            type="button"
            class="rounded-lg px-2.5 py-1 text-xs transition-colors"
            :class="metric === item ? 'bg-primary-400/20 font-semibold text-gray-950 dark:text-white' : 'text-gray-500 hover:text-gray-900 dark:text-dark-300 dark:hover:text-white'"
            :aria-pressed="metric === item"
            @click="metric = item"
          >{{ t(`usageCalendar.metrics.${item}`) }}</button>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" @click="reporting = true"><Icon name="document" size="sm" />{{ t('usageCalendar.report') }}</button>
      </div>
    </div>

    <Skeleton v-if="loading && !trend" height="9rem" class="mt-5" />
    <div v-else-if="failed" class="mt-5 text-sm text-red-600 dark:text-red-300" role="alert">
      {{ t('usageCalendar.failed') }}
      <button type="button" class="ml-1 underline" @click="load">{{ t('studio.retry') }}</button>
    </div>
    <template v-else>
      <div class="mt-5 flex flex-wrap items-center gap-x-8 gap-y-5">
        <div ref="scroller" class="min-w-0 grow overflow-x-auto pb-1" :style="{ flexBasis: `${weeks.length * 16 + 32}px`, maxWidth: `${weeks.length * 25 + 32}px` }">
          <div class="calendar" :style="{ gridTemplateColumns: `1.5rem repeat(${weeks.length}, minmax(13px, 22px))` }" @mouseleave="hovered = null">
            <span aria-hidden="true"></span>
            <span v-for="(label, index) in weekdayLabels" :key="index" class="flex items-center text-[10px] leading-none text-gray-500 dark:text-dark-300" aria-hidden="true">{{ index % 2 ? '' : label }}</span>
            <template v-for="(week, index) in weeks" :key="index">
              <span class="h-4 whitespace-nowrap text-[10px] leading-4 text-gray-500 dark:text-dark-300" aria-hidden="true">{{ monthLabels[index] }}</span>
              <template v-for="(day, row) in week" :key="row">
                <span
                  v-if="day"
                  class="cell aspect-square rounded-[3px]"
                  :data-level="day.level"
                  :data-date="day.date"
                  @mouseenter="show(day, $event)"
                ></span>
                <span v-else></span>
              </template>
            </template>
          </div>
        </div>
        <dl class="grid min-w-[min(100%,17rem)] flex-1 grid-cols-2 gap-3" :class="weeks.length > 30 && 'sm:grid-cols-4'">
          <div v-for="tile in tiles" :key="tile.label" class="rounded-xl border border-gray-200 px-4 py-3 dark:border-primary-400/20">
            <dt class="text-xs text-gray-500 dark:text-dark-300">{{ tile.label }}</dt>
            <dd class="mt-1 text-lg font-bold tabular-nums text-gray-900 dark:text-white">{{ tile.value }}</dd>
          </div>
        </dl>
      </div>

      <div class="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500 dark:text-dark-300">
        <button type="button" class="underline-offset-2 hover:underline" :aria-expanded="table" @click="table = !table">{{ t(table ? 'usageCalendar.hideTable' : 'usageCalendar.showTable') }}</button>
        <div class="flex items-center gap-1.5" aria-hidden="true">
          {{ t('usageCalendar.less') }}
          <span v-for="level in HEAT_LEVELS + 1" :key="level" class="cell h-[11px] w-[11px] rounded-[3px]" :data-level="level - 1"></span>
          {{ t('usageCalendar.more') }}
        </div>
      </div>

      <div v-if="table" class="mt-3 max-h-72 overflow-y-auto rounded-xl border border-gray-200 dark:border-primary-400/20">
        <table class="w-full text-left text-sm">
          <thead class="sticky top-0 bg-white text-xs text-gray-500 dark:bg-dark-900 dark:text-dark-300">
            <tr>
              <th class="px-4 py-2 font-medium">{{ t('usageCalendar.month') }}</th>
              <th v-for="item in HEAT_METRICS" :key="item" class="px-4 py-2 text-right font-medium">{{ t(`usageCalendar.metrics.${item}`) }}</th>
              <th class="px-4 py-2 text-right font-medium">{{ t('usageCalendar.activeDaysShort') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in monthly" :key="row.month" class="border-t border-gray-100 dark:border-primary-400/10">
              <td class="px-4 py-2 tabular-nums">{{ row.month }}</td>
              <td v-for="item in HEAT_METRICS" :key="item" class="px-4 py-2 text-right tabular-nums">{{ format(item, row[item]) }}</td>
              <td class="px-4 py-2 text-right tabular-nums">{{ row.activeDays }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <Teleport to="body">
      <div v-if="hovered" class="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs shadow-xl dark:border-primary-400/30 dark:bg-dark-800" :style="{ left: `${hovered.x}px`, top: `${hovered.y - 8}px` }" role="tooltip">
        <p class="font-semibold text-gray-900 dark:text-white">{{ hovered.day.date }}</p>
        <p v-if="!hovered.day.point" class="mt-1 text-gray-500 dark:text-dark-300">{{ t('usageCalendar.noUsage') }}</p>
        <dl v-else class="mt-1 space-y-0.5">
          <div v-for="item in HEAT_METRICS" :key="item" class="flex justify-between gap-5">
            <dt class="text-gray-500 dark:text-dark-300">{{ t(`usageCalendar.metrics.${item}`) }}</dt>
            <dd class="font-medium tabular-nums text-gray-900 dark:text-white">{{ format(item, hovered.day.point[item]) }}</dd>
          </div>
        </dl>
      </div>
    </Teleport>
    <MonthlyReportDialog v-if="reporting" :show="reporting" :available-from="availableFrom" @close="reporting = false" />
  </section>
</template>

<script setup lang="ts">
/** 每日用量：最多看一年，站点只保留较短明细时从保留的第一天算起。颜色越亮用得越多，悬停看当天明细 */
import { computed, nextTick, onMounted, ref, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { usageAPI } from '@/api/usage'
import Skeleton from '@/components/common/Skeleton.vue'
import Icon from '@/components/icons/Icon.vue'
import type { TrendDataPoint } from '@/types'
import { formatNumber, formatTokensK } from '@/utils/format'
import { addDays, buildDays, dateKey, HEAT_LEVELS, HEAT_METRICS, summarize, toWeeks, type HeatDay, type HeatMetric } from '@/utils/usageCalendar'
import MonthlyReportDialog from './MonthlyReportDialog.vue'

const { t, locale } = useI18n()
const today = dateKey(new Date())
const yearStart = addDays(today, -364)
/** 更早的明细已被站点清理，画成“没有用量”会误导人，所以日历从这天开始 */
const availableFrom = ref('')
const start = computed(() => (availableFrom.value > yearStart ? availableFrom.value : yearStart))
const metric = ref<HeatMetric>('actual_cost')
const trend = shallowRef<TrendDataPoint[] | null>(null)
const loading = ref(false)
const failed = ref(false)
const table = ref(false)
const reporting = ref(false)
const scroller = ref<HTMLElement | null>(null)

async function load() {
  loading.value = true
  failed.value = false
  try {
    const data = await usageAPI.getDashboardTrend({ start_date: yearStart, end_date: today, granularity: 'day' })
    availableFrom.value = data.available_from ?? ''
    trend.value = data.trend ?? []
    await nextTick()
    // 窄屏放不下一年，先显示最近的日子
    if (scroller.value) scroller.value.scrollLeft = scroller.value.scrollWidth
  } catch (error) {
    console.warn('Failed to load usage calendar:', error)
    failed.value = true
  } finally {
    loading.value = false
  }
}
onMounted(load)

const days = computed(() => buildDays(trend.value ?? [], start.value, today, metric.value))
const weeks = computed(() => toWeeks(days.value))
const intlLocale = computed(() => (locale.value === 'zh' ? 'zh-CN' : 'en-US'))
const monthLabels = computed(() => {
  const name = new Intl.DateTimeFormat(intlLocale.value, { month: 'short' })
  let previous = ''
  return weeks.value.map((week, index) => {
    const month = week.find((day) => day)!.date.slice(0, 7)
    // 开头不足两周的月份不标，免得和下个月的名字叠在一起
    const next = weeks.value[index + 2]?.find((day) => day)?.date.slice(0, 7)
    if (month === previous || (index === 0 && next !== month)) return ''
    previous = month
    return name.format(new Date(`${month}-01T12:00:00`))
  })
})
const weekdayLabels = computed(() => {
  const name = new Intl.DateTimeFormat(intlLocale.value, { weekday: 'narrow' })
  return Array.from({ length: 7 }, (_, index) => name.format(new Date(2024, 0, 1 + index, 12)))
})

const summary = computed(() => summarize(days.value))
const dayLabel = (key: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale.value, options).format(new Date(`${key}T12:00:00`))
const rangeLabel = computed(() => (start.value === yearStart
  ? t('usageCalendar.subtitle')
  : t('usageCalendar.subtitleSince', { date: dayLabel(start.value, { year: 'numeric', month: 'short', day: 'numeric' }) })))
const tiles = computed(() => {
  const { activeDays, longestStreak, busiest } = summary.value
  const total = days.value.reduce((sum, day) => sum + day.value, 0)
  return [
    { label: t('usageCalendar.activeDaysShort'), value: t('usageCalendar.days', { n: activeDays }) },
    { label: t('usageCalendar.streak'), value: t('usageCalendar.days', { n: longestStreak }) },
    { label: t('usageCalendar.busiest'), value: busiest ? dayLabel(busiest.date, { month: 'short', day: 'numeric' }) : '—' },
    { label: t('usageCalendar.average'), value: activeDays ? format(metric.value, metric.value === 'actual_cost' ? total / activeDays : Math.round(total / activeDays)) : '—' }
  ]
})
const monthly = computed(() => {
  const rows = new Map<string, Record<HeatMetric, number> & { month: string; activeDays: number }>()
  for (const { date, point } of days.value) {
    const month = date.slice(0, 7)
    const row = rows.get(month) ?? { month, actual_cost: 0, requests: 0, total_tokens: 0, activeDays: 0 }
    if (point) {
      for (const item of HEAT_METRICS) row[item] += point[item]
      if (point.requests > 0) row.activeDays++
    }
    rows.set(month, row)
  }
  return [...rows.values()].reverse()
})

function format(item: HeatMetric, value: number) {
  if (item === 'actual_cost') return `$${value.toFixed(value > 0 && value < 0.01 ? 4 : 2)}`
  return item === 'requests' ? formatNumber(value) : formatTokensK(value)
}
const hovered = ref<{ day: HeatDay; x: number; y: number } | null>(null)
function show(day: HeatDay, event: MouseEvent) {
  const { left, width, top } = (event.currentTarget as HTMLElement).getBoundingClientRect()
  // 靠边时往里收，免得提示框被裁掉
  hovered.value = { day, x: Math.min(window.innerWidth - 96, Math.max(96, left + width / 2)), y: top }
}
</script>

<style scoped>
/* 第一行是月份，第一列是星期，其余每列一周 */
.calendar { display: grid; grid-auto-flow: column; grid-template-rows: auto repeat(7, auto); gap: 3px; }
/* 同一色相由暗到亮，深色底上越亮表示用得越多 */
.cell { background: rgb(148 163 184 / 0.12); }
.cell[data-level='1'] { background: rgb(var(--c-primary-800)); }
.cell[data-level='2'] { background: rgb(var(--c-primary-600)); }
.cell[data-level='3'] { background: rgb(var(--c-primary-400)); }
.cell[data-level='4'] { background: rgb(var(--c-primary-200)); }
.cell[data-date]:hover { outline: 2px solid rgb(var(--c-primary-300)); outline-offset: 1px; }
</style>
