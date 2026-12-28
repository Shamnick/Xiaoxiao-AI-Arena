import { getPlatformSpec } from '@/constants/platformCatalog'
import type { ImageProtocol, StudioMode, StudioProtocol, TextProtocol, VideoIntent, VideoProtocol } from './types'
import { videoProfile } from './videoProfiles'

const VIDEO_MODEL = /video|seedance|\bsora|\bveo|kling|hailuo|\bwan\d|happywan|pixverse|^omni_|minimax-h3/i
const IMAGE_MODEL = /^gpt-image|^chatgpt-image|^dall-e|imagine|nano-banana|^imagen|seedream|[-_]image(?:[-_.]|$)/i
/** 这些模型不能用来对话，也不生成图像或视频 */
const HIDDEN_MODEL = /embed|whisper|\btts\b|-tts|transcribe|moderation|realtime|auto-review|^eleven_|scribe|^music_|lyria|seed-audio|seedance-asset|context-ir/i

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
export function protocolsFor(mode: StudioMode, group: StudioGroup | null | undefined, model = ''): StudioProtocol[] {
  // 组合分组按模型名选平台，Gemini 模型不会进入 OpenAI 的图像接口
  const geminiOnly = mode === 'image' && group?.platform === 'composite' && isGeminiModel(model)
  return groupProtocols(mode, group).filter((protocol) => (geminiOnly ? protocol === 'gemini-image' : !FOREIGN_MODEL[protocol]?.test(model)))
}

/** 能认出厂商的模型，不显示一定用不了的格式 */
const FOREIGN_MODEL: Partial<Record<StudioProtocol, RegExp>> = {
  'responses-image': /^grok|^gemini|nano-banana|seedream|^qwen/i,
  'gemini-image': /^gpt|^chatgpt|^dall-e|^grok|seedream|^qwen/i,
  'grok-video': /seedance|kling|wan|minimax|pixverse|^omni_|^muse|sora/i,
  seedance: /^grok|kling|wan|minimax|pixverse|^omni_|^muse|sora/i
}

function groupProtocols(mode: StudioMode, group: StudioGroup | null | undefined): StudioProtocol[] {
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
  if (composite || platform === 'openai') protocols.push('openai-video')
  if (composite || platform === 'grok') protocols.push('grok-video')
  if (composite || platform === 'openai') protocols.push('seedance')
  return protocols
}

/** 按模型挑一个最合适的格式；用户可以在页面里改 */
export function defaultProtocol(mode: StudioMode, group: StudioGroup | null | undefined, model: string): StudioProtocol | null {
  const available = protocolsFor(mode, group, model)
  const prefer = (protocol: StudioProtocol) => (available.includes(protocol) ? protocol : null)
  let choice: StudioProtocol | null = null
  if (mode === 'text') {
    if (/^claude/i.test(model) || getPlatformSpec(group?.platform)?.gateway === 'anthropic') choice = prefer('messages')
    else if (isGeminiModel(model)) choice = prefer('gemini')
  } else if (mode === 'image') {
    choice = isGeminiModel(model) ? prefer('gemini-image') : prefer('images')
  } else {
    choice = /^ep-/i.test(model) ? prefer('seedance') : null
  }
  return choice ?? available[0] ?? null
}

export type ImageFamily = 'gpt' | 'grok' | 'gemini' | 'seedream' | 'qwen'
export function imageFamily(protocol: StudioProtocol | null, model: string): ImageFamily {
  if (protocol === 'gemini-image' || isGeminiModel(model)) return 'gemini'
  if (/seedream/i.test(model)) return 'seedream'
  if (/^qwen/i.test(model)) return 'qwen'
  return /^grok/i.test(model) ? 'grok' : 'gpt'
}

const RATIOS = ['1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16']
export const IMAGE_CHOICES = {
  sizes: {
    gpt: ['auto', '1024x1024', '1536x1024', '1024x1536', '2048x2048', '2048x1152', '1152x2048', '3840x2160', '2160x3840'],
    seedream: ['2048x2048', '2560x1440', '1440x2560', '2304x1728', '1728x2304', '2496x1664', '1664x2496', '3024x1296'],
    qwen: ['auto', '1024x1024', '1536x1024', '1024x1536', '1664x928', '928x1664', '2048x2048'],
    grok: [], gemini: []
  } as Record<ImageFamily, string[]>,
  aspects: ['auto', ...RATIOS],
  qualities: ['auto', 'low', 'medium', 'high'],
  backgrounds: ['auto', 'opaque', 'transparent'],
  formats: ['png', 'jpeg', 'webp'],
  resolutions: { gpt: [], seedream: [], qwen: [], grok: ['auto', '1k', '2k'], gemini: ['auto', '1K', '2K', '4K'] } as Record<ImageFamily, string[]>
}
/** Grok 改图最多 5 张原图，与后端限制一致 */
export const MAX_IMAGE_REFERENCES: Record<ImageFamily, number> = { gpt: 16, grok: 5, gemini: 14, seedream: 10, qwen: 3 }

/** Grok 原生格式的编辑和延长只有 Grok 分组能用，组合分组不支持 */
export function videoIntents(protocol: StudioProtocol | null, group: StudioGroup | null | undefined, model = ''): VideoIntent[] {
  const intents = Object.keys(videoProfile(protocol, model)?.intents ?? {}) as VideoIntent[]
  return protocol !== 'grok-video' || group?.platform === 'grok' ? intents : intents.filter((intent) => intent !== 'edit' && intent !== 'extend')
}
