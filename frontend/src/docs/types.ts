import type { RequestSpec, StudioMode } from '@/studio/types'

/** 文档内容较长且只在这一页使用，中英文放在一起，便于对照修改 */
export type Localized = { zh: string; en: string }
export interface DocParam { name: string; type: string; required?: boolean; desc: Localized }
export interface DocEndpoint {
  id: string
  title: Localized
  desc: Localized
  /** 密钥所在分组需要满足的条件 */
  group?: Localized
  /** 计费方式 */
  billing?: Localized
  spec: RequestSpec
  /** 功能相同的其他路径 */
  aliases?: string[]
  /** 同一组里的其他操作，例如取消、下载 */
  related?: Array<{ method: string; path: string; desc: Localized }>
  params?: DocParam[]
  /** 返回字段 */
  fields?: DocParam[]
  response?: string
  notes?: Localized[]
  studio?: StudioMode
}
export interface DocSection {
  id: string
  title: Localized
  intro?: Localized
  /** 在本节开头显示各模型系列的参数对照 */
  guide?: 'image' | 'video'
  endpoints: DocEndpoint[]
}

export const L = (zh: string, en: string): Localized => ({ zh, en })
export const P = (name: string, type: string, zh: string, en: string, required = false): DocParam => ({ name, type, required, desc: L(zh, en) })
export const json = (value: unknown) => JSON.stringify(value, null, 2)

export const MODEL = P('model', 'string', '模型名称，可在上方「模型与接口」或「模型列表」接口中查看。', 'Model name. See Models and endpoints above, or the model list endpoint.', true)
export const PROMPT = P('prompt', 'string', '画面描述。', 'What to generate.', true)
export const STREAM = P('stream', 'boolean', '为 true 时以 SSE 逐段返回，默认 false。', 'Return the reply incrementally as SSE. Defaults to false.')
export const MEDIA_PERMISSION = L('分组需要开启「允许图片生成」，视频也使用这个权限。', 'The group must allow image generation. The same permission covers video.')
export const BY_TOKEN = L('按 Token 计费，输入、输出和缓存分别计价。', 'Billed by token, with separate prices for input, output and cache.')
