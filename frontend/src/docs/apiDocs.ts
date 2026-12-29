import { buildAudioRequest, buildImageRequest, buildPollRequest, buildTextRequest, buildVideoRequest } from '@/studio/requests'
import type { AudioOptions, ChatTurn, ImageOptions, RequestSpec, StudioMode, TextProtocol, VideoOptions } from '@/studio/types'

/** 文档内容较长且只在这一页使用，中英文放在一起，便于对照修改 */
export type Localized = { zh: string; en: string }
export interface DocParam { name: string; type: string; required?: boolean; desc: Localized }
export interface DocEndpoint {
  id: string
  title: Localized
  desc: Localized
  /** 密钥所在分组需要满足的条件 */
  group?: Localized
  spec: RequestSpec
  /** 功能相同的其他路径 */
  aliases?: string[]
  params?: DocParam[]
  response?: string
  notes?: Localized[]
  studio?: StudioMode
}
export interface DocSection { id: string; title: Localized; endpoints: DocEndpoint[] }

const L = (zh: string, en: string): Localized => ({ zh, en })
const P = (name: string, type: string, zh: string, en: string, required = false): DocParam => ({ name, type, required, desc: L(zh, en) })
const json = (value: unknown) => JSON.stringify(value, null, 2)

const MODEL = P('model', 'string', '模型名称，可在模型广场或「模型列表」接口中查看。', 'Model name, from the model plaza or the model list endpoint.', true)
const PROMPT = P('prompt', 'string', '画面描述。', 'What to generate.', true)
const STREAM = P('stream', 'boolean', '为 true 时以 SSE 逐段返回。', 'Return the reply incrementally as SSE.')

const turns: ChatTurn[] = [{ role: 'user', text: '用一句话介绍你自己' }]
const text = (protocol: TextProtocol, model: string) => buildTextRequest(protocol, model, turns, { system: '', temperature: null, maxTokens: protocol === 'messages' ? 1024 : null })
const imageOptions: ImageOptions = { size: '1536x1024', aspect: '16:9', resolution: '2K', quality: 'high', background: 'auto', format: 'png', count: 1 }
const videoOptions: VideoOptions = { intent: 'text', aspect: '16:9', resolution: '720p', duration: 5, audio: true }
const audioOptions: AudioOptions = { voice: '21m00Tcm4TlvDq8ikWAM', format: 'mp3', speed: 1, language: 'auto', lyrics: '', instrumental: false }
const clip = { id: 'clip', kind: 'audio' as const, name: 'speech.mp3', url: 'data:audio/mpeg;base64,AA==' }
const photo = { id: 'photo', kind: 'image' as const, name: 'photo.png', url: 'data:image/png;base64,AA==' }
const scene = '雨夜的霓虹街道，一只橘猫撑着透明雨伞'

const MEDIA_PERMISSION = L('分组需要开启「允许图片生成」，视频也使用这个权限。', 'The group must allow image generation. The same permission covers video.')

export const DOC_SECTIONS: DocSection[] = [
  {
    id: 'text',
    title: L('文本对话', 'Text'),
    endpoints: [
      {
        id: 'chat-completions', studio: 'text',
        title: L('Chat Completions', 'Chat Completions'),
        desc: L('OpenAI 对话格式，兼容的工具最多。', 'The OpenAI chat format, supported by most tools.'),
        spec: text('chat', 'gpt-6'), aliases: ['/chat/completions'],
        params: [
          MODEL,
          P('messages', 'array', '对话内容。带图片时，content 改为数组，图片写成 {"type":"image_url","image_url":{"url":"…"}}，可以用网址或 data URL。', 'The conversation. To send images, make content an array and add {"type":"image_url","image_url":{"url":"…"}} with a URL or data URL.', true),
          STREAM,
          P('max_tokens', 'integer', '回复的最大长度。', 'Maximum length of the reply.'),
          P('temperature', 'number', '随机程度，部分模型不接受。', 'Randomness. Some models reject it.')
        ],
        response: json({ id: 'chatcmpl-…', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: '…' }, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 20, total_tokens: 32 } })
      },
      {
        id: 'responses', studio: 'text',
        title: L('Responses', 'Responses'),
        desc: L('OpenAI 新格式，Codex 使用这个接口。', 'The newer OpenAI format, used by Codex.'),
        spec: text('responses', 'gpt-6'), aliases: ['/responses'],
        params: [
          MODEL,
          P('input', 'string | array', '一段文字，或多轮消息。图片写成 {"type":"input_image","image_url":"…"}。', 'Plain text or a list of messages. Images use {"type":"input_image","image_url":"…"}.', true),
          P('instructions', 'string', '系统提示词。', 'System prompt.'),
          P('max_output_tokens', 'integer', '回复的最大长度。', 'Maximum length of the reply.'),
          STREAM
        ],
        response: json({ id: 'resp_…', object: 'response', status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '…' }] }], usage: { input_tokens: 12, output_tokens: 20 } })
      },
      {
        id: 'messages', studio: 'text',
        title: L('Messages', 'Messages'),
        desc: L('Anthropic 格式，Claude Code 使用这个接口。', 'The Anthropic format, used by Claude Code.'),
        group: L('OpenAI 分组需要管理员开启「允许 /v1/messages 调度」，其他分组可以直接使用。', 'OpenAI groups need an administrator to allow /v1/messages dispatch. Other groups work as they are.'),
        spec: text('messages', 'claude-sonnet-4-5'),
        params: [
          MODEL,
          P('max_tokens', 'integer', '回复的最大长度，这个格式必须填写。', 'Maximum length of the reply. Required by this format.', true),
          P('messages', 'array', '对话内容。图片写成 {"type":"image","source":{"type":"base64","media_type":"image/png","data":"…"}}。', 'The conversation. Images use {"type":"image","source":{"type":"base64","media_type":"image/png","data":"…"}}.', true),
          P('system', 'string', '系统提示词。', 'System prompt.'),
          STREAM
        ],
        response: json({ id: 'msg_…', type: 'message', role: 'assistant', content: [{ type: 'text', text: '…' }], stop_reason: 'end_turn', usage: { input_tokens: 12, output_tokens: 20 } })
      },
      {
        id: 'gemini', studio: 'text',
        title: L('Gemini 原生接口', 'Gemini native'),
        desc: L('Google 格式，Gemini CLI 和 Google SDK 使用。模型名写在路径里。', 'The Google format, used by Gemini CLI and the Google SDKs. The model name goes in the path.'),
        group: L('密钥需要属于 Gemini 分组，或包含 Gemini 模型的组合分组。', 'The key must belong to a Gemini group, or a composite group that includes Gemini models.'),
        spec: text('gemini', 'gemini-3.5-flash'),
        params: [
          P('contents', 'array', '对话内容，role 为 user 或 model。图片写成 {"inlineData":{"mimeType":"image/png","data":"…"}}。', 'The conversation, with role user or model. Images use {"inlineData":{"mimeType":"image/png","data":"…"}}.', true),
          P('systemInstruction', 'object', '系统提示词。', 'System prompt.'),
          P('generationConfig', 'object', '生成参数，例如 maxOutputTokens、temperature。', 'Generation settings such as maxOutputTokens and temperature.')
        ],
        response: json({ candidates: [{ content: { role: 'model', parts: [{ text: '…' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 20 } }),
        notes: [L('不需要逐段返回时，把 streamGenerateContent?alt=sse 换成 generateContent。', 'For a single response, use generateContent instead of streamGenerateContent?alt=sse.')]
      }
    ]
  },
  {
    id: 'image',
    title: L('图像', 'Images'),
    endpoints: [
      {
        id: 'image-generations', studio: 'image',
        title: L('文字生成图像', 'Generate an image'),
        desc: L('根据描述生成图像。', 'Create an image from a description.'),
        group: L('OpenAI、Grok 或组合分组。', 'OpenAI, Grok or composite groups.'),
        spec: buildImageRequest('images', { model: 'gpt-image-2', prompt: scene, references: [], options: imageOptions }), aliases: ['/images/generations'],
        params: [
          MODEL, PROMPT,
          P('size', 'string', 'GPT 图像模型的尺寸，例如 1024x1024，或 auto。', 'Size for GPT image models, such as 1024x1024, or auto.'),
          P('quality', 'string', 'GPT 图像模型的质量：low、medium、high。', 'Quality for GPT image models: low, medium or high.'),
          P('aspect_ratio', 'string', 'Grok 图像模型的画面比例，例如 16:9。', 'Aspect ratio for Grok image models, such as 16:9.'),
          P('resolution', 'string', 'Grok 图像模型的清晰度：1k、2k。', 'Resolution for Grok image models: 1k or 2k.'),
          P('n', 'integer', '一次生成几张。', 'How many images to create.')
        ],
        response: json({ created: 1784092923, data: [{ b64_json: '…' }] }),
        notes: [MEDIA_PERMISSION, L('Grok 默认返回会过期的网址，需要图片内容时加上 "response_format": "b64_json"。', 'Grok returns an expiring URL by default. Add "response_format": "b64_json" to get the image data.')]
      },
      {
        id: 'image-edits', studio: 'image',
        title: L('参考图与改图', 'Edit with reference images'),
        desc: L('上传一张或多张参考图，按描述修改或融合。', 'Upload one or more reference images and change or combine them.'),
        group: L('OpenAI、Grok 或组合分组。', 'OpenAI, Grok or composite groups.'),
        spec: buildImageRequest('images', { model: 'gpt-image-2', prompt: '把背景换成雪山', references: [photo], options: { ...imageOptions, size: 'auto', quality: 'auto' } }), aliases: ['/images/edits'],
        params: [
          MODEL, PROMPT,
          P('image', 'file', '参考图。多张时重复使用 image[]。', 'Reference image. Repeat image[] for several.', true),
          P('mask', 'file', '蒙版 PNG，透明区域会被重画。', 'A PNG mask. Transparent areas are repainted.')
        ],
        notes: [
          L('也可以发送 JSON：{"images":[{"image_url":"网址或 data URL"}]}。', 'JSON works too: {"images":[{"image_url":"URL or data URL"}]}.'),
          L('Grok 最多支持 5 张原图。', 'Grok accepts at most 5 source images.')
        ]
      },
      {
        id: 'image-gemini', studio: 'image',
        title: L('Gemini 出图', 'Gemini images'),
        desc: L('生成和改图用同一个接口，参考图放进 parts。', 'One endpoint for creating and editing. Put reference images in parts.'),
        group: L('Gemini 分组，或包含 Gemini 模型的组合分组。', 'Gemini groups, or composite groups that include Gemini models.'),
        spec: buildImageRequest('gemini-image', { model: 'gemini-3-pro-image', prompt: scene, references: [], options: imageOptions }),
        params: [
          P('contents', 'array', '描述和参考图。', 'The description and any reference images.', true),
          P('generationConfig.imageConfig.aspectRatio', 'string', '画面比例。', 'Aspect ratio.'),
          P('generationConfig.imageConfig.imageSize', 'string', '清晰度：1K、2K、4K，因模型而异。', 'Resolution: 1K, 2K or 4K, depending on the model.')
        ],
        response: json({ candidates: [{ content: { parts: [{ inlineData: { mimeType: 'image/png', data: '…' } }] } }] })
      },
      {
        id: 'image-async', studio: 'image',
        title: L('异步出图', 'Asynchronous images'),
        desc: L('先拿到任务编号，再查询结果，适合耗时长或经过 CDN 的场景。参数与同步接口相同。', 'Returns a task ID to poll. Suits slow requests or sites behind a CDN. Takes the same parameters.'),
        group: L('OpenAI 或 Grok 分组，且管理员已配置对象存储。', 'OpenAI or Grok groups, once an administrator has set up object storage.'),
        spec: buildImageRequest('images-async', { model: 'gpt-image-2', prompt: scene, references: [], options: { ...imageOptions, quality: 'auto' } }),
        response: json({ task_id: 'imgtask_…', status: 'processing', poll_url: '/v1/images/tasks/imgtask_…' }),
        notes: [L('用同一个密钥查询 GET /v1/images/tasks/{task_id}，status 为 completed 时从 result.data 取图。改图使用 /v1/images/edits/async。', 'Poll GET /v1/images/tasks/{task_id} with the same key. When status is completed, read result.data. For edits, use /v1/images/edits/async.')]
      }
    ]
  },
  {
    id: 'video',
    title: L('视频', 'Video'),
    endpoints: [
      {
        id: 'video-create', studio: 'video',
        title: L('创建视频', 'Create a video'),
        desc: L('所有视频模型共用的任务接口，先提交再查询。', 'One task endpoint for every video model. Submit, then poll.'),
        group: L('OpenAI 或组合分组，且分组里有启用了视频任务能力的账号。', 'OpenAI or composite groups that include an account with video tasks enabled.'),
        spec: buildVideoRequest('openai-video', { model: 'wan3.0-video', prompt: scene, assets: [], options: { ...videoOptions, resolution: '720P' } }),
        params: [
          MODEL, PROMPT,
          P('metadata', 'object', '生成参数，按模型原样转发。Wan 和 HappyWan 用 resolution、ratio、duration、audio 和 media；Kling 用 output_config 和 file_infos；Seedance 用 resolution、ratio、duration 和 generate_audio。', 'Settings, forwarded unchanged. Wan and HappyWan use resolution, ratio, duration, audio and media. Kling uses output_config and file_infos. Seedance uses resolution, ratio, duration and generate_audio.'),
          P('content', 'array', 'Seedance 的素材列表，每项用 role 注明用途：first_frame、last_frame、reference_image 等。', 'Seedance media. Each item states its role: first_frame, last_frame, reference_image and so on.'),
          P('images', 'array', 'MiniMax H3 的图片：1 张是首帧，2 张是首尾帧，3 张起是参考图。', 'MiniMax H3 images: one is the first frame, two are first and last, three or more are references.'),
          P('duration / seconds', 'integer | string', '时长，单位为秒。字段名因模型而异。', 'Length in seconds. The field name depends on the model.')
        ],
        response: json({ id: 'task_…', object: 'video', model: 'wan3.0-video', status: 'queued', progress: 0, created_at: 1767000000 }),
        notes: [
          MEDIA_PERMISSION,
          L('各模型的参数名不同。在创作台选好模型和素材后点「查看代码」，可以得到对应模型的完整请求。', 'Field names differ between models. Pick a model and assets in the studio, then choose View code to get the exact request.'),
          L('只接受 JSON。图片可以用网址或 data URL，Kling 和 PixVerse 只接受公开网址。', 'JSON only. Images can be URLs or data URLs, but Kling and PixVerse accept public URLs only.')
        ]
      },
      {
        id: 'video-poll',
        title: L('查询和下载视频', 'Check and download a video'),
        desc: L('用提交时的密钥查询。status 为 completed 时，从 video_url 下载。', 'Use the key that submitted the job. When status is completed, download from video_url.'),
        spec: buildPollRequest('openai-video', 'TASK_ID'),
        response: json({ id: 'TASK_ID', object: 'video', model: 'wan3.0-video', status: 'completed', progress: 100, seconds: '5', video_url: '/v1/videos/TASK_ID/content' }),
        notes: [
          L('status 依次为 queued、in_progress，最后是 completed 或 failed。', 'status moves through queued and in_progress, then ends as completed or failed.'),
          L('video_url 是网关地址，下载时同样需要带上密钥。视频在首次查询到完成时计费，失败的任务不收费。', 'video_url points at this gateway, so downloading it needs the key too. A video is charged when it is first seen as completed. Failed tasks are free.')
        ]
      },
      {
        id: 'video-grok', studio: 'video',
        title: L('Grok 原生格式', 'Grok native format'),
        desc: L('文字、首帧图片或参考图生成视频，先提交再查询。', 'Create video from text, a first frame or reference images. Submit, then poll.'),
        group: L('Grok 或组合分组。', 'Grok or composite groups.'),
        spec: buildVideoRequest('grok-video', { model: 'grok-imagine-video', prompt: scene, assets: [], options: videoOptions }), aliases: ['/v1/videos'],
        params: [
          MODEL, PROMPT,
          P('image', 'object', '首帧图片：{"url":"网址或 data URL"}。', 'First frame: {"url":"URL or data URL"}.'),
          P('reference_images', 'array', '参考图列表，每项格式与 image 相同。', 'Reference images, each in the same form as image.'),
          P('duration', 'integer', '时长，单位为秒。', 'Length in seconds.'),
          P('aspect_ratio', 'string', '画面比例。', 'Aspect ratio.'),
          P('resolution', 'string', '清晰度，例如 480p、720p。', 'Resolution, such as 480p or 720p.')
        ],
        response: json({ request_id: '…' }),
        notes: [
          MEDIA_PERMISSION,
          L('修改已有视频用 POST /v1/videos/edits，延长用 POST /v1/videos/extensions，原视频写成 "video":{"url":"…"}。这两个接口只支持 Grok 分组。', 'Edit a video with POST /v1/videos/edits or lengthen it with POST /v1/videos/extensions, passing "video":{"url":"…"}. Both need a Grok group.')
        ]
      },
      {
        id: 'video-status',
        title: L('查询 Grok 视频', 'Check a Grok video'),
        desc: L('用提交时的密钥查询。status 为 done 时，视频地址在 video.url。', 'Use the key that submitted the job. When status is done, the video is at video.url.'),
        spec: buildPollRequest('grok-video', 'REQUEST_ID'),
        response: json({ status: 'done', model: 'grok-imagine-video', video: { url: '/v1/videos/REQUEST_ID/content', duration: 5 } }),
        notes: [L('video.url 是网关地址，下载时同样需要带上密钥。', 'video.url points at this gateway, so downloading it needs the key too.')]
      },
      {
        id: 'video-seedance', studio: 'video',
        title: L('火山方舟格式', 'Volcengine Ark format'),
        desc: L('火山方舟原生任务格式，支持首尾帧和多种参考素材。', 'The native Volcengine Ark task format, with first and last frames and mixed references.'),
        group: L('OpenAI 或组合分组，且分组里有启用了 Seedance 能力的账号。', 'OpenAI or composite groups that include an account with Seedance enabled.'),
        spec: buildVideoRequest('seedance', { model: 'seedance-video', prompt: scene, assets: [], options: videoOptions }),
        aliases: ['/v3/contents/generations/tasks', '/v1/contents/generations/tasks'],
        params: [
          MODEL,
          P('content', 'array', '文字和素材。图片写成 {"type":"image_url","image_url":{"url":"…"},"role":"first_frame"}，role 还可以是 last_frame 或 reference_image。', 'Text and media. Images use {"type":"image_url","image_url":{"url":"…"},"role":"first_frame"}. The role can also be last_frame or reference_image.', true),
          P('ratio', 'string', '画面比例，adaptive 表示跟随素材。', 'Aspect ratio. adaptive follows the source.'),
          P('duration', 'integer', '时长，单位为秒。', 'Length in seconds.'),
          P('generate_audio', 'boolean', '是否生成声音，取决于模型。', 'Whether to generate sound, if the model supports it.')
        ],
        response: json({ id: 'cgt-…' }),
        notes: [L('用同一个密钥查询 GET /api/v3/contents/generations/tasks/{id}，status 为 succeeded 时视频地址在 content.video_url。任务只保留 24 小时，请及时查询。', 'Poll GET /api/v3/contents/generations/tasks/{id} with the same key. When status is succeeded, the video is at content.video_url. Tasks are kept for 24 hours.')]
      }
    ]
  },
  {
    id: 'audio',
    title: L('语音与音乐', 'Audio and music'),
    endpoints: [
      {
        id: 'audio-speech', studio: 'audio',
        title: L('语音合成', 'Text to speech'),
        desc: L('把文字读成语音，直接返回音频文件。', 'Read text aloud and return an audio file.'),
        group: L('OpenAI 或组合分组，且分组里有启用了语音合成能力的账号。', 'OpenAI or composite groups that include an account with text-to-speech enabled.'),
        spec: buildAudioRequest('speech', { model: 'eleven_multilingual_v2', prompt: '你好，欢迎来到小小科技。', options: audioOptions }), aliases: ['/audio/speech'],
        params: [
          MODEL,
          P('input', 'string', '要朗读的文字。', 'The text to read aloud.', true),
          P('voice', 'string', '音色编号（ElevenLabs voice ID），例如 21m00Tcm4TlvDq8ikWAM。', 'Voice ID from ElevenLabs, such as 21m00Tcm4TlvDq8ikWAM.', true),
          P('response_format', 'string', '音频格式：mp3、wav 或 opus，默认 mp3。', 'Audio format: mp3, wav or opus. Defaults to mp3.'),
          P('speed', 'number', '语速，1 为原速。', 'Speaking speed. 1 is normal.')
        ],
        response: '（返回 audio/mpeg 或所选格式的音频内容）',
        notes: [
          L('返回的是音频文件内容，不是 JSON，保存下来就是完整的音频。', 'The response is the audio file itself, not JSON. Save it as is.'),
          L('按输入字符数计费。', 'Billed by the number of input characters.')
        ]
      },
      {
        id: 'audio-transcriptions', studio: 'audio',
        title: L('语音转文字', 'Speech to text'),
        desc: L('上传一段音频，识别成文字。', 'Upload audio and get the text back.'),
        group: L('OpenAI 或组合分组，且分组里有启用了语音识别能力的账号。', 'OpenAI or composite groups that include an account with speech-to-text enabled.'),
        spec: buildAudioRequest('transcription', { model: 'scribe_v2', prompt: '', options: audioOptions, asset: clip }), aliases: ['/audio/transcriptions'],
        params: [
          MODEL,
          P('file', 'file', '音频文件，使用 multipart/form-data 上传，支持 mp3、wav、m4a、ogg 等格式。', 'The audio file, sent as multipart/form-data. MP3, WAV, M4A, OGG and more are accepted.', true),
          P('language', 'string', '音频的语言代码，例如 zh、en；不填则自动识别。', 'Language code such as zh or en. Detected automatically when omitted.')
        ],
        response: json({ text: '你好，欢迎来到小小科技。', language_code: 'zh', audio_duration_secs: 2.5, words: [{ text: '你好', start: 0, end: 0.4 }] }),
        notes: [L('按音频时长计费。返回的 text 是完整识别结果，words 是每个词的时间位置。', 'Billed by audio duration. text is the full transcript and words gives the timing of each word.')]
      },
      {
        id: 'audio-music', studio: 'audio',
        title: L('音乐生成', 'Generate music'),
        desc: L('用一段描述生成一首音乐，直接返回音频文件。', 'Describe a track and get an audio file back.'),
        group: L('OpenAI 或组合分组，且分组里有启用了音乐生成能力的账号。', 'OpenAI or composite groups that include an account with music generation enabled.'),
        spec: buildAudioRequest('music', { model: 'music_v2', prompt: '轻快明亮的电子钢琴小曲', options: audioOptions }), aliases: ['/music'],
        params: [
          MODEL,
          P('prompt', 'string', '对音乐的描述：风格、乐器、情绪、节奏等。', 'Describe the music: style, instruments, mood, tempo and so on.', true),
          P('lyrics', 'string', '歌词，每行一句；不填则由模型根据描述创作。', 'Lyrics, one line each. Omit to let the model write them.'),
          P('instrumental', 'boolean', '为 true 时只生成纯音乐，不唱人声。', 'When true, generate an instrumental track with no vocals.')
        ],
        response: '（返回 audio/mpeg 音频内容）',
        notes: [
          L('返回的是音频文件内容，一首通常一到三分钟。', 'The response is the audio file itself. A track usually runs one to three minutes.'),
          L('按次计费，每次生成扣一次费用。', 'Billed per request.')
        ]
      }
    ]
  },
  {
    id: 'other',
    title: L('其他接口', 'Other'),
    endpoints: [
      {
        id: 'models',
        title: L('模型列表', 'List models'),
        desc: L('返回当前密钥可以使用的模型。', 'Returns the models this key can use.'),
        spec: { method: 'GET', path: '/v1/models', auth: 'bearer' }, aliases: ['/models'],
        response: json({ object: 'list', data: [{ id: 'gpt-6', object: 'model' }] })
      },
      {
        id: 'embeddings',
        title: L('文本向量', 'Embeddings'),
        desc: L('把文字转换成向量，用于检索和相似度计算。', 'Turn text into vectors for search and similarity.'),
        group: L('OpenAI 分组。', 'OpenAI groups.'),
        spec: { method: 'POST', path: '/v1/embeddings', auth: 'bearer', json: { model: 'text-embedding-3-small', input: '你好' } }, aliases: ['/embeddings'],
        params: [MODEL, P('input', 'string | array', '一段或多段文字。', 'One or more texts.', true)],
        response: json({ object: 'list', data: [{ object: 'embedding', index: 0, embedding: [0.01, -0.02] }], usage: { prompt_tokens: 2, total_tokens: 2 } })
      }
    ]
  }
]

/** 各工具的最简配置；更完整的版本在控制台「使用密钥」弹窗里 */
export function toolConfigs(origin: string): Array<{ id: string; name: string; desc: Localized; code: string }> {
  return [
    { id: 'claude-code', name: 'Claude Code', desc: L('在终端设置环境变量后运行 claude。', 'Set these variables, then run claude.'), code: `export ANTHROPIC_BASE_URL="${origin}"\nexport ANTHROPIC_AUTH_TOKEN="sk-..."` },
    { id: 'codex', name: 'Codex', desc: L('写入 ~/.codex/config.toml，并在终端设置 API_KEY。', 'Add this to ~/.codex/config.toml and set API_KEY in your shell.'), code: `model_provider = "xiaoxiao"\n\n[model_providers.xiaoxiao]\nname = "xiaoxiao"\nbase_url = "${origin}/v1"\nwire_api = "responses"\nenv_key = "API_KEY"` },
    { id: 'gemini-cli', name: 'Gemini CLI', desc: L('需要 Gemini 分组的密钥。', 'Needs a key from a Gemini group.'), code: `export GOOGLE_GEMINI_BASE_URL="${origin}"\nexport GEMINI_API_KEY="sk-..."` },
    { id: 'openai-sdk', name: 'OpenAI SDK', desc: L('Python 和 Node.js 的官方 SDK 只需改 base_url。', 'For the official Python and Node.js SDKs, change only the base URL.'), code: `from openai import OpenAI\n\nclient = OpenAI(base_url="${origin}/v1", api_key="sk-...")` }
  ]
}

export const ERROR_CODES: Array<{ status: string; desc: Localized }> = [
  { status: '400', desc: L('参数有误。按返回的 message 修改请求。', 'Invalid parameters. Fix the request as described in message.') },
  { status: '401', desc: L('密钥缺失、错误、已停用或已过期。', 'The key is missing, wrong, disabled or expired.') },
  { status: '403', desc: L('余额或额度不足，或分组没有权限使用这个接口。', 'Not enough balance or quota, or the group cannot use this endpoint.') },
  { status: '404', desc: L('分组不支持这个接口，或任务不存在。', 'The group does not support this endpoint, or the task does not exist.') },
  { status: '429', desc: L('请求太频繁，或达到时段限额。有 Retry-After 时按它等待。', 'Too many requests, or a usage window is full. Follow Retry-After when present.') },
  { status: '502 / 503', desc: L('上游出错，或分组里暂时没有可用账号。稍后重试。', 'The upstream failed, or the group has no available account. Try again later.') }
]
