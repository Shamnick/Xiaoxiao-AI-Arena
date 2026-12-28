import type { StudioAsset, StudioProtocol, VideoIntent, VideoOptions } from './types'

type Kind = StudioAsset['kind']

/** 一种制作方式能放哪些素材 */
export interface VideoInputs {
  min: number
  max: number
  /** 可以填网址的类型 */
  kinds: Kind[]
  /** 可以上传本地文件的类型；为空表示只收公开网址 */
  uploads: Kind[]
}

export interface VideoBodyInput {
  model: string
  prompt: string
  assets: StudioAsset[]
  options: VideoOptions
}

/** 一类视频模型支持的制作方式和参数；数组为空表示不能调整 */
export interface VideoProfile {
  intents: Partial<Record<VideoIntent, VideoInputs>>
  aspects: string[]
  resolutions: string[]
  durations: number[]
  /** 能否选择是否生成声音 */
  audio: boolean
  /** 参考素材里有视频时的最短时长 */
  minWithVideo?: number
  /** 以图片开头时画面比例跟随图片 */
  frameAspect: boolean
}
interface VideoFamily extends VideoProfile {
  match: RegExp
  body: (input: VideoBodyInput) => Record<string, unknown>
}

const none: VideoInputs = { min: 0, max: 0, kinds: [], uploads: [] }
const inputs = (max: number, kinds: Kind[] = ['image'], uploads: Kind[] = kinds, min = 1): VideoInputs => ({ min, max, kinds, uploads })
/** 原视频太大，只有 Grok 接受直接上传 */
const sourceUrl = inputs(1, ['video'], [])
const mixed = (max: number, uploads: Kind[]) => inputs(max, ['image', 'video', 'audio'], uploads)

const LANDSCAPE = ['16:9', '9:16', '1:1']
const COMMON = ['16:9', '9:16', '1:1', '4:3', '3:4']
const GROK_ASPECTS = ['auto', '1:1', '3:2', '2:3', '4:3', '3:4', '16:9', '9:16']
const SHORT = [4, 5, 6, 8, 10, 12, 15]
const LONG = [...SHORT, 20, 25, 30]

const urls = (assets: StudioAsset[], kind: Kind = 'image') => assets.filter((asset) => asset.kind === kind).map(({ url }) => url)
const auto = (value: string) => (value === 'auto' ? undefined : value)

/** Seedance 的素材列表：每个素材都要注明用途 */
export function seedanceContent({ prompt, assets, options }: VideoBodyInput) {
  const content: Array<Record<string, unknown>> = prompt ? [{ type: 'text', text: prompt }] : []
  if (options.intent === 'frames') {
    urls(assets).slice(0, 2).forEach((url, index) => content.push({ type: 'image_url', image_url: { url }, role: index ? 'last_frame' : 'first_frame' }))
  } else if (options.intent !== 'text') {
    for (const { kind, url } of assets) content.push({ type: `${kind}_url`, [`${kind}_url`]: { url }, role: `reference_${kind}` })
  }
  return content
}

/** 跟随素材的比例；编辑时长由原视频决定 */
const followSource = (intent: VideoIntent) => intent === 'frames' || intent === 'edit' || intent === 'extend'
const TASK_TYPES: Partial<Record<VideoIntent, string>> = { reference: 'reference', edit: 'edit', extend: 'extend' }

function wanBody(taskTypes: boolean) {
  return ({ model, prompt, assets, options }: VideoBodyInput) => {
    const { intent } = options
    const media = intent === 'frames'
      ? urls(assets).slice(0, 2).map((url, index) => ({ type: index ? 'last_frame' : 'first_frame', url }))
      : assets.map(({ kind, url }) => ({ type: `reference_${kind}`, url }))
    return {
      model, prompt,
      metadata: {
        resolution: options.resolution,
        ratio: followSource(intent) ? 'adaptive' : options.aspect,
        duration: intent === 'edit' ? -1 : options.duration,
        audio: options.audio,
        ...(intent === 'text' ? {} : { media }),
        ...(taskTypes && TASK_TYPES[intent] ? { reference_task_type: TASK_TYPES[intent] } : {})
      }
    }
  }
}

function seedanceBody(taskTypes: boolean) {
  return (input: VideoBodyInput) => {
    const { model, prompt, options } = input
    const { intent } = options
    return {
      model, prompt, content: seedanceContent(input),
      metadata: {
        resolution: options.resolution,
        ratio: followSource(intent) ? 'adaptive' : options.aspect,
        duration: intent === 'edit' ? -1 : options.duration,
        generate_audio: options.audio,
        ...(taskTypes && TASK_TYPES[intent] ? { omni_reference_task_type: TASK_TYPES[intent] } : {})
      }
    }
  }
}

/** 带日期后缀的直连型号把参数放在最外层 */
const officialBody = (input: VideoBodyInput) => ({
  model: input.model, prompt: input.prompt, content: seedanceContent(input),
  duration: input.options.duration, resolution: input.options.resolution,
  // 有首帧时比例跟随图片；H3 要写明 adaptive，Seedance 不能再传
  ratio: followSource(input.options.intent) ? (/^minimax/i.test(input.model) ? 'adaptive' : undefined) : input.options.aspect
})

/** 直连型号的素材只收公开网址 */
const officialIntents = { text: none, frames: inputs(2, ['image'], []), reference: mixed(12, []) }

const seedanceBase = {
  aspects: ['adaptive', ...COMMON, '21:9'], durations: SHORT, audio: true, frameAspect: false,
  intents: { text: none, frames: inputs(2), reference: mixed(12, ['image', 'audio']) }
}

/** `/v1/videos` 是统一入口，但各家的参数名和取值不同。按顺序匹配模型名，最后一项兜底。 */
const FAMILIES: VideoFamily[] = [
  {
    match: /^grok/i,
    intents: { text: none, frames: inputs(2), reference: inputs(7) },
    aspects: GROK_ASPECTS, resolutions: ['480p', '720p', '1080p'], durations: [1, 3, 5, 6, 8, 10, 12, 15], audio: false, frameAspect: true,
    body: ({ model, prompt, assets, options }) => {
      const images = urls(assets)
      const frames = options.intent === 'frames'
      return {
        model, prompt, duration: options.duration, resolution: options.resolution, aspect_ratio: auto(options.aspect),
        image: frames ? images[0] : undefined, last_frame: frames ? images[1] : undefined,
        reference_images: options.intent === 'reference' ? images : undefined
      }
    }
  },
  {
    match: /^happywan/i,
    intents: { text: none, frames: inputs(2), reference: mixed(12, ['image']), edit: sourceUrl, extend: sourceUrl },
    aspects: ['adaptive', ...COMMON, '21:9'], resolutions: ['480P', '720P', '1080P'], durations: [2, 3, 5, 8, 10, 15, 20, 30, 45], audio: true, frameAspect: false,
    body: wanBody(true)
  },
  {
    match: /^wan3/i,
    intents: { text: none, frames: inputs(2), reference: mixed(12, ['image']) },
    aspects: ['adaptive', ...COMMON], resolutions: ['480P', '720P', '1080P'], durations: [3, 5, 8, 10, 15, 20, 30], audio: true, frameAspect: false,
    body: wanBody(false)
  },
  {
    match: /^minimax-h3-\d{8}/i,
    ...seedanceBase, intents: officialIntents, resolutions: ['768P', '2K'], audio: false, body: officialBody
  },
  {
    // 图片张数决定用途：1 张首帧，2 张首尾帧，3 张起是参考图
    match: /^minimax-h3/i,
    intents: { text: none, frames: inputs(2), reference: inputs(9, ['image'], ['image'], 3) },
    aspects: [...COMMON, '21:9'], resolutions: ['768P', '2K'], durations: SHORT, audio: false, frameAspect: false,
    body: ({ model, prompt, assets, options }) => ({
      model, prompt, duration: options.duration, size: options.resolution,
      images: options.intent === 'text' ? undefined : urls(assets),
      metadata: options.intent === 'frames' ? undefined : { ratio: options.aspect }
    })
  },
  { match: /seedance.*-pro-\d{8}/i, ...seedanceBase, intents: officialIntents, aspects: [...COMMON, '21:9'], resolutions: ['720p', '1080p', '2k', '4k'], audio: false, body: officialBody },
  { match: /seedance.*(mini|fast)/i, ...seedanceBase, minWithVideo: 5, resolutions: ['480p', '720p'], body: seedanceBody(false) },
  {
    match: /seedance-2[.-]5/i,
    ...seedanceBase, intents: { ...seedanceBase.intents, edit: sourceUrl, extend: sourceUrl },
    resolutions: ['480p', '720p', '1080p', '4k'], durations: LONG, body: seedanceBody(true)
  },
  { match: /seedance-2[.-]6/i, ...seedanceBase, resolutions: ['720p', '1080p', '4k'], durations: LONG, body: seedanceBody(true) },
  { match: /seedance/i, ...seedanceBase, minWithVideo: 5, resolutions: ['480p', '720p', '1080p', '4k'], body: seedanceBody(false) },
  {
    match: /^kling-3/i,
    intents: { text: none, frames: inputs(2, ['image'], []), reference: inputs(7, ['image'], []) },
    aspects: LANDSCAPE, resolutions: ['720P', '1080P', '2k', '4k'], durations: [5, 10, 15], audio: true, frameAspect: false,
    body: ({ model, prompt, assets, options }) => {
      const usage = (index: number) => (options.intent === 'reference' ? 'Reference' : index ? 'LastFrame' : 'FirstFrame')
      return {
        model, prompt, duration: options.duration,
        metadata: {
          output_config: {
            duration: options.duration, resolution: options.resolution,
            ...(options.intent === 'frames' ? {} : { aspect_ratio: options.aspect }),
            audio_generation: options.audio ? 'Enabled' : 'Disabled'
          },
          ...(options.intent === 'text' ? {} : { file_infos: urls(assets).map((Url, index) => ({ Type: 'Url', Category: 'Image', Url, Usage: usage(index) })) })
        }
      }
    }
  },
  {
    match: /^kling/i,
    intents: { text: none, frames: inputs(1, ['image'], []) },
    aspects: LANDSCAPE, resolutions: ['720P', '1080P'], durations: [5, 10], audio: false, frameAspect: false,
    body: ({ model, prompt, assets, options }) => ({
      model, prompt, image: options.intent === 'frames' ? urls(assets)[0] : undefined,
      metadata: {
        output_config: { duration: options.duration, resolution: options.resolution, ...(options.intent === 'frames' ? {} : { aspect_ratio: options.aspect }) }
      }
    })
  },
  {
    match: /^omni_/i,
    intents: { text: none },
    aspects: [], resolutions: [], durations: [3, ...SHORT], audio: false, frameAspect: false,
    body: ({ model, prompt, assets, options }) => ({
      model, prompt, seconds: String(options.duration), input_reference: options.intent === 'frames' ? urls(assets)[0] : undefined
    })
  },
  {
    match: /^muse-video/i,
    intents: { text: none, frames: inputs(1) },
    aspects: LANDSCAPE, resolutions: ['720p', '1080p'], durations: [3, 5, 6, 8, 10, 15, 20, 30, 60], audio: false, frameAspect: true,
    body: ({ model, prompt, assets, options }) => ({
      model, prompt, duration: options.duration, aspect_ratio: options.aspect, resolution: options.resolution,
      input_reference: options.intent === 'frames' ? urls(assets) : undefined
    })
  },
  {
    match: /^pixverse/i,
    intents: { text: none, frames: inputs(1, ['image'], []) },
    aspects: COMMON, resolutions: [], durations: [5, 8, 10, 15], audio: false, frameAspect: true,
    body: ({ model, prompt, assets, options }) => ({
      model, prompt, seconds: String(options.duration), image: options.intent === 'frames' ? urls(assets)[0] : undefined,
      metadata: { aspect_ratio: options.aspect }
    })
  },
  {
    match: /./,
    intents: { text: none, frames: inputs(1) },
    aspects: ['16:9', '9:16'], resolutions: ['720p', '1080p'], durations: [4, 8, 12], audio: false, frameAspect: true,
    body: ({ model, prompt, assets, options }) => {
      const size = options.resolution === '1080p' ? ['1920', '1080'] : ['1280', '720']
      return {
        model, prompt, seconds: String(options.duration), size: (options.aspect === '9:16' ? size.reverse() : size).join('x'),
        input_reference: options.intent === 'frames' ? urls(assets)[0] : undefined
      }
    }
  }
]

function familyOf(model: string): VideoFamily {
  return FAMILIES.find(({ match }) => match.test(model)) ?? FAMILIES[FAMILIES.length - 1]
}

/** 型号名里已经写明的清晰度和声音不能再改 */
function withFixedParts(model: string, family: VideoFamily, videoReference: boolean): VideoProfile {
  const { intents, aspects, resolutions, audio, frameAspect, minWithVideo = 0 } = family
  const durations = videoReference ? family.durations.filter((value) => value >= minWithVideo) : family.durations
  const fixed = /^kling/i.test(model) ? /-(720p|1080p|2k|4k)(?:-|$)/i.exec(model)?.[1].toLowerCase() : undefined
  return {
    intents: /^omni_.*-fl$/i.test(model) ? { frames: inputs(1) } : intents,
    aspects, durations, frameAspect,
    resolutions: fixed ? resolutions.filter((value) => value.toLowerCase() === fixed) : resolutions,
    audio: audio && !/-(audio|mute)$/i.test(model)
  }
}

const GROK_PROFILE: VideoProfile = {
  intents: {
    text: none, frames: inputs(1), reference: inputs(7),
    edit: inputs(1, ['video']), extend: inputs(1, ['video'])
  },
  aspects: GROK_ASPECTS, resolutions: ['480p', '720p', '1080p'], durations: SHORT, audio: false, frameAspect: true
}
const ARK_PROFILE: VideoProfile = { ...seedanceBase, resolutions: ['480p', '720p', '1080p'], frameAspect: true }

export function videoProfile(protocol: StudioProtocol | null, model: string, videoReference = false): VideoProfile | null {
  if (protocol === 'openai-video') return withFixedParts(model, familyOf(model), videoReference)
  if (protocol === 'grok-video') return GROK_PROFILE
  return protocol === 'seedance' ? ARK_PROFILE : null
}

export const openAIVideoBody = (input: VideoBodyInput) => familyOf(input.model).body(input)

/** 把当前选项调整到这个模型支持的范围 */
export function fitVideoOptions(options: VideoOptions, profile: VideoProfile, intents: VideoIntent[]): VideoOptions {
  const pick = (value: string, values: string[]) => (!values.length || values.includes(value)
    ? value
    : values.find((item) => item.toLowerCase() === value.toLowerCase()) ?? (values.includes('16:9') ? '16:9' : values[0]))
  const { durations } = profile
  return {
    ...options,
    intent: intents.includes(options.intent) ? options.intent : intents[0] ?? 'text',
    aspect: pick(options.aspect, profile.aspects),
    resolution: pick(options.resolution, profile.resolutions),
    duration: durations.includes(options.duration)
      ? options.duration
      : durations.reduce((best, value) => (Math.abs(value - options.duration) < Math.abs(best - options.duration) ? value : best))
  }
}

/** 留下这种方式能用的素材 */
export function fitVideoAssets(assets: StudioAsset[], rule: VideoInputs | undefined): StudioAsset[] {
  return rule ? assets.filter((asset) => rule.kinds.includes(asset.kind)).slice(0, rule.max) : []
}

/** 模型只收网址时，本地素材要换掉 */
export function needsPublicUrl(assets: StudioAsset[], rule: VideoInputs | undefined): boolean {
  return Boolean(rule) && assets.some((asset) => asset.url.startsWith('data:') && !rule!.uploads.includes(asset.kind))
}
