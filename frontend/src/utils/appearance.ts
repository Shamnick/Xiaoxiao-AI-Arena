import { reactive } from 'vue'

/** 站点外观偏好：动效开关与主题色调，保存在当前浏览器 */
export type AccentTone = 'neon' | 'aurora' | 'sunset' | 'sakura'

export interface AppearancePrefs {
  reducedMotion: boolean
  accent: AccentTone
}

export const APPEARANCE_STORAGE_KEY = 'xiaoxiao:appearance'
export const ACCENT_TONES: AccentTone[] = ['neon', 'aurora', 'sunset', 'sakura']

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

function readPrefs(): AppearancePrefs {
  const fallback: AppearancePrefs = { reducedMotion: prefersReducedMotion(), accent: 'neon' }
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<AppearancePrefs>
    return {
      reducedMotion: typeof parsed.reducedMotion === 'boolean' ? parsed.reducedMotion : fallback.reducedMotion,
      accent: ACCENT_TONES.includes(parsed.accent as AccentTone) ? (parsed.accent as AccentTone) : 'neon'
    }
  } catch {
    return fallback
  }
}

export const appearancePrefs = reactive<AppearancePrefs>(readPrefs())

/** 把偏好写到根元素，供 style.css 中的选择器使用 */
export function applyAppearance(): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.dataset.motion = appearancePrefs.reducedMotion ? 'reduced' : 'full'
  root.dataset.accent = appearancePrefs.accent
}

function persist(): void {
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify({
      reducedMotion: appearancePrefs.reducedMotion,
      accent: appearancePrefs.accent
    }))
  } catch {
    // 隐私模式等环境无法写入，忽略即可
  }
  applyAppearance()
}

export function setReducedMotion(value: boolean): void {
  appearancePrefs.reducedMotion = value
  persist()
}

export function setAccentTone(value: AccentTone): void {
  if (!ACCENT_TONES.includes(value)) return
  appearancePrefs.accent = value
  persist()
}

export function resetAppearance(): void {
  appearancePrefs.reducedMotion = prefersReducedMotion()
  appearancePrefs.accent = 'neon'
  persist()
}

export function useAppearance() {
  return { prefs: appearancePrefs, setReducedMotion, setAccentTone, resetAppearance }
}

applyAppearance()
