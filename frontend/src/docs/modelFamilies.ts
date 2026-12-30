import { modelMode } from '@/studio/capabilities'
import { L, type Localized } from './types'

/** 按名称认模型：同一系列的模型用同样的接口和参数。这里写的是规则，不代表本站都已开通 */
export interface ModelFamily {
  id: string
  name: string
  /** 模型名的写法 */
  pattern: string
  match: RegExp
  /** 示例里使用的模型名 */
  sample: string
  /** 推荐顺序的文档小节 */
  docs: string[]
  note?: Localized
}
export interface ModelCategory { id: 'text' | 'image' | 'video' | 'audio' | 'other'; title: Localized; families: ModelFamily[] }

const TEXT_ALL = ['chat-completions', 'responses', 'messages']

export const MODEL_CATEGORIES: ModelCategory[] = [
  {
    id: 'text', title: L('文本对话', 'Text'),
    families: [
      { id: 'claude', name: 'Claude', pattern: 'claude-*', match: /^claude/i, sample: 'claude-sonnet-4-5', docs: ['messages', 'chat-completions', 'responses'], note: L('Claude Code 使用 Messages。', 'Claude Code uses Messages.') },
      { id: 'gpt', name: 'GPT', pattern: 'gpt-*', match: /^(gpt|chatgpt|codex|o\d)/i, sample: 'gpt-6', docs: ['responses', 'chat-completions', 'messages'], note: L('Codex 使用 Responses。Messages 需要管理员在分组里开启。', 'Codex uses Responses. Messages must be enabled for the group by an administrator.') },
      { id: 'gemini', name: 'Gemini', pattern: 'gemini-*', match: /^gemini/i, sample: 'gemini-3.5-flash', docs: ['gemini', ...TEXT_ALL] },
      { id: 'grok', name: 'Grok', pattern: 'grok-*', match: /^grok/i, sample: 'grok-4.5', docs: TEXT_ALL },
      { id: 'cn', name: 'DeepSeek · Kimi · GLM · MiniMax · Qwen', pattern: 'deepseek-*, kimi-*, glm-*, minimax-*, qwen*', match: /deepseek|kimi|moonshot|glm|minimax|qwen/i, sample: 'deepseek-chat', docs: TEXT_ALL },
      { id: 'embedding', name: 'Embedding', pattern: '*embedding*', match: /embed/i, sample: 'text-embedding-3-small', docs: ['embeddings'] },
      { id: 'jev', name: 'Jev', pattern: 'jev-*', match: /^jev/i, sample: 'jev-latest', docs: ['systemone'], note: L('只做判断，不能对话。', 'For judgements only, not chat.') }
    ]
  },
  {
    id: 'image', title: L('图像', 'Images'),
    families: [
      { id: 'gpt-image', name: 'GPT Image', pattern: 'gpt-image-*', match: /^(gpt-image|chatgpt-image|dall-e)/i, sample: 'gpt-image-2', docs: ['image-generations', 'image-edits', 'image-async', 'image-responses'] },
      { id: 'gemini-image', name: 'Gemini Image', pattern: 'gemini-*-image, nano-banana*', match: /^gemini|nano-banana/i, sample: 'gemini-3-pro-image', docs: ['image-gemini', 'image-batches'] },
      { id: 'grok-image', name: 'Grok Imagine', pattern: 'grok-imagine-image*', match: /^grok/i, sample: 'grok-imagine-image', docs: ['image-generations', 'image-edits', 'image-async'] },
      { id: 'seedream', name: 'Seedream', pattern: '*seedream*', match: /seedream/i, sample: 'doubao-seedream-5-5-261028', docs: ['image-generations', 'image-async'], note: L('改图也用文字生成图像接口，参考图放在 image 里。', 'Editing uses the generation endpoint too. Put reference images in image.') },
      { id: 'qwen-image', name: 'Qwen Image', pattern: 'qwen-image*', match: /^qwen/i, sample: 'qwen-image-3.0', docs: ['image-generations', 'image-edits', 'image-async'] }
    ]
  },
  {
    id: 'video', title: L('视频', 'Video'),
    families: [
      { id: 'happywan', name: 'HappyWan', pattern: 'happywan*', match: /^happywan/i, sample: 'happywan-prime', docs: ['video-create'] },
      { id: 'wan', name: 'Wan 3', pattern: 'wan3*', match: /^wan3/i, sample: 'wan3.0-video', docs: ['video-create'] },
      { id: 'seedance-pro', name: 'Seedance Pro', pattern: '*seedance*-pro-YYYYMMDD', match: /seedance.*-pro-\d{8}/i, sample: 'doubao-seedance-2.5-pro-20261009', docs: ['video-create'], note: L('带日期的直连型号，参数写在最外层，素材只收公开网址。', 'Dated direct models. Settings go at the top level and media must be public URLs.') },
      { id: 'seedance-mini', name: 'Seedance Mini · Fast', pattern: '*seedance*mini*, *seedance*fast*', match: /seedance.*(mini|fast)/i, sample: 'doubao-seedance-2-0-mini', docs: ['video-create', 'video-seedance'] },
      { id: 'seedance-26', name: 'Seedance 2.6', pattern: '*seedance-2.6*', match: /seedance-2[.-]6/i, sample: 'doubao-seedance-2.6', docs: ['video-create', 'video-seedance'] },
      { id: 'seedance-25', name: 'Seedance 2.5', pattern: '*seedance-2.5*', match: /seedance-2[.-]5/i, sample: 'doubao-seedance-2.5', docs: ['video-create', 'video-seedance'] },
      { id: 'seedance', name: 'Seedance 2.0', pattern: '*seedance-2-0*', match: /seedance/i, sample: 'doubao-seedance-2-0', docs: ['video-create', 'video-seedance'] },
      { id: 'kling3', name: 'Kling 3', pattern: 'kling-3*', match: /^kling-3/i, sample: 'kling-3.0-omni', docs: ['video-create'] },
      { id: 'kling', name: 'Kling 2', pattern: 'kling-2*', match: /^kling/i, sample: 'kling-2.5', docs: ['video-create'] },
      { id: 'minimax-h3-dated', name: 'MiniMax H3 · YYYYMMDD', pattern: 'minimax-h3-YYYYMMDD', match: /^minimax-h3-\d{8}/i, sample: 'minimax-h3-20261009', docs: ['video-create'], note: L('带日期的直连型号，素材写在 content 里，只收公开网址。', 'Dated direct models. Media goes in content and must be public URLs.') },
      { id: 'minimax-h3', name: 'MiniMax H3', pattern: 'minimax-h3', match: /^minimax-h3/i, sample: 'minimax-h3', docs: ['video-create'] },
      { id: 'grok-video', name: 'Grok Imagine', pattern: 'grok-imagine-video*', match: /^grok/i, sample: 'grok-imagine-video', docs: ['video-create', 'video-grok', 'video-grok-edit'], note: L('Grok 分组用原生格式，组合分组两种都可以。', 'Grok groups use the native format. Composite groups accept both.') },
      { id: 'pixverse', name: 'PixVerse', pattern: 'pixverse*', match: /^pixverse/i, sample: 'pixverse-v6-720p-audio', docs: ['video-create'] },
      { id: 'muse', name: 'Muse Video', pattern: 'muse-video*', match: /^muse-video/i, sample: 'muse-video', docs: ['video-create'] },
      { id: 'omni', name: 'Omni', pattern: 'omni_*', match: /^omni_/i, sample: 'omni_1_2_flash', docs: ['video-create'], note: L('名称以 -fl 结尾的型号从首帧开始生成。', 'Models ending in -fl start from a first frame.') },
      { id: 'sora', name: 'Sora · Veo', pattern: 'sora-*, veo-*', match: /^sora|^veo/i, sample: 'sora-2', docs: ['video-create'] }
    ]
  },
  {
    id: 'audio', title: L('语音与音乐', 'Audio and music'),
    families: [
      { id: 'eleven', name: 'ElevenLabs', pattern: 'eleven_*', match: /^eleven_/i, sample: 'eleven_multilingual_v2', docs: ['audio-speech'] },
      { id: 'scribe', name: 'Scribe', pattern: 'scribe_*', match: /^scribe/i, sample: 'scribe_v2', docs: ['audio-transcriptions'] },
      { id: 'music', name: 'Music', pattern: 'music_*', match: /^music_/i, sample: 'music_v2', docs: ['audio-music'] },
      { id: 'grok-voice', name: 'Grok Voice', pattern: 'grok-voice-*', match: /^grok-voice/i, sample: 'grok-voice-latest', docs: ['grok-tts', 'grok-stt', 'grok-realtime'] }
    ]
  },
  {
    id: 'other', title: L('搜索', 'Search'),
    families: [
      { id: 'grok-search', name: 'Grok Search', pattern: '—', match: /^$/, sample: '', docs: ['web-search', 'x-search'], note: L('不用填写模型。', 'No model name needed.') }
    ]
  }
]

export function familiesOf(id: ModelCategory['id']): ModelFamily[] {
  return MODEL_CATEGORIES.find((item) => item.id === id)?.families ?? []
}

/** 认出模型属于哪个系列；认不出时返回 undefined */
export function familyFor(model: string): ModelFamily | undefined {
  const name = model.trim()
  if (!name) return undefined
  const special = familiesOf('text').find(({ id, match }) => (id === 'embedding' || id === 'jev') && match.test(name))
  if (special) return special
  const mode = modelMode(name)
  return mode ? familiesOf(mode).find(({ match }) => match.test(name)) : familiesOf('audio').find(({ id, match }) => id === 'grok-voice' && match.test(name))
}
