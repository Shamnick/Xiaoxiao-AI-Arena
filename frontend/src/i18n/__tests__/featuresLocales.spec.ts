import { describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import en from '../locales/en'
import zh from '../locales/zh'

function makeI18n(messages: Record<string, unknown>, locale: 'en' | 'zh') {
  return createI18n({ legacy: false, locale, fallbackLocale: 'en', messages: { en, zh } as never })
}

describe('features locale array messages', () => {
  it('reads inspirations arrays through tm/rt in both locales', () => {
    for (const locale of ['zh', 'en'] as const) {
      const i18n = makeI18n({}, locale)
      const raw = i18n.global.tm('features.inspirations.image') as unknown
      expect(Array.isArray(raw)).toBe(true)
      const first = (raw as Array<{ name: string; prompt: string }>)[0]
      expect(i18n.global.rt(first.name)).toBeTruthy()
      expect(i18n.global.rt(first.prompt)).toBeTruthy()
    }
  })

  it('lists the same dated changelog entries in both locales, newest first', () => {
    const [zhDates, enDates] = (['zh', 'en'] as const).map((locale) => {
      const i18n = makeI18n({}, locale)
      const entries = i18n.global.tm('features.changelog.entries') as unknown as Array<{ date: string; items: string[] }>
      return entries.map((entry) => {
        expect(i18n.global.rt(entry.items[0])).toBeTruthy()
        return `${i18n.global.rt(entry.date)} ${entry.items.length}`
      })
    })
    expect(zhDates).toEqual(enDates)
    expect([...zhDates].sort().reverse()).toEqual(zhDates)
  })
})
