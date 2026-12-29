import { beforeEach, describe, expect, it, vi } from 'vitest'

async function loadModule() {
  vi.resetModules()
  return import('../appearance')
}

describe('appearance preferences', () => {
  beforeEach(() => {
    localStorage.clear()
    document.documentElement.removeAttribute('data-motion')
    document.documentElement.removeAttribute('data-accent')
  })

  it('applies default accent and exposes reduced motion on root element', async () => {
    const mod = await loadModule()
    expect(mod.appearancePrefs.accent).toBe('neon')
    expect(document.documentElement.dataset.accent).toBe('neon')
    expect(['reduced', 'full']).toContain(document.documentElement.dataset.motion)
  })

  it('persists accent tone and reduced motion and reflects them on the root', async () => {
    const mod = await loadModule()
    mod.setAccentTone('sunset')
    mod.setReducedMotion(true)
    expect(document.documentElement.dataset.accent).toBe('sunset')
    expect(document.documentElement.dataset.motion).toBe('reduced')
    expect(JSON.parse(localStorage.getItem(mod.APPEARANCE_STORAGE_KEY)!)).toEqual({
      reducedMotion: true,
      accent: 'sunset'
    })
  })

  it('ignores unknown accent tones', async () => {
    const mod = await loadModule()
    mod.setAccentTone('unknown' as never)
    expect(mod.appearancePrefs.accent).toBe('neon')
  })

  it('restores saved preferences on load and tolerates corrupted storage', async () => {
    localStorage.setItem('xiaoxiao:appearance', JSON.stringify({ reducedMotion: true, accent: 'aurora' }))
    const mod = await loadModule()
    expect(mod.appearancePrefs).toMatchObject({ reducedMotion: true, accent: 'aurora' })

    localStorage.setItem('xiaoxiao:appearance', '{bad json')
    const fallback = await loadModule()
    expect(fallback.appearancePrefs.accent).toBe('neon')
  })

  it('resetAppearance restores default accent', async () => {
    const mod = await loadModule()
    mod.setAccentTone('sakura')
    mod.resetAppearance()
    expect(mod.appearancePrefs.accent).toBe('neon')
  })
})
