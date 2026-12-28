import { getPlatformSpec } from '@/constants/platformCatalog'
import type { ImageProtocol, StudioMode, StudioProtocol, TextProtocol, VideoIntent, VideoProtocol } from './types'

const VIDEO_MODEL = /video|seedance|\bsora|\bveo|kling|hailuo|\bwan\d/i
const IMAGE_MODEL = /^gpt-image|^chatgpt-image|^dall-e|imagine|nano-banana|^imagen|seedream|[-_]image(?:[-_.]|$)/i
/** 这些模型不能用来对话，也不生成图像或视频 */
const HIDDEN_MODEL = /embed|whisper|\btts\b|-tts|transcribe|moderation|realtime|auto-review/i

/** /v1/models 不返回模型用途，这里按名称判断；自定义名称可以在页面里手动填写 */
export function modelMode(model: string): StudioMode | null {
  if (HIDDEN_MODEL.test(model)) return null
  if (VIDEO_MODEL.test(model)) return 'video'
  return IMAGE_MODEL.test(model) ? 'image' : 'text'
}

export function isGeminiModel(model: string): boolean {
  return /^gemini|nano-banana/i.test(model)
}

/** 密钥所在的分组；只取会影响可用接口的字段 */
export interface StudioGroup {
  platform: string
  allow_messages_dispatch?: boolean
}

/** 分组决定网关开放哪些接口，与 backend/internal/server/routes/gateway.go 的分发规则对应 */
export function protocolsFor(mode: StudioMode, group: StudioGroup | null | undefined): StudioProtocol[] {
  if (!group) return []
  const { platform } = group
  const composite = platform === 'composite'
  if (mode === 'text') {
    const protocols: TextProtocol[] = ['chat', 'responses']
    // OpenAI 分组默认不接受 Anthropic 格式，需要管理员在分组里开启
    if (platform !== 'openai' || group.allow_messages_dispatch) protocols.push('messages')
    return composite || platform === 'gemini' ? [...protocols, 'gemini'] : protocols
  }
  if (mode === 'image') {
    const protocols: ImageProtocol[] = []
    if (composite || platform === 'openai' || platform === 'grok') protocols.push('images', 'images-async')
    if (composite || platform === 'openai') protocols.push('responses-image')
    if (composite || platform === 'gemini') protocols.push('gemini-image')
    return protocols
  }
  const protocols: VideoProtocol[] = []
  if (composite || platform === 'grok') protocols.push('grok-video')
  if (composite || platform === 'openai') protocols.push('seedance')
  return protocols
}

/** 按模型挑一个最合适的格式；用户可以在页面里改 */
export function defaultProtocol(mode: StudioMode, group: StudioGroup | null | undefined, model: string): StudioProtocol | null {
  const available = protocolsFor(mode, group)
  const prefer = (protocol: StudioProtocol) => (available.includes(protocol) ? protocol : null)
  let choice: StudioProtocol | null = null
  if (mode === 'text') {
    if (/^claude/i.test(model) || getPlatformSpec(group?.platform)?.gateway === 'anthropic') choice = prefer('messages')
    else if (isGeminiModel(model)) choice = prefer('gemini')
  } else if (mode === 'image') {
    choice = isGeminiModel(model) ? prefer('gemini-image') : prefer('images')
  } else {
    choice = /seedance|^ep-/i.test(model) ? prefer('seedance') : prefer('grok-video')
  }
  return choice ?? available[0] ?? null
}

export type ImageFamily = 'gpt' | 'grok' | 'gemini'
export function imageFamily(protocol: StudioProtocol | null, model: string): ImageFamily {
  if (protocol === 'gemini-image' || isGeminiModel(model)) return 'gemini'
  return /^grok/i.test(model) ? 'grok' : 'gpt'
}

const RATIOS = ['1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16']
export const IMAGE_CHOICES = {
  sizes: ['auto', '1024x1024', '1536x1024', '1024x1536', '2048x2048', '2048x1152', '1152x2048', '3840x2160', '2160x3840'],
  aspects: ['auto', ...RATIOS],
  qualities: ['auto', 'low', 'medium', 'high'],
  backgrounds: ['auto', 'opaque', 'transparent'],
  formats: ['png', 'jpeg', 'webp'],
  resolutions: { gpt: [], grok: ['auto', '1k', '2k'], gemini: ['auto', '1K', '2K', '4K'] } as Record<ImageFamily, string[]>
}
/** Grok 改图最多 5 张原图，与后端限制一致 */
export const MAX_IMAGE_REFERENCES: Record<ImageFamily, number> = { gpt: 16, grok: 5, gemini: 14 }

export const VIDEO_CHOICES: Record<VideoProtocol, { intents: VideoIntent[]; aspects: string[]; resolutions: string[]; durations: number[] }> = {
  'grok-video': {
    intents: ['text', 'frames', 'reference', 'edit', 'extend'],
    aspects: ['auto', ...RATIOS],
    resolutions: ['480p', '720p', '1080p'],
    durations: [4, 5, 6, 8, 10, 12, 15]
  },
  seedance: {
    intents: ['text', 'frames', 'reference'],
    aspects: ['adaptive', '16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    resolutions: ['480p', '720p', '1080p'],
    durations: [4, 5, 6, 8, 10, 12, 15]
  }
}

/** 编辑和延长视频只有 Grok 分组能用，组合分组不支持 */
export function videoIntents(protocol: StudioProtocol | null, group: StudioGroup | null | undefined): VideoIntent[] {
  if (protocol !== 'grok-video' && protocol !== 'seedance') return []
  const { intents } = VIDEO_CHOICES[protocol]
  return group?.platform === 'grok' ? intents : intents.filter((intent) => intent !== 'edit' && intent !== 'extend')
}
