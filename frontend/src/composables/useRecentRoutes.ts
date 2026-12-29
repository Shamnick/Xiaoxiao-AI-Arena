import { ref } from 'vue'

/** 最近访问过的站内页面，最多保留 5 条，供侧栏快捷区展示 */
const STORAGE_KEY = 'xiaoxiao:recent-routes'
const MAX_RECENT = 5
const IGNORED_PREFIXES = ['/login', '/register', '/setup', '/auth', '/forgot-password', '/reset-password']

export const recentRoutes = ref<string[]>(readRecentRoutes())

function readRecentRoutes(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is string => typeof item === 'string' && item.startsWith('/')).slice(0, MAX_RECENT)
  } catch {
    return []
  }
}

export function recordRecentRoute(path: string): void {
  if (!path || !path.startsWith('/')) return
  if (IGNORED_PREFIXES.some((prefix) => path.startsWith(prefix))) return
  const normalized = path.split('?')[0]
  const next = [normalized, ...recentRoutes.value.filter((item) => item !== normalized)].slice(0, MAX_RECENT)
  recentRoutes.value = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    // 忽略存储失败
  }
}

export function clearRecentRoutes(): void {
  recentRoutes.value = []
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // 忽略存储失败
  }
}

export function useRecentRoutes() {
  return { recentRoutes, recordRecentRoute, clearRecentRoutes }
}
