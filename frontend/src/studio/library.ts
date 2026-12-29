import type { AudioOptions, ImageOptions, StudioMode, VideoOptions } from './types'

/** 创作台灵感模板：保存在当前浏览器，可按用途筛选、一键恢复提示词与参数 */
export type TemplateMode = Exclude<StudioMode, 'text'>

export interface StudioTemplate {
  id: string
  mode: TemplateMode
  name: string
  prompt: string
  model?: string
  imageOptions?: ImageOptions
  videoOptions?: VideoOptions
  audioOptions?: AudioOptions
  createdAt: number
}

export const STUDIO_TEMPLATES_KEY = 'xiaoxiao:studio-templates'
const MAX_TEMPLATES = 50

export function loadTemplates(): StudioTemplate[] {
  try {
    const raw = localStorage.getItem(STUDIO_TEMPLATES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is StudioTemplate => {
        if (!item || typeof item !== 'object') return false
        const tpl = item as Partial<StudioTemplate>
        return typeof tpl.id === 'string' && typeof tpl.name === 'string' && typeof tpl.prompt === 'string'
          && (tpl.mode === 'image' || tpl.mode === 'video' || tpl.mode === 'audio')
      })
      .sort((a, b) => b.createdAt - a.createdAt)
  } catch {
    return []
  }
}

function persist(templates: StudioTemplate[]): void {
  try {
    localStorage.setItem(STUDIO_TEMPLATES_KEY, JSON.stringify(templates))
  } catch {
    // 忽略存储失败
  }
}

export function saveTemplate(input: Omit<StudioTemplate, 'id' | 'createdAt'>): StudioTemplate {
  const template: StudioTemplate = {
    ...input,
    id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: Date.now()
  }
  const next = [template, ...loadTemplates()].slice(0, MAX_TEMPLATES)
  persist(next)
  return template
}

export function deleteTemplate(id: string): StudioTemplate[] {
  const next = loadTemplates().filter((item) => item.id !== id)
  persist(next)
  return next
}
