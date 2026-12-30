import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { useAdminComplianceStore } from '@/stores/adminCompliance'
import { useAuthStore } from '@/stores/auth'
import { useOnboardingTour } from '../useOnboardingTour'

const { drive } = vi.hoisted(() => ({ drive: vi.fn() }))
vi.mock('@/api/admin/compliance', () => ({ default: { accept: async () => ({ required: false }) } }))
vi.mock('driver.js', () => ({ driver: () => ({ drive, destroy: vi.fn(), isActive: () => false }) }))
vi.mock('driver.js/dist/driver.css', () => ({}))
vi.mock('vue-i18n', async (original) => ({ ...(await original<typeof import('vue-i18n')>()), useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('@/components/Guide/steps', () => ({ getAdminSteps: () => [{ popover: {} }], getUserSteps: () => [] }))

const Host = defineComponent({ setup: () => { useOnboardingTour({ autoStart: true }); return () => null } })

describe('useOnboardingTour auto start', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    drive.mockClear()
    setActivePinia(createPinia())
    useAuthStore().user = { id: 1, role: 'admin' } as never
  })
  afterEach(() => vi.useRealTimers())

  it('waits until the compliance acknowledgement is done', async () => {
    const compliance = useAdminComplianceStore()
    const wrapper = mount(Host)
    await vi.advanceTimersByTimeAsync(5000)
    expect(drive).not.toHaveBeenCalled()

    compliance.requireAcknowledgement()
    await vi.advanceTimersByTimeAsync(5000)
    expect(drive).not.toHaveBeenCalled()

    await compliance.accept('phrase')
    await vi.advanceTimersByTimeAsync(1500)
    expect(drive).toHaveBeenCalledTimes(1)
    wrapper.unmount()
  })

  it('does not start after the layout is gone', async () => {
    const compliance = useAdminComplianceStore()
    compliance.initialized = true
    const wrapper = mount(Host)
    wrapper.unmount()
    await vi.advanceTimersByTimeAsync(5000)
    expect(drive).not.toHaveBeenCalled()
  })
})
