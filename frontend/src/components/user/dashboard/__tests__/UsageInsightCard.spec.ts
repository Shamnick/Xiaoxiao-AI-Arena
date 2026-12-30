import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import UsageInsightCard from '../UsageInsightCard.vue'

const { getInsights, updateProfile, showSuccess, showError } = vi.hoisted(() => ({
  getInsights: vi.fn(), updateProfile: vi.fn(), showSuccess: vi.fn(), showError: vi.fn()
}))
vi.mock('@/api/usage', () => ({ usageAPI: { getInsights } }))
vi.mock('@/api/user', () => ({ userAPI: { updateProfile } }))
vi.mock('@/stores/app', () => ({ useAppStore: () => ({ cachedPublicSettings: null, showSuccess, showError }) }))
vi.mock('vue-i18n', async () => ({
  ...(await vi.importActual<typeof import('vue-i18n')>('vue-i18n')),
  useI18n: () => ({ t: (key: string) => key })
}))

const LEGACY_KEY = 'xiaoxiao:usage:budget-limit'
const insights = (limit?: number, extra = {}) => ({
  month: '2026-12', month_actual_cost: 5, daily_average: 1, projected_cost: 31, days_elapsed: 5, days_in_month: 31,
  today_actual_cost: 1, today_requests: 2, month_tokens: 100, month_over_month_percent: null, top_models: [],
  budget_notify_enabled: true, budget_email_available: true,
  budget: limit ? { limit, spent: 5, remaining: limit - 5, usage_percent: 50, level: 'ok', exceeded: false, projected_exceed: false } : undefined,
  ...extra
})
async function open() {
  const wrapper = mount(UsageInsightCard, { global: { stubs: { Icon: true, Skeleton: true, RouterLink: true } } })
  await flushPromises()
  return wrapper
}

describe('UsageInsightCard budget', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    updateProfile.mockResolvedValue({})
  })

  it('saves the budget to the account and clears it with zero', async () => {
    getInsights.mockResolvedValueOnce(insights()).mockResolvedValue(insights(20))
    const wrapper = await open()
    await wrapper.get('input').setValue('20.004')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(updateProfile).toHaveBeenLastCalledWith({ monthly_budget: 20 })
    expect(wrapper.text()).toContain('features.insights.budgetEmailHint')

    await wrapper.get('input').setValue('')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(updateProfile).toHaveBeenLastCalledWith({ monthly_budget: 0 })
  })

  it('switches email alerts and says when mail is not set up', async () => {
    getInsights.mockResolvedValue(insights(20, { budget_email_available: false }))
    const wrapper = await open()
    expect(wrapper.text()).toContain('features.insights.budgetEmailUnavailable')
    await wrapper.get('[role="switch"]').trigger('click')
    expect(updateProfile).toHaveBeenCalledWith({ monthly_budget_notify_enabled: false })
  })

  it('hands a browser-stored budget to the account once', async () => {
    localStorage.setItem(LEGACY_KEY, '30')
    getInsights.mockResolvedValueOnce(insights()).mockResolvedValue(insights(30))
    await open()
    expect(updateProfile).toHaveBeenCalledWith({ monthly_budget: 30 })
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull()
  })

  it('keeps the account budget over the browser one, and keeps the old value if the handover fails', async () => {
    localStorage.setItem(LEGACY_KEY, '30')
    getInsights.mockResolvedValue(insights(20))
    await open()
    expect(updateProfile).not.toHaveBeenCalled()
    expect(localStorage.getItem(LEGACY_KEY)).toBeNull()

    localStorage.setItem(LEGACY_KEY, '30')
    getInsights.mockResolvedValue(insights())
    updateProfile.mockRejectedValue(new Error('offline'))
    await open()
    expect(localStorage.getItem(LEGACY_KEY)).toBe('30')
  })
})
