import type {
  AudioOptions, AudioProtocol, ChatTurn, FormFile, ImageOptions, ImageProtocol, RequestSpec, StudioAsset, TextOptions, TextProtocol, VideoOptions, VideoProtocol
} from './types'
import { openAIVideoBody, seedanceContent } from './videoProfiles'

/** Messages 格式要求必须给出输出上限 */
const DEFAULT_MESSAGES_MAX_TOKENS = 8192

export function splitDataUrl(url: string): { mime: string; data: string } | null {
  const match = /^data:([^;,]+)(?:;[^,]*)?;base64,(.+)$/s.exec(url)
  return match ? { mime: match[1], data: match[2] } : null
}

const drop = (value: string) => (value === 'auto' || value === '' ? undefined : value)
/** 去掉没有选择的参数，交给上游使用默认值 */
function compact(body: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(body).filter(([, value]) => value !== undefined && value !== null))
}
const geminiPath = (model: string, action: string) => `/v1beta/models/${encodeURIComponent(model)}:${action}`

function geminiImagePart(url: string) {
  const inline = splitDataUrl(url)
  return inline ? { inlineData: { mimeType: inline.mime, data: inline.data } } : { fileData: { fileUri: url } }
}

export function buildTextRequest(protocol: TextProtocol, model: string, turns: ChatTurn[], options: TextOptions): RequestSpec {
  const history = turns.filter((turn) => !turn.error && (turn.text || turn.images?.length))
  const system = options.system.trim()
  const { temperature, maxTokens } = options

  if (protocol === 'chat') {
    return {
      method: 'POST', path: '/v1/chat/completions', auth: 'bearer',
      json: compact({
        model,
        messages: [
          ...(system ? [{ role: 'system', content: system }] : []),
          ...history.map(({ role, text, images }) => ({
            role,
            content: images?.length
              ? [...images.map((url) => ({ type: 'image_url', image_url: { url } })), ...(text ? [{ type: 'text', text }] : [])]
              : text
          }))
        ],
        temperature, max_tokens: maxTokens, stream: true, stream_options: { include_usage: true }
      })
    }
  }
  if (protocol === 'responses') {
    return {
      method: 'POST', path: '/v1/responses', auth: 'bearer',
      json: compact({
        model,
        instructions: system || undefined,
        input: history.map(({ role, text, images }) => ({
          role,
          content: [
            ...(images ?? []).map((url) => ({ type: 'input_image', image_url: url })),
            ...(text ? [{ type: role === 'user' ? 'input_text' : 'output_text', text }] : [])
          ]
        })),
        temperature, max_output_tokens: maxTokens, stream: true
      })
    }
  }
  if (protocol === 'messages') {
    return {
      method: 'POST', path: '/v1/messages', auth: 'anthropic',
      json: compact({
        model,
        system: system || undefined,
        messages: history.map(({ role, text, images }) => ({
          role,
          content: images?.length
            ? [
                ...images.map((url) => {
                  const inline = splitDataUrl(url)
                  return { type: 'image', source: inline ? { type: 'base64', media_type: inline.mime, data: inline.data } : { type: 'url', url } }
                }),
                ...(text ? [{ type: 'text', text }] : [])
              ]
            : text
        })),
        temperature, max_tokens: maxTokens ?? DEFAULT_MESSAGES_MAX_TOKENS, stream: true
      })
    }
  }
  const generationConfig = compact({ temperature, maxOutputTokens: maxTokens })
  return {
    method: 'POST', path: `${geminiPath(model, 'streamGenerateContent')}?alt=sse`, auth: 'google',
    json: compact({
      systemInstruction: system ? { parts: [{ text: system }] } : undefined,
      contents: history.map(({ role, text, images }) => ({
        role: role === 'user' ? 'user' : 'model',
        parts: [...(images ?? []).map(geminiImagePart), ...(text ? [{ text }] : [])]
      })),
      generationConfig: Object.keys(generationConfig).length ? generationConfig : undefined
    })
  }
}

export interface ImageRequestInput {
  model: string
  prompt: string
  references: StudioAsset[]
  mask?: StudioAsset | null
  options: ImageOptions
}

function formFile(asset: StudioAsset, fallback: string): FormFile {
  return { name: asset.name || fallback, dataUrl: asset.url }
}

export function buildImageRequest(protocol: ImageProtocol, input: ImageRequestInput): RequestSpec {
  const { model, prompt, references, mask, options } = input

  if (protocol === 'gemini-image') {
    const imageConfig = compact({ aspectRatio: drop(options.aspect), imageSize: drop(options.resolution) })
    return {
      method: 'POST', path: geminiPath(model, 'generateContent'), auth: 'google',
      json: {
        contents: [{ role: 'user', parts: [...references.map(({ url }) => geminiImagePart(url)), { text: prompt }] }],
        generationConfig: compact({ responseModalities: ['TEXT', 'IMAGE'], imageConfig: Object.keys(imageConfig).length ? imageConfig : undefined })
      }
    }
  }

  const grok = /^grok/i.test(model)
  const qwen = /^qwen/i.test(model)
  const shared = compact(grok
    ? { aspect_ratio: drop(options.aspect), resolution: drop(options.resolution) }
    : qwen ? { size: drop(options.size) } : { size: drop(options.size), quality: drop(options.quality), background: drop(options.background), output_format: options.format === 'png' ? undefined : options.format })

  if (protocol === 'responses-image') {
    return {
      method: 'POST', path: '/v1/responses', auth: 'bearer',
      json: {
        model,
        input: [{ role: 'user', content: [...references.map(({ url }) => ({ type: 'input_image', image_url: url })), { type: 'input_text', text: prompt }] }],
        tools: [compact({ type: 'image_generation', ...shared, input_image_mask: mask ? { image_url: mask.url } : undefined })],
        tool_choice: { type: 'image_generation' }
      }
    }
  }

  const suffix = protocol === 'images-async' ? '/async' : ''
  const count = options.count > 1 ? options.count : undefined
  if (/seedream/i.test(model)) {
    // 参考图和文生图用同一个接口；直接返回图片内容，避免外链过期或所在地区打不开
    return {
      method: 'POST', path: `/v1/images/generations${suffix}`, auth: 'bearer',
      json: compact({ model, prompt, size: drop(options.size), image: references.length ? references.map(({ url }) => url) : undefined, response_format: 'b64_json' })
    }
  }
  if (!references.length) {
    return {
      method: 'POST', path: `/v1/images/generations${suffix}`, auth: 'bearer',
      // Grok 默认返回会过期的网址，改为直接返回内容，便于保存在浏览器里
      json: compact({ model, prompt, ...shared, n: count, response_format: grok ? 'b64_json' : undefined })
    }
  }
  // 只要有一张图是网址，就不能用表单上传
  if (grok || [...references, ...(mask ? [mask] : [])].some(({ url }) => !splitDataUrl(url))) {
    if (qwen) {
      // 通义只从原生结构里读网址图片；images 供网关审核和计费
      const size = drop(options.size)?.replace('x', '*')
      return {
        method: 'POST', path: `/v1/images/edits${suffix}`, auth: 'bearer',
        json: compact({
          model, prompt, images: references.map(({ url }) => ({ image_url: url })), n: count, size: drop(options.size),
          input: { messages: [{ role: 'user', content: [...references.map(({ url }) => ({ image: url })), { text: prompt }] }] },
          parameters: compact({ size, n: count })
        })
      }
    }
    const images = references.map(({ url }) => (grok ? { type: 'image_url', url } : { image_url: url }))
    return {
      method: 'POST', path: `/v1/images/edits${suffix}`, auth: 'bearer',
      json: compact({
        model, prompt, ...shared, n: count,
        ...(grok && images.length === 1 ? { image: images[0] } : { images }),
        mask: mask ? (grok ? { type: 'image_url', url: mask.url } : { image_url: mask.url }) : undefined,
        response_format: grok ? 'b64_json' : undefined
      })
    }
  }
  const field = references.length > 1 ? 'image[]' : 'image'
  const form: NonNullable<RequestSpec['form']> = [['model', model], ['prompt', prompt]]
  for (const [name, value] of Object.entries(shared)) form.push([name, String(value)])
  if (count) form.push(['n', String(count)])
  references.forEach((asset, index) => form.push([field, formFile(asset, `image-${index + 1}.png`)]))
  if (mask) form.push(['mask', formFile(mask, 'mask.png')])
  return { method: 'POST', path: `/v1/images/edits${suffix}`, auth: 'bearer', form }
}

export interface VideoRequestInput {
  model: string
  prompt: string
  /** frames：依次为首帧、尾帧；reference：参考素材；edit、extend：原视频 */
  assets: StudioAsset[]
  options: VideoOptions
}

export function buildVideoRequest(protocol: VideoProtocol, input: VideoRequestInput): RequestSpec {
  const { model, prompt, assets, options } = input
  if (protocol === 'openai-video') return { method: 'POST', path: '/v1/videos', auth: 'bearer', json: compact(openAIVideoBody(input)) }
  if (protocol === 'seedance') {
    return {
      method: 'POST', path: '/api/v3/contents/generations/tasks', auth: 'bearer',
      json: { model, content: seedanceContent(input), ratio: options.aspect, resolution: options.resolution, duration: options.duration, generate_audio: options.audio }
    }
  }

  const images = assets.filter((asset) => asset.kind === 'image')
  const source = assets.find((asset) => asset.kind === 'video')
  if (options.intent === 'edit') {
    return { method: 'POST', path: '/v1/videos/edits', auth: 'bearer', json: { model, prompt, video: { url: source?.url ?? '' } } }
  }
  if (options.intent === 'extend') {
    return { method: 'POST', path: '/v1/videos/extensions', auth: 'bearer', json: { model, prompt, video: { url: source?.url ?? '' }, duration: options.duration } }
  }
  return {
    method: 'POST', path: '/v1/videos/generations', auth: 'bearer',
    json: compact({
      model, prompt,
      image: options.intent === 'frames' && images[0] ? { url: images[0].url } : undefined,
      reference_images: options.intent === 'reference' && images.length ? images.map(({ url }) => ({ url })) : undefined,
      duration: options.duration, aspect_ratio: drop(options.aspect), resolution: options.resolution
    })
  }
}

export interface AudioRequestInput {
  model: string
  /** 朗读或音乐的文本；转写时不用，改为上传音频 */
  prompt: string
  options: AudioOptions
  /** 转写时上传的音频 */
  asset?: StudioAsset | null
}

export function buildAudioRequest(protocol: AudioProtocol, input: AudioRequestInput): RequestSpec {
  const { model, prompt, options, asset } = input
  if (protocol === 'speech') {
    return {
      method: 'POST', path: '/v1/audio/speech', auth: 'bearer',
      json: compact({
        model, input: prompt, voice: options.voice, response_format: options.format,
        speed: options.speed === 1 ? undefined : options.speed
      })
    }
  }
  if (protocol === 'transcription') {
    const form: NonNullable<RequestSpec['form']> = [['model', model]]
    if (options.language !== 'auto') form.push(['language', options.language])
    form.push(['file', formFile(asset ?? { id: '', kind: 'audio', name: 'audio.mp3', url: '' }, 'audio.mp3')])
    return { method: 'POST', path: '/v1/audio/transcriptions', auth: 'bearer', form }
  }
  return {
    method: 'POST', path: '/v1/music', auth: 'bearer',
    json: compact({
      model, prompt,
      // 纯音乐不传歌词，避免上游仍然按歌词演唱
      lyrics: options.instrumental ? undefined : options.lyrics.trim() || undefined,
      instrumental: options.instrumental ? true : undefined
    })
  }
}

/** 查询异步任务的请求 */
export function buildPollRequest(protocol: ImageProtocol | VideoProtocol, taskId: string): RequestSpec {
  const id = encodeURIComponent(taskId)
  const path = protocol === 'seedance'
    ? `/api/v3/contents/generations/tasks/${id}`
    : protocol === 'images-async' ? `/v1/images/tasks/${id}` : `/v1/videos/${id}`
  return { method: 'GET', path, auth: 'bearer' }
}
