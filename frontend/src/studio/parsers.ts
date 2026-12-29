import type { ImageProtocol, JobStatus, StudioOutput, TextProtocol, TokenUsage, VideoProtocol } from './types'

// 上游返回的结构不固定，这里只读取需要的字段
type Loose = any

export interface TextDelta {
  text?: string
  thinking?: string
  usage?: Partial<TokenUsage>
  error?: string
}

/** 把任意形式的错误整理成一句话 */
export function errorMessage(body: Loose, fallback = ''): string {
  const error = body?.error ?? body?.response?.error ?? body
  if (typeof error === 'string') return error || fallback
  return error?.message || error?.code || body?.message || fallback
}

export function parseTextEvent(protocol: TextProtocol, event: Loose): TextDelta {
  if (event?.error || event?.type === 'error') return { error: errorMessage(event, 'error') }
  if (protocol === 'chat') {
    const delta = event.choices?.[0]?.delta
    return {
      text: delta?.content || undefined,
      thinking: delta?.reasoning_content || delta?.reasoning || undefined,
      usage: event.usage ? { input: event.usage.prompt_tokens, output: event.usage.completion_tokens } : undefined
    }
  }
  if (protocol === 'responses') {
    if (event.type === 'response.output_text.delta' || event.type === 'response.refusal.delta') return { text: event.delta }
    if (/^response\.reasoning.*\.delta$/.test(event.type)) return { thinking: event.delta }
    if (event.type === 'response.failed') return { error: errorMessage(event.response, 'failed') }
    const usage = event.response?.usage
    return usage ? { usage: { input: usage.input_tokens, output: usage.output_tokens } } : {}
  }
  if (protocol === 'messages') {
    const inputTokens = (usage: Loose) => (usage?.input_tokens ?? 0) + (usage?.cache_read_input_tokens ?? 0) + (usage?.cache_creation_input_tokens ?? 0)
    if (event.type === 'message_start') return { usage: { input: inputTokens(event.message?.usage) } }
    if (event.type === 'content_block_delta') return { text: event.delta?.text, thinking: event.delta?.thinking }
    // 转换自其他平台的回复，输入用量到最后才给出
    return event.type === 'message_delta' ? { usage: { input: inputTokens(event.usage) || undefined, output: event.usage?.output_tokens } } : {}
  }
  const parts: Loose[] = event.candidates?.[0]?.content?.parts ?? []
  const join = (thought: boolean) => parts.filter((part) => Boolean(part.thought) === thought).map((part) => part.text ?? '').join('')
  const usage = event.usageMetadata
  return {
    text: join(false) || undefined,
    thinking: join(true) || undefined,
    usage: usage ? { input: usage.promptTokenCount ?? 0, output: (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0) } : undefined,
    error: event.promptFeedback?.blockReason
  }
}

/** 逐条读出 SSE 的 data 内容；兼容 \r\n 和分片截断 */
export async function* readEvents(stream: ReadableStream<Uint8Array>): AsyncGenerator<Loose> {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      const lines = buffer.split(/\r?\n/)
      buffer = done ? '' : lines.pop()!
      for (const line of lines) {
        if (!line.startsWith('data:')) continue
        const data = line.slice(5).trim()
        if (!data || data === '[DONE]') continue
        try {
          yield JSON.parse(data)
        } catch {
          // 心跳或非 JSON 内容，跳过
        }
      }
      if (done) return
    }
  } finally {
    reader.cancel().catch(() => {})
  }
}

export function base64ToBlob(data: string, mime: string): Blob {
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

/** 上游不一定注明格式，按 base64 开头的文件标识判断 */
function sniffImageMime(data: string): string {
  if (data.startsWith('/9j/')) return 'image/jpeg'
  return data.startsWith('UklGR') ? 'image/webp' : 'image/png'
}
const imageOutput = (data: string, mime?: string): StudioOutput => ({ kind: 'image', blob: base64ToBlob(data, mime || sniffImageMime(data)) })

export interface ImageResult {
  outputs: StudioOutput[]
  /** 模型随图返回的文字，没有出图时用来说明原因 */
  note?: string
}

export function parseImageResponse(protocol: ImageProtocol, body: Loose): ImageResult {
  if (protocol === 'gemini-image') {
    const parts: Loose[] = (body?.candidates ?? []).flatMap((candidate: Loose) => candidate.content?.parts ?? [])
    const inline = parts.map((part) => part.inlineData ?? part.inline_data).filter((item) => item?.data)
    const note = parts.filter((part) => !part.thought).map((part) => part.text ?? '').join('').trim()
    return {
      outputs: inline.map((item) => imageOutput(item.data, item.mimeType ?? item.mime_type)),
      note: note || body?.promptFeedback?.blockReason || undefined
    }
  }
  if (protocol === 'responses-image') {
    const items: Loose[] = body?.output ?? []
    const note = items.flatMap((item) => item.content ?? []).map((part: Loose) => part.text ?? part.refusal ?? '').join('').trim()
    return {
      outputs: items.filter((item) => item.type === 'image_generation_call' && item.result).map((item) => imageOutput(item.result)),
      note: note || undefined
    }
  }
  const data: Loose[] = (body?.result ?? body)?.data ?? []
  return {
    outputs: data.flatMap((item): StudioOutput[] => (item.b64_json ? [imageOutput(item.b64_json)] : item.url ? [{ kind: 'image', url: item.url }] : [])),
    note: data.find((item) => item.revised_prompt)?.revised_prompt
  }
}

export interface TranscriptionResult {
  outputs: StudioOutput[]
  /** 识别出的语言、音频时长和分段信息 */
  note?: string
}

/** 语音转文字：上游返回 text，外加语言和时长 */
export function parseTranscription(body: Loose): TranscriptionResult {
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  const meta: string[] = []
  if (body?.language_code) meta.push(String(body.language_code))
  const seconds = Number(body?.audio_duration_secs)
  if (seconds > 0) meta.push(`${seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)}s`)
  return { outputs: text ? [{ kind: 'text', text }] : [], note: meta.length ? meta.join(' · ') : undefined }
}

export function parseTaskId(body: Loose): string {
  return String(body?.request_id ?? body?.task_id ?? body?.id ?? body?.data?.request_id ?? body?.data?.id ?? '')
}

const DONE = ['done', 'completed', 'succeeded', 'success']
const FAILED = ['failed', 'expired', 'cancelled', 'canceled', 'error']

export function parseTask(protocol: ImageProtocol | VideoProtocol, body: Loose): { status: JobStatus; outputs: StudioOutput[]; note?: string; error?: string } {
  const state = String(body?.status ?? '').toLowerCase()
  if (FAILED.includes(state)) return { status: 'failed', outputs: [], error: errorMessage({ error: body.error ?? state }, state) }
  if (protocol === 'images-async') {
    return state === 'completed' ? { status: 'done', ...parseImageResponse('images', body) } : { status: 'running', outputs: [] }
  }
  // xAI 的状态响应以 video.url 为准，个别兼容服务不返回 status
  const url = protocol === 'seedance' ? body?.content?.video_url : body?.video?.url ?? body?.video_url ?? body?.url
  if (url && (!state || DONE.includes(state))) return { status: 'done', outputs: [{ kind: 'video', url }] }
  if (DONE.includes(state)) return { status: 'failed', outputs: [], error: 'missing video url' }
  return { status: 'running', outputs: [] }
}
