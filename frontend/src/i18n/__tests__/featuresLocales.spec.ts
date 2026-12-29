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

  it('reads changelog entries with nested item arrays', () => {
    const i18n = makeI18n({}, 'zh')
    const raw = i18n.global.tm('features.changelog.entries') as unknown
    expect(Array.isArray(raw)).toBe(true)
    const entry = (raw as Array<{ version: string; items: string[] }>)[0]
    expect(i18n.global.rt(entry.version)).toBeTruthy()
    expect(Array.isArray(entry.items)).toBe(true)
    expect(i18n.global.rt(entry.items[0])).toBeTruthy()
  })
})
