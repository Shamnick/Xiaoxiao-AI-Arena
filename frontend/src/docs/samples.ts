import { buildAudioRequest, buildImageRequest, buildTextRequest, buildVideoRequest } from '@/studio/requests'
import type {
  AudioOptions, AudioProtocol, ImageOptions, ImageProtocol, RequestSpec, StudioAsset, StudioMode, StudioProtocol, TextProtocol, VideoIntent, VideoOptions, VideoProtocol
} from '@/studio/types'
import { fitVideoOptions, videoProfile } from '@/studio/videoProfiles'

/** 文档示例共用的内容。所有示例都由创作台的请求构造函数生成，和实际发出的请求一致 */
export const HELLO = '用一句话介绍你自己'
export const SCENE = '雨夜的霓虹街道，一只橘猫撑着透明雨伞'
const EDIT = '把背景换成雪山'
const TUNE = '轻快明亮的电子钢琴小曲'
const SPEECH = '你好，欢迎来到小小科技。'
/** 英文界面里示例文字的译法 */
const ENGLISH: Record<string, string> = {
  [HELLO]: 'Introduce yourself in one sentence.',
  [SCENE]: 'A ginger cat under a clear umbrella on a neon street, rainy night',
  [EDIT]: 'Replace the background with snowy mountains',
  [TUNE]: 'A light, bright electric piano tune',
  [SPEECH]: 'Hello, and welcome to Xiaoxiao Tech.',
  你好: 'Hello',
  需要反复引用的长文档: 'A long document you will refer to often',
  需要判断的内容: 'The content to judge',
  判断这段内容是否不安全: 'Is this content unsafe?',
  白色背景上的一只陶瓷杯: 'A ceramic cup on a white background',
  木桌上的一只陶瓷杯: 'A ceramic cup on a wooden table',
  '今天有哪些 AI 新闻': 'AI news today',
  'AI 新闻': 'AI news',
  zh: 'en'
}

function translate(value: unknown): unknown {
  if (typeof value === 'string') return ENGLISH[value] ?? value
  if (Array.isArray(value)) return value.map(translate)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, translate(item)]))
  return value
}

/** 按界面语言显示示例 */
export const localizeSpec = (spec: RequestSpec, locale: string): RequestSpec =>
  locale === 'zh' ? spec : { ...spec, json: translate(spec.json) as RequestSpec['json'], form: translate(spec.form) as RequestSpec['form'] }

export function localizeResponse(response: string, locale: string): string {
  return locale === 'zh' ? response : JSON.stringify(translate(JSON.parse(response)), null, 2)
}

export const IMAGE_SAMPLE: ImageOptions = { size: 'auto', aspect: '16:9', resolution: 'auto', quality: 'auto', background: 'auto', format: 'png', count: 1 }
export const VIDEO_SAMPLE: VideoOptions = { intent: 'text', aspect: '16:9', resolution: '720p', duration: 5, audio: true }
export const AUDIO_SAMPLE: AudioOptions = { voice: '21m00Tcm4TlvDq8ikWAM', format: 'mp3', speed: 1, language: 'auto', lyrics: '', instrumental: false }

const asset = (kind: StudioAsset['kind'], name: string): StudioAsset => ({ id: name, kind, name, url: `https://example.com/${name}` })
export const CLIP: StudioAsset = { id: 'clip', kind: 'audio', name: 'speech.mp3', url: 'data:audio/mpeg;base64,AA==' }
export const PHOTO: StudioAsset = { id: 'photo', kind: 'image', name: 'photo.png', url: 'data:image/png;base64,AA==' }

export const REMOTE_PHOTO = asset('image', 'photo.png')

const VIDEO_ASSETS: Record<VideoIntent, StudioAsset[]> = {
  text: [],
  frames: [asset('image', 'first.png'), asset('image', 'last.png')],
  reference: [asset('image', 'character.png'), asset('image', 'place.png'), asset('image', 'style.png')],
  edit: [asset('video', 'source.mp4')],
  extend: [asset('video', 'source.mp4')]
}

/** 示例用一次性返回，和文档里的返回示例对得上；流式写法在「约定」里说明 */
export function textSample(protocol: TextProtocol, model: string): RequestSpec {
  const spec = buildTextRequest(protocol, model, [{ role: 'user', text: HELLO }], { system: '', temperature: null, maxTokens: protocol === 'messages' ? 1024 : null })
  const { stream: _stream, ...json } = spec.json ?? {}
  return { ...spec, json, path: spec.path.replace(':streamGenerateContent?alt=sse', ':generateContent') }
}

export const imageSample = (protocol: ImageProtocol, model: string, references: StudioAsset[] = [], options: Partial<ImageOptions> = {}): RequestSpec =>
  buildImageRequest(protocol, { model, prompt: references.length ? EDIT : SCENE, references, options: { ...IMAGE_SAMPLE, ...options } })

export function videoSample(protocol: VideoProtocol, model: string, intent?: VideoIntent): RequestSpec {
  const profile = videoProfile(protocol, model)!
  const intents = Object.keys(profile.intents) as VideoIntent[]
  const options = fitVideoOptions({ ...VIDEO_SAMPLE, intent: intent ?? intents[0] }, profile, intents)
  const rule = profile.intents[options.intent]
  return buildVideoRequest(protocol, { model, prompt: SCENE, assets: VIDEO_ASSETS[options.intent].slice(0, rule?.max ?? 0), options })
}

export const audioSample = (protocol: AudioProtocol, model: string): RequestSpec =>
  buildAudioRequest(protocol, {
    model, options: AUDIO_SAMPLE, asset: CLIP,
    prompt: protocol === 'music' ? TUNE : protocol === 'speech' ? SPEECH : ''
  })

/** 每种格式对应的文档小节 */
export const PROTOCOL_DOCS: Record<StudioProtocol, string> = {
  chat: 'chat-completions', responses: 'responses', messages: 'messages', gemini: 'gemini',
  images: 'image-generations', 'images-async': 'image-async', 'responses-image': 'image-responses', 'gemini-image': 'image-gemini',
  'openai-video': 'video-create', 'grok-video': 'video-grok', seedance: 'video-seedance',
  speech: 'audio-speech', transcription: 'audio-transcriptions', music: 'audio-music'
}

const DOC_PROTOCOLS = Object.fromEntries(Object.entries(PROTOCOL_DOCS).map(([protocol, doc]) => [doc, protocol])) as Record<string, StudioProtocol | undefined>
export const protocolForDoc = (doc: string): StudioProtocol | undefined => DOC_PROTOCOLS[doc]

/** 某个模型用某种格式时的完整请求 */
export function sampleRequest(mode: StudioMode, protocol: StudioProtocol, model: string): RequestSpec {
  if (mode === 'text') return textSample(protocol as TextProtocol, model)
  if (mode === 'image') return imageSample(protocol as ImageProtocol, model)
  if (mode === 'video') return videoSample(protocol as VideoProtocol, model)
  return audioSample(protocol as AudioProtocol, model)
}
