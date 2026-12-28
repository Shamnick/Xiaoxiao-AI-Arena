import { describe, expect, it } from 'vitest'
import { defaultProtocol, modelMode, protocolsFor, videoIntents } from '../capabilities'
import { buildImageRequest, buildPollRequest, buildTextRequest, buildVideoRequest } from '../requests'
import { buildSnippet } from '../snippets'
import type { ChatTurn, ImageOptions, StudioAsset, VideoOptions } from '../types'

const PNG = 'data:image/png;base64,AAAA'
const asset = (url: string, kind: StudioAsset['kind'] = 'image', name = 'a.png'): StudioAsset => ({ id: url, kind, name, url })
const text = { system: ' 简短 ', temperature: null, maxTokens: null }
const image: ImageOptions = { size: 'auto', aspect: 'auto', resolution: 'auto', quality: 'auto', background: 'auto', format: 'png', count: 1 }
const video: VideoOptions = { intent: 'text', aspect: '16:9', resolution: '720p', duration: 5, audio: true }
const turns: ChatTurn[] = [
  { role: 'user', text: '看图', images: [PNG] },
  { role: 'assistant', text: '', error: '失败的回复不带上' },
  { role: 'assistant', text: '好' },
  { role: 'user', text: '继续' }
]

describe('model classification', () => {
  it.each([
    ['gpt-5.2', 'text'], ['claude-opus-4-8', 'text'], ['gpt-image-1', 'image'], ['gemini-3-pro-image-preview', 'image'],
    ['grok-imagine-image', 'image'], ['grok-imagine-video', 'video'], ['doubao-seedance-2-0', 'video'], ['text-embedding-3-large', null]
  ])('%s → %s', (model, mode) => expect(modelMode(model)).toBe(mode))

  it('only offers protocols the group platform can serve', () => {
    expect(protocolsFor('text', { platform: 'anthropic' })).not.toContain('gemini')
    expect(protocolsFor('image', { platform: 'anthropic' })).toEqual([])
    expect(protocolsFor('video', { platform: 'grok' })).toEqual(['grok-video'])
    expect(protocolsFor('video', { platform: 'openai' })).toEqual(['seedance'])
    expect(protocolsFor('image', undefined)).toEqual([])
    expect(protocolsFor('text', { platform: 'openai' })).not.toContain('messages')
    expect(protocolsFor('text', { platform: 'openai', allow_messages_dispatch: true })).toContain('messages')
    expect(videoIntents('grok-video', { platform: 'grok' })).toContain('edit')
    expect(videoIntents('grok-video', { platform: 'composite' })).not.toContain('edit')
    expect(videoIntents('images', { platform: 'grok' })).toEqual([])
  })

  it('picks the native protocol for the model', () => {
    expect(defaultProtocol('text', { platform: 'composite' }, 'claude-opus-4-8')).toBe('messages')
    expect(defaultProtocol('text', { platform: 'composite' }, 'gemini-3-pro')).toBe('gemini')
    expect(defaultProtocol('image', { platform: 'composite' }, 'gemini-3-pro-image')).toBe('gemini-image')
    expect(defaultProtocol('video', { platform: 'composite' }, 'doubao-seedance-2-0')).toBe('seedance')
    expect(defaultProtocol('video', { platform: 'anthropic' }, 'x')).toBeNull()
  })
})

describe('text requests', () => {
  it('chat', () => {
    const { path, json } = buildTextRequest('chat', 'm', turns, { ...text, maxTokens: 10 })
    expect(path).toBe('/v1/chat/completions')
    expect(json).toEqual({
      model: 'm', stream: true, stream_options: { include_usage: true }, max_tokens: 10,
      messages: [
        { role: 'system', content: '简短' },
        { role: 'user', content: [{ type: 'image_url', image_url: { url: PNG } }, { type: 'text', text: '看图' }] },
        { role: 'assistant', content: '好' },
        { role: 'user', content: '继续' }
      ]
    })
  })

  it('responses', () => {
    const { json } = buildTextRequest('responses', 'm', turns, text)
    expect(json!.instructions).toBe('简短')
    expect(json!.input).toEqual([
      { role: 'user', content: [{ type: 'input_image', image_url: PNG }, { type: 'input_text', text: '看图' }] },
      { role: 'assistant', content: [{ type: 'output_text', text: '好' }] },
      { role: 'user', content: [{ type: 'input_text', text: '继续' }] }
    ])
  })

  it('messages always sends max_tokens and splits inline images', () => {
    const { json, auth } = buildTextRequest('messages', 'm', turns, text)
    expect(auth).toBe('anthropic')
    expect(json!.max_tokens).toBeGreaterThan(0)
    expect((json!.messages as any[])[0].content[0]).toEqual({ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AAAA' } })
  })

  it('gemini', () => {
    const { path, json } = buildTextRequest('gemini', 'gemini-3', turns, text)
    expect(path).toBe('/v1beta/models/gemini-3:streamGenerateContent?alt=sse')
    expect(json).toEqual({
      systemInstruction: { parts: [{ text: '简短' }] },
      contents: [
        { role: 'user', parts: [{ inlineData: { mimeType: 'image/png', data: 'AAAA' } }, { text: '看图' }] },
        { role: 'model', parts: [{ text: '好' }] },
        { role: 'user', parts: [{ text: '继续' }] }
      ]
    })
  })
})

describe('image requests', () => {
  const base = { model: 'gpt-image-1', prompt: '猫', references: [], options: image }

  it('omits options left on auto', () => {
    expect(buildImageRequest('images', base)).toMatchObject({ path: '/v1/images/generations', json: { model: 'gpt-image-1', prompt: '猫' } })
    expect(Object.keys(buildImageRequest('images', base).json!)).toEqual(['model', 'prompt'])
  })

  it('uploads local references as multipart and switches to JSON for remote ones', () => {
    const local = buildImageRequest('images', { ...base, references: [asset(PNG), asset(PNG)], mask: asset(PNG) })
    expect(local.path).toBe('/v1/images/edits')
    expect(local.form!.map(([name]) => name)).toEqual(['model', 'prompt', 'image[]', 'image[]', 'mask'])
    const remote = buildImageRequest('images-async', { ...base, references: [asset(PNG)], mask: asset('https://x/m.png') })
    expect(remote.path).toBe('/v1/images/edits/async')
    expect(remote.json).toMatchObject({ images: [{ image_url: PNG }], mask: { image_url: 'https://x/m.png' } })
  })

  it('uses Grok field names', () => {
    const options = { ...image, aspect: '16:9', resolution: '2k', count: 2 }
    expect(buildImageRequest('images', { ...base, model: 'grok-imagine-image', options }).json).toEqual({
      model: 'grok-imagine-image', prompt: '猫', aspect_ratio: '16:9', resolution: '2k', n: 2, response_format: 'b64_json'
    })
    expect(buildImageRequest('images', { ...base, model: 'grok-imagine-image', references: [asset(PNG)] }).json).toMatchObject({ image: { type: 'image_url', url: PNG } })
  })

  it('Responses tool and Gemini', () => {
    expect(buildImageRequest('responses-image', { ...base, references: [asset(PNG)] }).json).toMatchObject({
      tools: [{ type: 'image_generation' }], input: [{ content: [{ type: 'input_image' }, { type: 'input_text', text: '猫' }] }]
    })
    expect(buildImageRequest('gemini-image', { ...base, model: 'g', options: { ...image, aspect: '1:1', resolution: '2K' } }).json).toMatchObject({
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: '2K' } }
    })
  })
})

describe('video requests', () => {
  const build = (protocol: 'grok-video' | 'seedance', intent: VideoOptions['intent'], assets: StudioAsset[] = []) =>
    buildVideoRequest(protocol, { model: 'v', prompt: '海', assets, options: { ...video, intent } })
  const clip = asset('https://x/v.mp4', 'video')

  it('Grok routes each intent to its own endpoint', () => {
    expect(build('grok-video', 'text')).toMatchObject({ path: '/v1/videos/generations', json: { duration: 5, aspect_ratio: '16:9', resolution: '720p' } })
    expect(build('grok-video', 'frames', [asset(PNG)]).json).toMatchObject({ image: { url: PNG } })
    expect(build('grok-video', 'reference', [asset(PNG)]).json).toMatchObject({ reference_images: [{ url: PNG }] })
    expect(build('grok-video', 'edit', [clip])).toMatchObject({ path: '/v1/videos/edits', json: { video: { url: clip.url } } })
    expect(build('grok-video', 'extend', [clip])).toMatchObject({ path: '/v1/videos/extensions', json: { duration: 5 } })
  })

  it('Seedance marks the role of every asset', () => {
    expect((build('seedance', 'frames', [asset(PNG), asset(PNG)]).json!.content as any[]).map((item) => item.role)).toEqual([undefined, 'first_frame', 'last_frame'])
    const mixed = build('seedance', 'reference', [asset(PNG), clip, asset('https://x/a.mp3', 'audio')]).json!.content as any[]
    expect(mixed.slice(1)).toEqual([
      { type: 'image_url', image_url: { url: PNG }, role: 'reference_image' },
      { type: 'video_url', video_url: { url: clip.url }, role: 'reference_video' },
      { type: 'audio_url', audio_url: { url: 'https://x/a.mp3' }, role: 'reference_audio' }
    ])
  })

  it('polls the endpoint that matches the protocol', () => {
    expect(buildPollRequest('grok-video', 'a/b').path).toBe('/v1/videos/a%2Fb')
    expect(buildPollRequest('seedance', '1').path).toBe('/api/v3/contents/generations/tasks/1')
    expect(buildPollRequest('images-async', '1').path).toBe('/v1/images/tasks/1')
  })
})

describe('code samples', () => {
  const spec = buildTextRequest('chat', 'm', [{ role: 'user', text: "it's true", images: [PNG] }], text)
  it('keeps the text, hides image data and never contains a key', () => {
    for (const language of ['curl', 'python', 'javascript'] as const) {
      const code = buildSnippet(language, spec, 'https://site')
      expect(code).toContain('https://site/v1/chat/completions')
      expect(code).toContain('<BASE64>')
      expect(code).not.toContain('AAAA')
    }
    expect(buildSnippet('curl', spec, '')).toContain(`it'\\''s true`)
    const python = buildSnippet('python', spec, '')
    expect(python).toContain('"stream": True')
    expect(python).toContain(`it's true`)
  })
})
