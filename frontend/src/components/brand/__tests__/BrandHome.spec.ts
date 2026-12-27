import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import { CONCRETE_PLATFORM_OPTIONS } from '@/constants/platforms'
import BrandHome from '../BrandHome.vue'
import HeroTerminal from '../HeroTerminal.vue'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key, locale: { value: 'zh' } })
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

describe('BrandHome content', () => {
  beforeEach(() => {
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList)
  })

  it('counts and lists the platforms from the backend catalog', () => {
    const wrapper = mountHome()
    expect(wrapper.find('dd').text()).toBe(String(CONCRETE_PLATFORM_OPTIONS.length))
    const listed = wrapper.findAll('#platforms ul:not([aria-hidden="true"]) li').map((item) => item.text())
    expect(listed.sort()).toEqual(CONCRETE_PLATFORM_OPTIONS.map((platform) => platform.label).sort())
  })

  it('labels the terminal as an illustration', () => {
    expect(mountHome().findComponent(HeroTerminal).text()).toContain('brandHome.terminal.note')
  })
})
