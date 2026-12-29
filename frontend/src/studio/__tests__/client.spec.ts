import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GatewayError, listModels, materialize, streamText, submitAudio, submitMedia, waitForTask } from '../client'
import { parseImageResponse, parseTask, parseTextEvent, parseTranscription, type TextDelta } from '../parsers'
import { mediaJobs, removeJob, removeJobs, restoreJobs, startJob } from '../mediaJobs'
import { loadJobs, saveJob } from '../store'
import { INTERRUPTED, type RequestSpec, type StudioJob, type TextProtocol } from '../types'

vi.mock('../store', () => ({ loadJobs: vi.fn(async () => []), saveJob: vi.fn(async () => {}), deleteJob: vi.fn(async () => {}), deleteJobs: vi.fn(async () => {}) }))

const fetchMock = vi.fn()
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const spec: RequestSpec = { method: 'POST', path: '/v1/x', auth: 'bearer', json: {} }
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

/** 每 7 个字节切一片，覆盖中文和换行被截断的情况 */
function sse(events: unknown[], ending = '\n\n') {
  const bytes = new TextEncoder().encode(`: ping${ending}` + events.map((event) => `data: ${JSON.stringify(event)}${ending}`).join('') + `data: [DONE]${ending}`)
  return new Response(new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 7) controller.enqueue(bytes.slice(i, i + 7))
      controller.close()
    }
  }))
}

describe('streaming', () => {
  const cases: Array<[TextProtocol, unknown[], { input: number; output: number }]> = [
    ['chat', [{ choices: [{ delta: { reasoning_content: '想' } }] }, { choices: [{ delta: { content: '你' } }] }, { choices: [{ delta: { content: '好' } }] }, { choices: [], usage: { prompt_tokens: 3, completion_tokens: 2 } }], { input: 3, output: 2 }],
    ['responses', [{ type: 'response.reasoning_summary_text.delta', delta: '想' }, { type: 'response.output_text.delta', delta: '你好' }, { type: 'response.completed', response: { usage: { input_tokens: 3, output_tokens: 2 } } }], { input: 3, output: 2 }],
    ['messages', [{ type: 'message_start', message: { usage: { input_tokens: 1, cache_read_input_tokens: 2 } } }, { type: 'content_block_delta', delta: { thinking: '想' } }, { type: 'content_block_delta', delta: { text: '你好' } }, { type: 'message_delta', usage: { output_tokens: 2 } }], { input: 3, output: 2 }],
    ['gemini', [{ candidates: [{ content: { parts: [{ text: '想', thought: true }, { text: '你好' }] } }], usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 1, thoughtsTokenCount: 1 } }], { input: 3, output: 2 }]
  ]
  it.each(cases)('reads %s across chunk boundaries', async (protocol, events, usage) => {
    for (const ending of ['\n\n', '\r\n\r\n']) {
      fetchMock.mockResolvedValueOnce(sse(events, ending))
      const total = { text: '', thinking: '', usage: {} }
      await streamText(protocol, spec, 'k', (delta: TextDelta) => {
        total.text += delta.text ?? ''
        total.thinking += delta.thinking ?? ''
        Object.assign(total.usage, JSON.parse(JSON.stringify(delta.usage ?? {})))
      }, new AbortController().signal)
      expect(total).toEqual({ text: '你好', thinking: '想', usage })
    }
  })

  it('surfaces an error sent in the middle of a stream', async () => {
    fetchMock.mockResolvedValueOnce(sse([{ choices: [{ delta: { content: '半' } }] }, { error: { message: '上游断开' } }]))
    await expect(streamText('chat', spec, 'k', () => {}, new AbortController().signal)).rejects.toThrow('上游断开')
    expect(parseTextEvent('messages', { type: 'message_delta', usage: { input_tokens: 7, output_tokens: 1 } }).usage).toEqual({ input: 7, output: 1 })
    expect(parseTextEvent('responses', { type: 'response.failed', response: { error: { message: 'x' } } }).error).toBe('x')
  })
})

describe('gateway responses', () => {
  it('keeps the status and message of a failure, but not an HTML page', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { message: '余额不足' } }, 403))
    await expect(listModels('k')).rejects.toMatchObject({ message: '余额不足', status: 403 })
    fetchMock.mockResolvedValueOnce(new Response('<html>bad</html>', { status: 502, statusText: 'Bad Gateway' }))
    await expect(listModels('k')).rejects.toMatchObject({ message: 'Bad Gateway', status: 502 })
  })

  it('treats an error inside a 200 body as a failure', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { message: '出图失败' } }))
    await expect(submitMedia('images', spec, 'k')).rejects.toThrow('出图失败')
  })

  it('parses each image format', () => {
    expect(parseImageResponse('images', { data: [{ b64_json: '/9j/AAAA' }, { url: 'https://x/1.png' }] }).outputs.map((item) => item.blob?.type ?? item.url)).toEqual(['image/jpeg', 'https://x/1.png'])
    expect(parseImageResponse('responses-image', { output: [{ type: 'image_generation_call', result: 'UklGRAAA' }] }).outputs[0].blob?.type).toBe('image/webp')
    expect(parseImageResponse('gemini-image', { candidates: [{ content: { parts: [{ text: '好的' }, { inlineData: { mimeType: 'image/png', data: 'AAAA' } }] } }] })).toMatchObject({ note: '好的', outputs: [{ kind: 'image' }] })
  })

  it('parses task states', () => {
    expect(parseTask('grok-video', { status: 'pending' }).status).toBe('running')
    expect(parseTask('grok-video', { status: 'done', video: { url: '/v1/videos/1/content' } }).outputs[0].url).toBe('/v1/videos/1/content')
    expect(parseTask('seedance', { status: 'succeeded', content: { video_url: 'https://x/v' } }).status).toBe('done')
    expect(parseTask('seedance', { status: 'failed', error: { message: '审核未过' } })).toMatchObject({ status: 'failed', error: '审核未过' })
    expect(parseTask('images-async', { status: 'completed', result: { data: [{ url: 'https://x/1' }] } }).outputs).toHaveLength(1)
  })
})

describe('tasks', () => {
  const signal = () => new AbortController().signal

  it('keeps polling through temporary failures and stops on permanent ones', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('offline'))
      .mockResolvedValueOnce(json({}, 502))
      .mockResolvedValueOnce(json({ status: 'pending' }))
      .mockResolvedValueOnce(json({ status: 'done', video: { url: 'https://x/v' } }))
    await expect(waitForTask('grok-video', '1', 'k', signal(), 0)).resolves.toMatchObject({ outputs: [{ url: 'https://x/v' }] })
    expect(fetchMock).toHaveBeenCalledTimes(4)
    fetchMock.mockResolvedValueOnce(json({ error: { message: '不存在' } }, 404))
    await expect(waitForTask('grok-video', '1', 'k', signal(), 0)).rejects.toBeInstanceOf(GatewayError)
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })

  it('sends the key to the gateway only, never to another host', async () => {
    fetchMock.mockImplementation(async () => new Response('x'))
    await materialize({ kind: 'video', url: '/v1/videos/1/content' }, 'secret')
    await materialize({ kind: 'video', url: 'https://cdn.example/v.mp4' }, 'secret')
    await materialize({ kind: 'video', url: '//cdn.example/v.mp4' }, 'secret')
    expect(JSON.stringify(fetchMock.mock.calls[0])).toContain('secret')
    expect(JSON.stringify(fetchMock.mock.calls.slice(1))).not.toContain('secret')
  })

  it('keeps the address when the file cannot be read across origins', async () => {
    fetchMock.mockRejectedValue(new TypeError('CORS'))
    const output = { kind: 'video' as const, url: 'https://cdn.example/v.mp4' }
    await expect(materialize(output, 'k')).resolves.toEqual(output)
    await expect(materialize({ kind: 'video', url: '/v1/videos/1/content' }, 'k')).rejects.toThrow('CORS')
  })
})

describe('media jobs', () => {
  const input = { userId: 1, mode: 'image' as const, protocol: 'images' as const, model: 'm', prompt: 'p', keyId: 1 }
  const saved = (patch: Partial<StudioJob>): StudioJob => ({ ...input, id: 'old', createdAt: 1, status: 'running', outputs: [], ...patch })

  it('stores results, and marks an unfinished synchronous job as interrupted without writing it back', async () => {
    vi.mocked(loadJobs).mockResolvedValueOnce([saved({})])
    await restoreJobs(1, () => 'k')
    expect(mediaJobs.value[0]).toMatchObject({ status: 'failed', errorStatus: INTERRUPTED })
    expect(saveJob).not.toHaveBeenCalled()

    fetchMock.mockResolvedValueOnce(json({ data: [{ b64_json: 'AAAA' }] }))
    await startJob(input, spec, 'k')
    expect(mediaJobs.value[0]).toMatchObject({ status: 'done', outputs: [{ kind: 'image' }] })
    expect(vi.mocked(saveJob).mock.lastCall![0].status).toBe('done')
  })

  it('does not bring back a job deleted while running', async () => {
    let respond!: (response: Response) => void
    fetchMock.mockReturnValueOnce(new Promise((resolve) => { respond = resolve }))
    const running = startJob({ ...input, prompt: 'gone' }, spec, 'k')
    removeJob(mediaJobs.value[0])
    vi.mocked(saveJob).mockClear()
    respond(json({ data: [{ b64_json: 'AAAA' }] }))
    await running
    expect(mediaJobs.value.some((job) => job.prompt === 'gone')).toBe(false)
    expect(saveJob).not.toHaveBeenCalled()
  })

  it('clears the previous user on account switch', async () => {
    await restoreJobs(2, () => 'k')
    expect(mediaJobs.value).toEqual([])
  })
})

describe('audio responses', () => {
  it('returns audio bytes with the declared type', async () => {
    fetchMock.mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'audio/mpeg' } }))
    const speech = await submitAudio('speech', { method: 'POST', path: '/v1/audio/speech', auth: 'bearer', json: { response_format: 'wav' } }, 'k')
    expect(speech.outputs).toHaveLength(1)
    expect(speech.outputs[0].kind).toBe('audio')
    expect(speech.outputs[0].blob?.type).toBe('audio/mpeg')
    fetchMock.mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'application/octet-stream' } }))
    const music = await submitAudio('music', { method: 'POST', path: '/v1/music', auth: 'bearer', json: {} }, 'k')
    expect(music.outputs[0].blob?.type).toBe('audio/mpeg')
  })

  it('turns a JSON error sent with 200 into a gateway error', async () => {
    fetchMock.mockResolvedValueOnce(json({ error: { message: 'model unavailable' } }))
    await expect(submitAudio('speech', spec, 'k')).rejects.toMatchObject({ message: 'model unavailable' })
  })

  it('parses a transcript into a text output', async () => {
    fetchMock.mockResolvedValueOnce(json({ text: ' 你好 ', language_code: 'zh', audio_duration_secs: 2.46 }))
    const result = await submitAudio('transcription', spec, 'k')
    expect(result.outputs).toEqual([{ kind: 'text', text: '你好' }])
    expect(result.note).toBe('zh · 2.5s')
    expect(parseTranscription({ text: '' }).outputs).toEqual([])
  })

  it('finishes audio jobs and removes several at once', async () => {
    fetchMock.mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { 'content-type': 'audio/mpeg' } }))
    await startJob({ userId: 1, mode: 'audio', protocol: 'speech', model: 'eleven_v3', prompt: '你好', keyId: 1, params: ['音色 Rachel'] }, spec, 'k')
    expect(mediaJobs.value[0]).toMatchObject({ status: 'done', params: ['音色 Rachel'], outputs: [{ kind: 'audio' }] })
    removeJobs(mediaJobs.value.filter((job) => job.mode === 'audio'))
    expect(mediaJobs.value).toEqual([])
  })
})
