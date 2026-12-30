import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import UsageHeatmap from '../UsageHeatmap.vue'

const { getDashboardTrend } = vi.hoisted(() => ({ getDashboardTrend: vi.fn() }))
vi.mock('@/api/usage', () => ({ usageAPI: { getDashboardTrend } }))
vi.mock('vue-i18n', async (original) => ({
  ...(await original<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string, params?: Record<string, unknown>) => (params ? `${key}:${Object.values(params).join(',')}` : key), locale: { value: 'zh' } })
}))

const point = (date: string, actual_cost: number) => ({ date, actual_cost, cost: actual_cost, requests: 2, total_tokens: 10, input_tokens: 5, output_tokens: 5, cache_creation_tokens: 0, cache_read_tokens: 0 })
const render = async (available_from?: string) => {
  getDashboardTrend.mockResolvedValue({ trend: [point('2026-12-28', 1), point('2026-12-29', 3)], available_from })
  const wrapper = mount(UsageHeatmap, {
    global: { stubs: { Teleport: true, MonthlyReportDialog: { props: ['availableFrom'], template: '<div class="report">{{ availableFrom }}</div>' } } }
  })
  await flushPromises()
  return wrapper
}
const dates = (wrapper: Awaited<ReturnType<typeof render>>) => wrapper.findAll('[data-date]').map((cell) => cell.attributes('data-date'))

describe('UsageHeatmap', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 11, 30, 12))
  })
  afterEach(() => vi.useRealTimers())

  it('shows a full year when the site keeps every record', async () => {
    const wrapper = await render('')
    expect(dates(wrapper)).toHaveLength(365)
    expect(wrapper.text()).toContain('usageCalendar.subtitle')
    expect(wrapper.text()).not.toContain('usageCalendar.subtitleSince')
  })

  it('starts at the first fully kept day instead of drawing deleted days as unused', async () => {
    const wrapper = await render('2026-10-01')
    expect(dates(wrapper)[0]).toBe('2026-10-01')
    expect(dates(wrapper)).toHaveLength(91)
    expect(wrapper.text()).toContain('usageCalendar.subtitleSince')
    await wrapper.findAll('button').find((button) => button.text().includes('usageCalendar.report'))!.trigger('click')
    expect(wrapper.find('.report').text()).toBe('2026-10-01')
  })

  it('ignores a retention longer than a year', async () => {
    expect(dates(await render('2025-01-01'))).toHaveLength(365)
  })

  it('summarises active days, streak, busiest day and the daily average', async () => {
    const tiles = (await render('2026-10-01')).findAll('dd').map((item) => item.text())
    expect(tiles).toEqual(['usageCalendar.days:2', 'usageCalendar.days:2', '12月29日', '$2.00'])
  })
})
