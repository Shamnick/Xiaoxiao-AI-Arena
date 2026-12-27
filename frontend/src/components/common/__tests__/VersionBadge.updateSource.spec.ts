import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import VersionBadge from '../VersionBadge.vue'

const store = vi.hoisted(() => ({
  currentVersion: '1.0.0',
  latestVersion: '1.0.0',
  hasUpdate: false,
  buildType: 'release',
  updateRepo: '',
  fetchVersion: vi.fn(),
  clearVersionCache: vi.fn()
}))
vi.mock('@/stores', () => ({ useAuthStore: () => ({ isAdmin: true }), useAppStore: () => store }))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key })
}))
vi.mock('@/composables/useClipboard', () => ({ useClipboard: () => ({ copied: false, copyToClipboard: vi.fn() }) }))

async function open(updateRepo: string) {
  store.updateRepo = updateRepo
  const wrapper = mount(VersionBadge)
  await wrapper.get('button').trigger('click')
  return wrapper.text()
}

describe('VersionBadge update source', () => {
  it('未配置更新来源时不声称已是最新版本，也不提供回退', async () => {
    const text = await open('')
    expect(text).toContain('version.updateDisabled')
    expect(text).not.toContain('version.upToDate')
    expect(text).not.toContain('version.rollback')
  })

  it('配置更新来源后恢复版本状态和回退入口', async () => {
    const text = await open('example/fork')
    expect(text).toContain('version.upToDate')
    expect(text).toContain('version.rollback')
    expect(text).not.toContain('version.updateDisabled')
  })
})
