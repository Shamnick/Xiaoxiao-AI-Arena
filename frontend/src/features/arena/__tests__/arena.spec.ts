import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ArenaRequestError,
  ArenaStreamInterruptedError,
  filterChatModels,
  recordVote,
  shuffle,
  sortStandings,
  streamArenaChat,
  tokensPerSecond,
  uniqueLowestIndex
} from '../arena'

const encoder = new TextEncoder()

function sse(chunks: Array<string | Uint8Array>, init: ResponseInit = {}) {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk)
      }
      controller.close()
    }
  })
  return new Response(body, { headers: { 'X-Client-Request-ID': 'req-1' }, ...init })
}

function run(response: Response, overrides: Partial<Parameters<typeof streamArenaChat>[0]> = {}) {
  const fetchMock = vi.fn().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  let content = ''
  let reasoning = ''
  const promise = streamArenaChat({
    url: '/v1/chat/completions',
    apiKey: 'sk-test',
    model: 'm1',
    prompt: 'hi',
    onDelta: (delta) => {
      content += delta.content ?? ''
      reasoning += delta.reasoning ?? ''
    },
    ...overrides
  })
  return { promise, fetchMock, text: () => ({ content, reasoning }) }
}

afterEach(() => vi.unstubAllGlobals())

describe('streamArenaChat', () => {
  it('reassembles events and multi-byte characters split across network chunks', async () => {
    const event = encoder.encode('data: {"choices":[{"delta":{"content":"你好"}}]}\r\n\r\n')
    const cut = event.indexOf(0xe5) + 1
    const onRequestId = vi.fn()
    const { promise, text } = run(
      sse([
        'data: {"choices":[{"delta":{"reasoning_content":"想"}}]}\n\nda',
        'ta: {"choices":[{"delta":{"content":"A"}}]}\n\n',
        event.slice(0, cut),
        event.slice(cut),
        'data: {"choices":[],"usage":{"completion_tokens":7}}\n\ndata: [DONE]'
      ]),
      { onRequestId }
    )
    await expect(promise).resolves.toMatchObject({ outputTokens: 7 })
    expect(text()).toEqual({ content: 'A你好', reasoning: '想' })
    expect(onRequestId).toHaveBeenCalledWith('req-1')
  })

  it('sends the user key and only includes a system message when given', async () => {
    const { promise, fetchMock } = run(sse(['data: [DONE]\n\n']), { system: '  ' })
    await promise
    const init = fetchMock.mock.calls[0][1]
    expect(init.headers.Authorization).toBe('Bearer sk-test')
    expect(JSON.parse(init.body).messages).toEqual([{ role: 'user', content: 'hi' }])
  })

  it('surfaces gateway errors and still reports the request id', async () => {
    const onRequestId = vi.fn()
    const { promise } = run(sse(['{"error":{"message":"余额不足"}}'], { status: 403, headers: { 'X-Client-Request-ID': 'r' } }), { onRequestId })
    await expect(promise).rejects.toMatchObject({ message: '余额不足', status: 403 })
    expect(onRequestId).toHaveBeenCalledWith('r')
  })

  it('falls back to the status code for non-JSON errors', async () => {
    await expect(run(sse(['<html>'], { status: 502 })).promise).rejects.toMatchObject({ message: 'HTTP 502' })
  })

  it('treats mid-stream errors and truncated streams as failures', async () => {
    await expect(run(sse(['data: {"error":{"message":"overloaded"}}\n\n'])).promise).rejects.toBeInstanceOf(ArenaRequestError)
    await expect(
      run(sse(['data: {"choices":[{"delta":{"content":"half"}}]}\n\n'])).promise
    ).rejects.toBeInstanceOf(ArenaStreamInterruptedError)
  })
})

describe('arena scoring', () => {
  it('drops models that are not for chat', () => {
    expect(filterChatModels(['gpt-5', 'text-embedding-3', 'gpt-image-1', 'gpt-5', 'claude-x'])).toEqual(['gpt-5', 'claude-x'])
  })

  it('does not name a winner without a unique lowest value', () => {
    expect(uniqueLowestIndex([null, 5, 3])).toBe(2)
    expect(uniqueLowestIndex([3, 3, 5])).toBe(-1)
    expect(uniqueLowestIndex([null, 3])).toBe(-1)
    expect(uniqueLowestIndex([0, 2])).toBe(0)
  })

  it('measures speed after the first token only', () => {
    const base = { cost: null, outputTokens: 100 }
    expect(tokensPerSecond({ ...base, firstTokenMs: 500, durationMs: 1500 })).toBe(100)
    expect(tokensPerSecond({ ...base, firstTokenMs: 500, durationMs: 550 })).toBeNull()
  })

  it('counts ties as rounds and one round per model', () => {
    let standings = recordVote({}, ['a', 'b'], 'b')
    standings = recordVote(standings, ['a', 'b', 'b'], null)
    expect(standings).toEqual({ a: { wins: 0, rounds: 2 }, b: { wins: 1, rounds: 2 } })
    expect(sortStandings(standings).map((row) => row.model)).toEqual(['b', 'a'])
  })

  it('shuffles without mutating the input', () => {
    const input = [1, 2, 3]
    expect(shuffle(input, () => 0)).toEqual([2, 3, 1])
    expect(input).toEqual([1, 2, 3])
  })
})
