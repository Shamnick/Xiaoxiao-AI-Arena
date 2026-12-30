import type { TrendDataPoint } from '@/types'

export type HeatMetric = 'actual_cost' | 'requests' | 'total_tokens'
export const HEAT_METRICS: HeatMetric[] = ['actual_cost', 'requests', 'total_tokens']
/** 有用量时的深浅档数，0 档表示当天没有用量 */
export const HEAT_LEVELS = 4

export interface HeatDay {
  date: string
  value: number
  level: number
  point: TrendDataPoint | null
}

const pad = (value: number) => String(value).padStart(2, '0')
export const dateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
/** 用正午避开夏令时切换造成的跳日 */
const noon = (key: string) => new Date(`${key}T12:00:00`)
export function addDays(key: string, days: number): string {
  const date = noon(key)
  date.setDate(date.getDate() + days)
  return dateKey(date)
}

/** 按有用量日子的四分位分档，避免个别高峰把其余日子都压成最浅 */
export function heatThresholds(values: number[]): number[] {
  const used = values.filter((value) => value > 0).sort((a, b) => a - b)
  if (!used.length) return []
  return Array.from({ length: HEAT_LEVELS - 1 }, (_, index) => used[Math.floor(((index + 1) * used.length) / HEAT_LEVELS)] ?? used[used.length - 1])
}
export function heatLevel(value: number, thresholds: number[]): number {
  if (value <= 0) return 0
  return 1 + thresholds.filter((threshold) => value >= threshold).length
}

/** 从 start 到 end（含）逐日补全，没有记录的日子为 0 */
export function buildDays(trend: TrendDataPoint[], start: string, end: string, metric: HeatMetric): HeatDay[] {
  const byDate = new Map(trend.map((point) => [point.date.slice(0, 10), point]))
  const days: HeatDay[] = []
  for (let key = start; key <= end; key = addDays(key, 1)) {
    const point = byDate.get(key) ?? null
    days.push({ date: key, value: point?.[metric] ?? 0, level: 0, point })
  }
  const thresholds = heatThresholds(days.map((day) => day.value))
  // 只有一种用量时直接用最深一档，否则看起来像几乎没用
  const single = new Set(days.map((day) => day.value).filter((value) => value > 0)).size === 1
  for (const day of days) day.level = single && day.value > 0 ? HEAT_LEVELS : heatLevel(day.value, thresholds)
  return days
}

/** 按周分列，周一在最上；首尾不足一周的位置为 null */
export function toWeeks<T extends { date: string }>(days: T[]): Array<Array<T | null>> {
  if (!days.length) return []
  const lead = (noon(days[0].date).getDay() + 6) % 7
  const cells: Array<T | null> = [...Array<null>(lead).fill(null), ...days]
  while (cells.length % 7) cells.push(null)
  return Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7))
}

export interface CalendarSummary {
  activeDays: number
  longestStreak: number
  busiest: HeatDay | null
}
export function summarize(days: HeatDay[]): CalendarSummary {
  let streak = 0
  let longestStreak = 0
  let activeDays = 0
  let busiest: HeatDay | null = null
  for (const day of days) {
    if (day.value <= 0) {
      streak = 0
      continue
    }
    activeDays++
    longestStreak = Math.max(longestStreak, ++streak)
    if (!busiest || day.value > busiest.value) busiest = day
  }
  return { activeDays, longestStreak, busiest }
}

/** 某个月的首日和末日；当月截止到今天 */
export function monthRange(month: string, today = dateKey(new Date())): { start: string; end: string } {
  const [year, index] = month.split('-').map(Number)
  const last = dateKey(new Date(year, index, 0, 12))
  return { start: `${month}-01`, end: last < today ? last : today }
}
export function recentMonths(count: number, today = new Date()): string[] {
  return Array.from({ length: count }, (_, index) => dateKey(new Date(today.getFullYear(), today.getMonth() - index, 1, 12)).slice(0, 7))
}
