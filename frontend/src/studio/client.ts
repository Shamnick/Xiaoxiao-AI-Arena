import { buildGatewayUrl } from '@/api/url'
import { base64ToBlob, errorMessage, parseImageResponse, parseTask, parseTaskId, parseTextEvent, parseTranscription, readEvents, type TextDelta } from './parsers'
import { buildPollRequest, splitDataUrl } from './requests'
import { authHeaders } from './snippets'
import type { AudioProtocol, ImageProtocol, RequestSpec, StudioOutput, TextProtocol, VideoProtocol } from './types'

export class GatewayError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

async function send(spec: RequestSpec, key: string, signal?: AbortSignal): Promise<Response> {
  const headers = authHeaders(spec.auth, key)
  let body: BodyInit | undefined
  if (spec.form) {
    const form = new FormData()
    for (const [name, value] of spec.form) {
      if (typeof value === 'string') form.append(name, value)
      else {
        const inline = splitDataUrl(value.dataUrl)!
        form.append(name, base64ToBlob(inline.data, inline.mime), value.name)
      }
    }
    body = form
  } else if (spec.json) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(spec.json)
  }
  const response = await fetch(buildGatewayUrl(spec.path), { method: spec.method, headers, body, signal })
  if (response.ok) return response
  const text = await response.text()
  let message = text.slice(0, 300)
  try {
    message = errorMessage(JSON.parse(text), message)
  } catch {
    // 反向代理可能返回网页，不把整页内容显示出来
    if (/^\s*</.test(text)) message = ''
  }
  throw new GatewayError(message || response.statusText, response.status)
}

async function readJson(response: Response) {
  const body = await response.json()
  // 长时间出图时网关会先返回 200 保持连接，出错信息写在正文里
  if (body?.error) throw new GatewayError(errorMessage(body), response.status)
  return body
}

export async function listModels(key: string, signal?: AbortSignal): Promise<string[]> {
  const body = await readJson(await send({ method: 'GET', path: '/v1/models', auth: 'bearer' }, key, signal))
  return (body.data ?? []).map((model: { id: string }) => model.id)
}

export async function streamText(protocol: TextProtocol, spec: RequestSpec, key: string, onDelta: (delta: TextDelta) => void, signal: AbortSignal): Promise<void> {
  const response = await send(spec, key, signal)
  if (!response.body) throw new GatewayError('empty response', response.status)
  for await (const event of readEvents(response.body)) {
    const delta = parseTextEvent(protocol, event)
    if (delta.error) throw new GatewayError(delta.error, response.status)
    onDelta(delta)
  }
}

export interface MediaResult {
  outputs: StudioOutput[]
  note?: string
}

/** 同步出图直接返回结果；异步任务返回编号，由 waitForTask 继续查询 */
export async function submitMedia(protocol: ImageProtocol | VideoProtocol, spec: RequestSpec, key: string): Promise<MediaResult | { taskId: string }> {
  const body = await readJson(await send(spec, key))
  if (protocol === 'images' || protocol === 'responses-image' || protocol === 'gemini-image') return parseImageResponse(protocol, body)
  const taskId = parseTaskId(body)
  if (!taskId) throw new GatewayError('missing task id', 200)
  return { taskId }
}

const AUDIO_MIME: Record<string, string> = { mp3: 'audio/mpeg', wav: 'audio/wav', opus: 'audio/ogg' }

/** 语音合成和音乐直接返回音频内容；转写返回文字 */
export async function submitAudio(protocol: AudioProtocol, spec: RequestSpec, key: string): Promise<MediaResult> {
  const response = await send(spec, key)
  if (protocol === 'transcription') return parseTranscription(await readJson(response))
  const type = (response.headers.get('content-type') ?? '').split(';')[0].trim()
  const buffer = await response.arrayBuffer()
  // 上游出错时有时也返回 200，错误以 JSON 写在正文里；有的代理不带正确的类型，看开头是不是 {
  const head = new TextDecoder().decode(new Uint8Array(buffer, 0, Math.min(buffer.byteLength, 16))).trimStart()
  if (type.includes('json') || (!type.startsWith('audio/') && head.startsWith('{'))) {
    const text = new TextDecoder().decode(buffer)
    let message = text.slice(0, 300)
    try {
      message = errorMessage(JSON.parse(text), message)
    } catch {
      message = ''
    }
    throw new GatewayError(message || 'unexpected response', response.status)
  }
  const format = String(spec.json?.response_format ?? 'mp3')
  const mime = type.startsWith('audio/') ? type : AUDIO_MIME[format] ?? 'audio/mpeg'
  return { outputs: [{ kind: 'audio', blob: new Blob([buffer], { type: mime }) }] }
}

const POLL_INTERVAL = 5000
/** 网络抖动或网关重启时多试几次，不让已经付费的任务丢失 */
const MAX_POLL_FAILURES = 6

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason)
    }, { once: true })
  })
}

export async function waitForTask(protocol: ImageProtocol | VideoProtocol, taskId: string, key: string, signal: AbortSignal, interval = POLL_INTERVAL): Promise<MediaResult> {
  let failures = 0
  for (;;) {
    await sleep(interval, signal)
    let body
    try {
      body = await (await send(buildPollRequest(protocol, taskId), key, signal)).json()
      failures = 0
    } catch (error) {
      const permanent = error instanceof GatewayError && [400, 401, 403, 404].includes(error.status)
      if (signal.aborted || permanent || ++failures >= MAX_POLL_FAILURES) throw error
      continue
    }
    const task = parseTask(protocol, body)
    if (task.status === 'failed') throw new GatewayError(task.error ?? '', 200)
    if (task.status === 'done') return task
  }
}

/** 把远程结果取回来存进浏览器；对方不允许跨域读取时保留网址 */
export async function materialize(output: StudioOutput, key: string): Promise<StudioOutput> {
  if (output.blob || !output.url) return output
  const inline = splitDataUrl(output.url)
  if (inline) return { kind: output.kind, blob: base64ToBlob(inline.data, inline.mime) }
  // 网关地址需要带密钥，外部地址绝不能带
  const local = output.url.startsWith('/') && !output.url.startsWith('//')
  const url = local ? buildGatewayUrl(output.url) : output.url
  try {
    const response = await fetch(url, local ? { headers: authHeaders('bearer', key) } : { credentials: 'omit' })
    if (!response.ok) throw new GatewayError(response.statusText, response.status)
    const blob = await response.blob()
    // 有的视频模型返回 GIF，要按图片显示
    return { kind: blob.type.startsWith('image/') ? 'image' : output.kind, blob, url: local ? undefined : output.url }
  } catch (error) {
    // 网关地址离开密钥就打不开，保留网址没有意义
    if (local) throw error
    return output
  }
}
