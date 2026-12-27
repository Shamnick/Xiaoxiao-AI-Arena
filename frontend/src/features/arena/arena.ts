/**
 * 模型竞技场：同一条提示词并行发给多个模型，对比回答、速度与实际扣费。
 *
 * 请求直接走站点自己的网关（用户自己的 API Key），因此计费、限流、风控与
 * 普通 API 调用完全一致，这里不需要任何额外的后端接口。
 */

export const MIN_LANES = 2
export const MAX_LANES = 4

export interface ArenaChatRequest {
  url: string
  apiKey: string
  model: string
  system?: string
  prompt: string
  signal?: AbortSignal
  onDelta: (delta: { content?: string; reasoning?: string }) => void
  /** 收到响应头时触发；中途停止的请求也能据此查询实际扣费。 */
  onRequestId?: (requestId: string) => void
  now?: () => number
}

export interface ArenaChatResult {
  firstTokenMs: number | null
  durationMs: number
  outputTokens: number | null
}

export interface ArenaMetrics {
  firstTokenMs: number | null
  durationMs: number | null
  outputTokens: number | null
  cost: number | null
}

/** 上游或网关返回的错误；message 可直接展示。 */
export class ArenaRequestError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message)
    this.name = 'ArenaRequestError'
  }
}

/** 流在正常结束标记之前断开。 */
export class ArenaStreamInterruptedError extends Error {
  constructor() {
    super('stream ended before completion')
    this.name = 'ArenaStreamInterruptedError'
  }
}

function errorMessage(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') return null
  const { error, message } = payload as { error?: unknown; message?: unknown }
  if (typeof error === 'string' && error) return error
  if (error && typeof error === 'object') {
    const nested = (error as { message?: unknown }).message
    if (typeof nested === 'string' && nested) return nested
  }
  return typeof message === 'string' && message ? message : null
}

async function readFailure(response: Response): Promise<ArenaRequestError> {
  const body = await response.text().catch(() => '')
  let message: string | null = null
  try {
    message = errorMessage(JSON.parse(body))
  } catch {
    // 非 JSON 错误页（例如反向代理的 502），只展示状态码
  }
  return new ArenaRequestError(message ?? `HTTP ${response.status}`, response.status)
}

export async function streamArenaChat(request: ArenaChatRequest): Promise<ArenaChatResult> {
  const now = request.now ?? (() => performance.now())
  const startedAt = now()
  const messages = [
    ...(request.system?.trim() ? [{ role: 'system', content: request.system.trim() }] : []),
    { role: 'user', content: request.prompt }
  ]

  const response = await fetch(request.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${request.apiKey}`
    },
    body: JSON.stringify({
      model: request.model,
      messages,
      stream: true,
      stream_options: { include_usage: true }
    }),
    signal: request.signal
  })

  const requestId = response.headers.get('X-Client-Request-ID')
  if (requestId) request.onRequestId?.(requestId)
  if (!response.ok) throw await readFailure(response)
  if (!response.body) throw new ArenaStreamInterruptedError()

  let firstTokenMs: number | null = null
  let outputTokens: number | null = null
  let completed = false

  const handleLine = (line: string) => {
    if (!line.startsWith('data:')) return
    const data = line.slice(5).trim()
    if (!data) return
    if (data === '[DONE]') {
      completed = true
      return
    }

    let chunk: {
      error?: unknown
      choices?: Array<{
        delta?: { content?: string | null; reasoning_content?: string | null }
        finish_reason?: string | null
      }>
      usage?: { completion_tokens?: number } | null
    }
    try {
      chunk = JSON.parse(data)
    } catch {
      return
    }
    if (chunk.error) throw new ArenaRequestError(errorMessage(chunk) ?? 'upstream error')

    if (typeof chunk.usage?.completion_tokens === 'number') {
      outputTokens = chunk.usage.completion_tokens
    }
    const choice = chunk.choices?.[0]
    if (choice?.finish_reason) completed = true
    const content = choice?.delta?.content || undefined
    const reasoning = choice?.delta?.reasoning_content || undefined
    if (content || reasoning) {
      firstTokenMs ??= now() - startedAt
      request.onDelta({ content, reasoning })
    }
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  try {
    for (;;) {
      const { done, value } = await reader.read()
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true })
      const lines = buffer.split(/\r?\n/)
      buffer = done ? '' : (lines.pop() ?? '')
      lines.forEach(handleLine)
      if (done) break
    }
  } finally {
    // 出错时主动断开，避免上游继续生成并计费
    void reader.cancel().catch(() => undefined)
  }

  if (!completed) throw new ArenaStreamInterruptedError()
  return { firstTokenMs, durationMs: now() - startedAt, outputTokens }
}

const NON_CHAT_MODEL =
  /embed|image|imagen|video|veo-|sora|dall-e|tts|whisper|transcribe|speech|audio|realtime|moderation|rerank|seedance|seedream/i

/** 竞技场只对比文本回答，剔除名称上明确不是对话用途的模型。 */
export function filterChatModels(models: string[]): string[] {
  return [...new Set(models)].filter((model) => model && !NON_CHAT_MODEL.test(model))
}

/** 首字之后的平均生成速度；生成窗口过短时数字没有意义，返回 null。 */
export function tokensPerSecond(metrics: ArenaMetrics): number | null {
  const { firstTokenMs, durationMs, outputTokens } = metrics
  if (firstTokenMs === null || durationMs === null || !outputTokens) return null
  const generationMs = durationMs - firstTokenMs
  return generationMs >= 200 ? outputTokens / (generationMs / 1000) : null
}

/** 返回唯一最小值的下标；不足两个有效值或并列时返回 -1，不硬选赢家。 */
export function uniqueLowestIndex(values: Array<number | null>): number {
  const present = values.filter((value): value is number => value !== null)
  if (present.length < 2) return -1
  const lowest = Math.min(...present)
  return present.filter((value) => value === lowest).length === 1 ? values.indexOf(lowest) : -1
}

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export type Standings = Record<string, { wins: number; rounds: number }>

/** winner 为 null 表示不分上下：只计场次，不计胜场。 */
export function recordVote(standings: Standings, models: string[], winner: string | null): Standings {
  const next: Standings = { ...standings }
  for (const model of new Set(models)) {
    const current = next[model] ?? { wins: 0, rounds: 0 }
    next[model] = {
      wins: current.wins + (model === winner ? 1 : 0),
      rounds: current.rounds + 1
    }
  }
  return next
}

export function sortStandings(standings: Standings) {
  return Object.entries(standings)
    .map(([model, { wins, rounds }]) => ({ model, wins, rounds, rate: rounds ? wins / rounds : 0 }))
    .sort((a, b) => b.rate - a.rate || b.rounds - a.rounds || a.model.localeCompare(b.model))
}
