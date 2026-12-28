import { describe, expect, it } from 'vitest'
import en from '@/i18n/locales/en'
import { localizeSiteName, localizeSiteSubtitle } from '../brand'

describe('brand name', () => {
  const english = (key: string) => ({ 'brand.name': en.brand.name, 'brand.subtitle': en.brand.subtitle })[key] ?? key
  it('follows the interface language unless the site was renamed', () => {
    expect(localizeSiteName('小小科技', english)).toBe('Xiaoxiao Tech')
    expect(localizeSiteName('', english)).toBe('Xiaoxiao Tech')
    expect(localizeSiteName('我的站点', english)).toBe('我的站点')
    expect(localizeSiteSubtitle('AI 服务中转平台', english)).toBe('AI API gateway')
    expect(localizeSiteSubtitle('自定义', english)).toBe('自定义')
  })
  it('keeps the original name until messages are loaded', () => {
    expect(localizeSiteName('小小科技', (key) => key)).toBe('小小科技')
  })
})
