export type StudioMode = 'text' | 'image' | 'video' | 'audio'

export type TextProtocol = 'chat' | 'responses' | 'messages' | 'gemini'
export type ImageProtocol = 'images' | 'images-async' | 'responses-image' | 'gemini-image'
export type VideoProtocol = 'openai-video' | 'grok-video' | 'seedance'
export type AudioProtocol = 'speech' | 'transcription' | 'music'
export type StudioProtocol = TextProtocol | ImageProtocol | VideoProtocol | AudioProtocol

/** 参考素材：本地文件以 data URL 保存，远程素材保存网址 */
export interface StudioAsset {
  id: string
  kind: 'image' | 'video' | 'audio'
  name: string
  url: string
}

export interface ChatTurn {
  role: 'user' | 'assistant'
  text: string
  images?: string[]
  thinking?: string
  error?: string
  errorStatus?: number
  model?: string
  usage?: TokenUsage
}

export interface TokenUsage {
  input: number
  output: number
}

export interface TextOptions {
  system: string
  /** 空值表示不传，由模型决定 */
  temperature: number | null
  maxTokens: number | null
}

export interface ImageOptions {
  size: string
  aspect: string
  resolution: string
  quality: string
  background: string
  format: string
  count: number
}

export type VideoIntent = 'text' | 'frames' | 'reference' | 'edit' | 'extend'

export interface VideoOptions {
  intent: VideoIntent
  aspect: string
  resolution: string
  duration: number
  audio: boolean
}

export interface AudioOptions {
  /** ElevenLabs 音色编号，例如 21m00Tcm4TlvDq8ikWAM */
  voice: string
  format: 'mp3' | 'wav' | 'opus'
  /** 语速，1 为原速 */
  speed: number
  /** 转文字时的语言，auto 表示自动识别 */
  language: string
  /** 音乐生成的歌词，留空则按提示词决定 */
  lyrics: string
  /** 只生成纯音乐 */
  instrumental: boolean
}

/** 与传输方式无关的请求描述：既用来发请求，也用来生成示例代码 */
export interface RequestSpec {
  method: 'GET' | 'POST' | 'DELETE'
  path: string
  auth: 'bearer' | 'google' | 'anthropic'
  json?: Record<string, unknown>
  form?: Array<[string, string | FormFile]>
}

export interface FormFile {
  name: string
  dataUrl: string
}

export type JobStatus = 'running' | 'done' | 'failed'

export interface StudioOutput {
  kind: 'image' | 'video' | 'audio' | 'text'
  /** 已保存在浏览器里的内容；拿不到时只有 url */
  blob?: Blob
  url?: string
  /** 音频转文字得到的文本 */
  text?: string
}

export interface StudioJob {
  id: string
  userId: number
  mode: 'image' | 'video' | 'audio'
  protocol: ImageProtocol | VideoProtocol | AudioProtocol
  model: string
  prompt: string
  keyId: number
  createdAt: number
  finishedAt?: number
  status: JobStatus
  /** 异步任务编号，刷新页面后用它继续查询 */
  taskId?: string
  outputs: StudioOutput[]
  note?: string
  error?: string
  /** HTTP 状态码；页面在出图途中关闭时为 INTERRUPTED */
  errorStatus?: number
  /** 生成时使用的参数摘要，显示在作品卡片上 */
  params?: string[]
}

export const INTERRUPTED = -1
