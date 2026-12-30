import { describe, expect, it } from 'vitest'
import type { TrendDataPoint } from '@/types'
import { addDays, buildDays, HEAT_LEVELS, monthRange, recentMonths, summarize, toWeeks } from '../usageCalendar'

const point = (date: string, cost: number) => ({ date, actual_cost: cost, requests: cost * 10, total_tokens: cost * 100 }) as TrendDataPoint

describe('usageCalendar', () => {
  it('steps over month ends, leap days and daylight saving changes', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09')
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02')
  })

  it('fills in days without usage and grades the rest by quartile', () => {
    const days = buildDays([point('2026-12-01', 1), point('2026-12-03', 2), point('2026-12-04', 3), point('2026-12-05', 1000)], '2026-12-01', '2026-12-06', 'actual_cost')
    expect(days.map(({ value }) => value)).toEqual([1, 0, 2, 3, 1000, 0])
    expect(days.map(({ level }) => level)).toEqual([1, 0, 2, 3, HEAT_LEVELS, 0])
  })

  it('uses the strongest level when every active day is the same', () => {
    const days = buildDays([point('2026-12-01', 5), point('2026-12-02', 5)], '2026-12-01', '2026-12-03', 'requests')
    expect(days.map(({ level }) => level)).toEqual([HEAT_LEVELS, HEAT_LEVELS, 0])
  })

  it('starts weeks on Monday and pads both ends', () => {
    // 2026-12-02 是星期三
    const weeks = toWeeks(buildDays([], '2026-12-02', '2026-12-09', 'requests'))
    expect(weeks).toHaveLength(2)
    expect(weeks[0].map((day) => day?.date.slice(8) ?? null)).toEqual([null, null, '02', '03', '04', '05', '06'])
    expect(weeks[1].slice(3)).toEqual([null, null, null, null])
    expect(toWeeks([])).toEqual([])
  })

  it('summarises active days, the longest streak and the busiest day', () => {
    const days = buildDays([point('2026-12-01', 1), point('2026-12-02', 4), point('2026-12-04', 2)], '2026-12-01', '2026-12-05', 'actual_cost')
    expect(summarize(days)).toMatchObject({ activeDays: 3, longestStreak: 2, busiest: { date: '2026-12-02' } })
    expect(summarize([])).toEqual({ activeDays: 0, longestStreak: 0, busiest: null })
  })

  it('cuts the current month at today and lists recent months across a year change', () => {
    expect(monthRange('2026-12', '2026-12-30')).toEqual({ start: '2026-12-01', end: '2026-12-30' })
    expect(monthRange('2026-11', '2026-12-30')).toEqual({ start: '2026-11-01', end: '2026-11-30' })
    expect(recentMonths(3, new Date(2027, 0, 31))).toEqual(['2027-01', '2026-12', '2026-11'])
  })
})
