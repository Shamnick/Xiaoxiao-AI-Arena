import { beforeEach, describe, expect, it, vi } from 'vitest'

async function loadModule() {
  vi.resetModules()
  return import('../useRecentRoutes')
}

describe('recent routes', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('records paths without query and dedupes', async () => {
    const mod = await loadModule()
    mod.recordRecentRoute('/keys?page=2')
    mod.recordRecentRoute('/usage')
    mod.recordRecentRoute('/keys')
    expect(mod.recentRoutes.value).toEqual(['/keys', '/usage'])
  })

  it('ignores auth pages and relative paths, caps at five', async () => {
    const mod = await loadModule()
    mod.recordRecentRoute('/login')
    mod.recordRecentRoute('/register')
    mod.recordRecentRoute('keys')
    expect(mod.recentRoutes.value).toEqual([])
    for (const path of ['/a', '/b', '/c', '/d', '/e', '/f']) mod.recordRecentRoute(path)
    expect(mod.recentRoutes.value).toHaveLength(5)
    expect(mod.recentRoutes.value[0]).toBe('/f')
    expect(mod.recentRoutes.value).not.toContain('/a')
  })

  it('clears routes and storage', async () => {
    const mod = await loadModule()
    mod.recordRecentRoute('/keys')
    mod.clearRecentRoutes()
    expect(mod.recentRoutes.value).toEqual([])
    expect(localStorage.getItem('xiaoxiao:recent-routes')).toBeNull()
  })
})
