import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import BrandHome from '../BrandHome.vue'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, locale: 'zh' })
}))

vi.mock('@/composables/useClipboard', () => ({
  useClipboard: () => ({ copied: false, copyToClipboard: vi.fn() })
}))

function mountHome() {
  return mount(BrandHome, {
    props: {
      siteName: '小小科技', siteLogo: '', siteSubtitle: '', docUrl: '',
      isAuthenticated: false, dashboardPath: '/dashboard', showModelPlaza: false
    },
    global: { stubs: { RouterLink: RouterLinkStub, LocaleSwitcher: true } }
  })
}

describe('BrandHome failover demo', () => {
  beforeEach(() => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList)
  })

  it('moves the request to the next available account and back', async () => {
    const wrapper = mountHome()
    const accounts = wrapper.findAll('[role="switch"]')
    const active = () => accounts.map((account) => account.text().includes('failover.active'))
    expect(active()).toEqual([true, false, false])

    await accounts[0].trigger('click')
    expect(active()).toEqual([false, true, false])
    expect(accounts[0].attributes('aria-checked')).toBe('false')

    await accounts[1].trigger('click')
    await accounts[2].trigger('click')
    expect(active()).toEqual([false, false, false])
    expect(wrapper.text()).toContain('brandHome.failover.allDown')

    await accounts[2].trigger('click')
    expect(active()).toEqual([false, false, true])
  })
})
