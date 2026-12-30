import { describe, expect, it } from 'vitest'
import { defaultProtocol, modelMode, protocolsFor, videoIntents } from '../capabilities'
import { buildAudioRequest, buildImageRequest, buildPollRequest, buildTextRequest, buildVideoRequest } from '../requests'
import { buildSnippet } from '../snippets'
import { fitVideoAssets, fitVideoOptions, needsPublicUrl, videoProfile } from '../videoProfiles'
import type { AudioOptions, ChatTurn, ImageOptions, StudioAsset, VideoOptions } from '../types'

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
    ['grok-imagine-image', 'image'], ['grok-imagine-video', 'video'], ['doubao-seedance-2-0', 'video'], ['text-embedding-3-large', null],
    ['happywan-prime', 'video'], ['wan3.0-video', 'video'], ['MiniMax-H3', 'video'], ['MiniMax-M4', 'text'], ['omni_1_2_flash-fl', 'video'], ['pixverse-v6-720p-audio', 'video'],
    ['doubao-seedream-5-5-261028', 'image'], ['qwen-image-3.0', 'image'], ['gemini-nano-banana-3', 'image'],
    ['eleven_v3', 'audio'], ['scribe_v3', 'audio'], ['music_v2', 'audio'], ['lyria-3-pro-preview', 'audio'], ['seed-audio-1-5', 'audio'], ['seedance-asset', null], ['grok-voice-latest', null]
  ])('%s → %s', (model, mode) => expect(modelMode(model)).toBe(mode))

  it('only offers protocols the group platform can serve', () => {
    expect(protocolsFor('text', { platform: 'anthropic' })).not.toContain('gemini')
    expect(protocolsFor('text', { platform: 'composite' }, 'gemini-3-pro')).toContain('gemini')
    expect(protocolsFor('text', { platform: 'composite' }, 'claude-opus-4-8')).not.toContain('gemini')
    expect(protocolsFor('image', { platform: 'anthropic' })).toEqual([])
    expect(protocolsFor('image', { platform: 'openai' }, 'gpt-image-2')).toContain('images-async')
    expect(protocolsFor('video', { platform: 'grok' })).toEqual(['grok-video'])
    expect(protocolsFor('video', { platform: 'openai' })).toEqual(['openai-video', 'seedance'])
    expect(protocolsFor('video', { platform: 'composite' }, 'kling-2.5')).toEqual(['openai-video'])
    expect(protocolsFor('video', { platform: 'composite' }, 'doubao-seedance-2.5')).toEqual(['openai-video', 'seedance'])
    expect(protocolsFor('image', { platform: 'composite' }, 'qwen-image-3.0')).toEqual(['images'])
    expect(protocolsFor('image', { platform: 'composite' }, 'gemini-nano-banana-3')).toEqual(['gemini-image'])
    expect(protocolsFor('image', { platform: 'openai' }, 'gemini-nano-banana-3')).toEqual(['images', 'images-async'])
    expect(protocolsFor('image', undefined)).toEqual([])
    expect(protocolsFor('text', { platform: 'openai' })).not.toContain('messages')
    expect(protocolsFor('text', { platform: 'openai', allow_messages_dispatch: true })).toContain('messages')
    expect(videoIntents('grok-video', { platform: 'grok' })).toContain('edit')
    expect(videoIntents('grok-video', { platform: 'composite' })).not.toContain('edit')
    expect(videoIntents('images', { platform: 'grok' })).toEqual([])
    expect(protocolsFor('audio', { platform: 'composite' }, 'eleven_multilingual_v2')).toEqual(['speech'])
    expect(protocolsFor('audio', { platform: 'openai' }, 'scribe_v2')).toEqual(['transcription'])
    expect(protocolsFor('audio', { platform: 'composite' }, 'music_v2_5')).toEqual(['music'])
    expect(protocolsFor('audio', { platform: 'grok' }, 'music_v2')).toEqual([])
  })

  it('picks the native protocol for the model', () => {
    expect(defaultProtocol('text', { platform: 'composite' }, 'claude-opus-4-8')).toBe('messages')
    expect(defaultProtocol('text', { platform: 'composite' }, 'gemini-3-pro')).toBe('gemini')
    expect(defaultProtocol('image', { platform: 'composite' }, 'gemini-3-pro-image')).toBe('gemini-image')
    expect(defaultProtocol('video', { platform: 'composite' }, 'doubao-seedance-2-0')).toBe('openai-video')
    expect(defaultProtocol('video', { platform: 'openai' }, 'ep-2026')).toBe('seedance')
    expect(defaultProtocol('video', { platform: 'grok' }, 'grok-imagine-video')).toBe('grok-video')
    expect(defaultProtocol('video', { platform: 'anthropic' }, 'x')).toBeNull()
    expect(defaultProtocol('audio', { platform: 'composite' }, 'eleven_v3')).toBe('speech')
    expect(defaultProtocol('audio', { platform: 'composite' }, 'scribe_v3')).toBe('transcription')
    expect(defaultProtocol('audio', { platform: 'composite' }, 'lyria-3-pro-preview')).toBe('music')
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

  it('sends Seedream and Qwen references the way each one reads them', () => {
    const seedream = buildImageRequest('images', { ...base, model: 'doubao-seedream-5-5-261028', references: [asset(PNG)], options: { ...image, size: '2048x2048', quality: 'high', count: 3 } })
    expect(seedream).toMatchObject({ path: '/v1/images/generations', json: { size: '2048x2048', image: [PNG], response_format: 'b64_json' } })
    expect(Object.keys(seedream.json!)).toEqual(['model', 'prompt', 'size', 'image', 'response_format'])
    const qwen = (url: string) => buildImageRequest('images', { ...base, model: 'qwen-image-3.0', references: [asset(url)], options: { ...image, size: '1024x1024', quality: 'high' } })
    expect(qwen(PNG).form!.map(([name]) => name)).toEqual(['model', 'prompt', 'size', 'image'])
    expect(qwen('https://x/a.png').json).toMatchObject({ input: { messages: [{ content: [{ image: 'https://x/a.png' }, { text: '猫' }] }] }, parameters: { size: '1024*1024' } })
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

  describe('/v1/videos sends what each model family reads', () => {
    const web = asset('https://x/a.png')
    const body = (model: string, intent: VideoOptions['intent'], assets: StudioAsset[] = [], options: Partial<VideoOptions> = {}) => {
      const spec = buildVideoRequest('openai-video', { model, prompt: '海', assets, options: { ...video, intent, ...options } })
      expect(spec.path).toBe('/v1/videos')
      return JSON.parse(JSON.stringify(spec.json))
    }
    it.each([
      ['wan3.0-video', 'frames', { metadata: { duration: 5, ratio: 'adaptive', media: [{ type: 'first_frame', url: PNG }, { type: 'last_frame', url: web.url }] } }],
      ['happywan', 'reference', { metadata: { ratio: '16:9', reference_task_type: 'reference', media: [{ type: 'reference_image', url: PNG }, { type: 'reference_image', url: web.url }] } }],
      ['MiniMax-H3', 'frames', { size: '720p', images: [PNG, web.url] }],
      ['minimax-h3-20261009', 'reference', { resolution: '720p', content: [{ type: 'text' }, { role: 'reference_image' }, { role: 'reference_image' }] }],
      ['minimax-h3-20261009', 'frames', { ratio: 'adaptive', content: [{ type: 'text' }, { role: 'first_frame' }, { role: 'last_frame' }] }],
      ['doubao-seedance-2.5-pro-20261009', 'frames', { content: [{ type: 'text' }, { role: 'first_frame' }, { role: 'last_frame' }] }],
      ['doubao-seedance-2-0-mini', 'frames', { prompt: '海', content: [{ type: 'text' }, { role: 'first_frame' }, { role: 'last_frame' }], metadata: { generate_audio: true } }],
      ['kling-3.0-omni', 'frames', { metadata: { output_config: { audio_generation: 'Enabled' }, file_infos: [{ Usage: 'FirstFrame', Url: PNG }, { Usage: 'LastFrame' }] } }],
      ['kling-2.5-720p', 'frames', { image: PNG, metadata: { output_config: { duration: 5 } } }],
      ['grok-imagine-video-1.5', 'frames', { image: PNG, last_frame: web.url, aspect_ratio: '16:9' }],
      ['omni_1_2_flash-fl', 'frames', { seconds: '5', input_reference: PNG }],
      ['muse-video', 'frames', { input_reference: [PNG, web.url] }],
      ['pixverse-v6-720p-audio', 'frames', { image: PNG, seconds: '5' }],
      ['sora-2', 'frames', { size: '1280x720', input_reference: PNG }]
    ] as const)('%s %s', (model, intent, expected) => expect(body(model, intent, [asset(PNG), web])).toMatchObject(expected))

    it('lets the first frame decide the ratio on dated Seedance models', () => {
      expect(body('doubao-seedance-2.5-pro-20261009', 'frames', [web])).not.toHaveProperty('ratio')
      expect(body('doubao-seedance-2.5-pro-20261009', 'text', [])).toHaveProperty('ratio', '16:9')
    })

    it('leaves media out of text-only requests', () => {
      for (const model of ['wan3.0-video', 'MiniMax-H3', 'kling-3.0-omni', 'kling-2.5', 'grok-imagine-video-1.5', 'omni_1_2_flash', 'muse-video', 'pixverse-v6-720p-audio', 'sora-2']) {
        expect(JSON.stringify(body(model, 'text'))).not.toMatch(/media|images|file_infos|"image"|input_reference/)
      }
    })

    it('edits and extends from the source video', () => {
      expect(body('happywan', 'edit', [clip]).metadata).toMatchObject({ duration: -1, ratio: 'adaptive', reference_task_type: 'edit', media: [{ type: 'reference_video' }] })
      expect(body('doubao-seedance-2.5', 'extend', [clip]).metadata).toMatchObject({ duration: 5, ratio: 'adaptive', omni_reference_task_type: 'extend' })
      expect(videoIntents('openai-video', { platform: 'composite' }, 'happywan')).toContain('edit')
      expect(videoIntents('openai-video', { platform: 'composite' }, 'wan3.0-video')).not.toContain('edit')
      expect(videoIntents('openai-video', { platform: 'composite' }, 'omni_1_2_flash-fl')).toEqual(['frames'])
    })

    it('keeps options and assets within what the model supports', () => {
      const h3 = videoProfile('openai-video', 'MiniMax-H3')!
      expect(fitVideoOptions({ ...video, intent: 'edit', aspect: 'adaptive', duration: 45 }, h3, ['text', 'frames'])).toMatchObject({ intent: 'text', aspect: '16:9', resolution: '768P', duration: 15 })
      expect(fitVideoOptions(video, videoProfile('openai-video', 'wan3.0-video')!, ['text'])).toMatchObject({ resolution: '720P', duration: 5 })
      const mute = videoProfile('openai-video', 'kling-3.0-omni-2k-noref-mute')!
      expect([mute.resolutions, mute.audio]).toEqual([['2k'], false])
      expect(fitVideoAssets([asset(PNG), clip, web, asset(PNG)], h3.intents.frames)).toEqual([asset(PNG), web])
      expect(needsPublicUrl([asset(PNG)], mute.intents.frames)).toBe(true)
      expect(needsPublicUrl([web], mute.intents.frames)).toBe(false)
      expect(needsPublicUrl([asset(PNG)], h3.intents.frames)).toBe(false)
      expect(videoProfile('openai-video', 'doubao-seedance-2-0-mini')!.durations[0]).toBe(4)
      expect(videoProfile('openai-video', 'doubao-seedance-2-0-mini', true)!.durations[0]).toBe(5)
      for (const model of ['minimax-h3-20261009', 'doubao-seedance-2.5-pro-20261009']) {
        expect(needsPublicUrl([asset(PNG)], videoProfile('openai-video', model)!.intents.frames), model).toBe(true)
      }
    })
  })

  it('polls the endpoint that matches the protocol', () => {
    expect(buildPollRequest('openai-video', 'task_1').path).toBe('/v1/videos/task_1')
    expect(buildPollRequest('grok-video', 'a/b').path).toBe('/v1/videos/a%2Fb')
    expect(buildPollRequest('seedance', '1').path).toBe('/api/v3/contents/generations/tasks/1')
    expect(buildPollRequest('images-async', '1').path).toBe('/v1/images/tasks/1')
  })
})

describe('audio requests', () => {
  const audio: AudioOptions = { voice: '21m00Tcm4TlvDq8ikWAM', format: 'mp3', speed: 1, language: 'auto', lyrics: '', instrumental: false }

  it('speech sends only the options that differ from defaults', () => {
    const spec = buildAudioRequest('speech', { model: 'eleven_v3', prompt: '你好', options: audio })
    expect(spec).toEqual({
      method: 'POST', path: '/v1/audio/speech', auth: 'bearer',
      json: { model: 'eleven_v3', input: '你好', voice: '21m00Tcm4TlvDq8ikWAM', response_format: 'mp3' }
    })
    const fast = buildAudioRequest('speech', { model: 'eleven_v3', prompt: '你好', options: { ...audio, speed: 1.2, format: 'opus' } })
    expect(fast.json).toMatchObject({ speed: 1.2, response_format: 'opus' })
  })

  it('transcription uploads the audio as a form file', () => {
    const clip = asset('data:audio/mpeg;base64,AAAA', 'audio', 'memo.mp3')
    const spec = buildAudioRequest('transcription', { model: 'scribe_v2', prompt: '', options: audio, asset: clip })
    expect(spec.path).toBe('/v1/audio/transcriptions')
    expect(spec.form).toEqual([['model', 'scribe_v2'], ['file', { name: 'memo.mp3', dataUrl: clip.url }]])
    const chinese = buildAudioRequest('transcription', { model: 'scribe_v2', prompt: '', options: { ...audio, language: 'zh' }, asset: clip })
    expect(chinese.form?.[1]).toEqual(['language', 'zh'])
  })

  it('music sends lyrics and instrumental only when set', () => {
    expect(buildAudioRequest('music', { model: 'music_v2', prompt: '轻快', options: audio }).json).toEqual({ model: 'music_v2', prompt: '轻快' })
    const lyrics = buildAudioRequest('music', { model: 'music_v2', prompt: '轻快', options: { ...audio, lyrics: '第一句\n第二句' } })
    expect(lyrics.json).toEqual({ model: 'music_v2', prompt: '轻快', lyrics: '第一句\n第二句' })
    const instrumental = buildAudioRequest('music', { model: 'music_v2', prompt: '轻快', options: { ...audio, instrumental: true, lyrics: '会被忽略' } })
    expect(instrumental.json).toEqual({ model: 'music_v2', prompt: '轻快', instrumental: true })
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
