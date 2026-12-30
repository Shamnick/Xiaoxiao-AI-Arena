import { audioSample } from '../samples'
import { json, L, MODEL, P, PROMPT, type DocSection } from '../types'

const GROK_ONLY = L('Grok 分组，不支持组合分组。', 'Grok groups only. Composite groups are not supported.')
const FORWARDED = L('请求内容原样转发给 xAI，其余参数以 xAI 的文档为准。', 'The request is forwarded to xAI unchanged. See the xAI documentation for other parameters.')

export const AUDIO_SECTION: DocSection = {
  id: 'audio',
  title: L('语音与音乐', 'Audio and music'),
  endpoints: [
    {
      id: 'audio-speech', studio: 'audio', billing: L('按输入字符数计费。', 'Billed by the number of input characters.'),
      title: L('语音合成', 'Text to speech'),
      desc: L('把文字读成语音，直接返回音频文件。', 'Read text aloud and return an audio file.'),
      group: L('OpenAI 或组合分组，且分组里有启用了语音合成能力的账号。', 'OpenAI or composite groups that include an account with text-to-speech enabled.'),
      spec: audioSample('speech', 'eleven_multilingual_v2'), aliases: ['/audio/speech'],
      params: [
        MODEL,
        P('input', 'string', '要朗读的文字。', 'The text to read aloud.', true),
        P('voice', 'string', '音色编号（ElevenLabs voice ID），例如 21m00Tcm4TlvDq8ikWAM。', 'Voice ID from ElevenLabs, such as 21m00Tcm4TlvDq8ikWAM.', true),
        P('response_format', 'string', '音频格式：mp3、wav 或 opus，默认 mp3。', 'Audio format: mp3, wav or opus. Defaults to mp3.'),
        P('speed', 'number', '语速，1 为原速。', 'Speaking speed. 1 is normal.')
      ],
      notes: [L('返回的是音频文件内容，不是 JSON，保存下来就是完整的音频。', 'The response is the audio file itself, not JSON. Save it as is.')]
    },
    {
      id: 'audio-transcriptions', studio: 'audio', billing: L('按音频时长计费。', 'Billed by audio duration.'),
      title: L('语音转文字', 'Speech to text'),
      desc: L('上传一段音频，识别成文字。', 'Upload audio and get the text back.'),
      group: L('OpenAI 或组合分组，且分组里有启用了语音识别能力的账号。', 'OpenAI or composite groups that include an account with speech-to-text enabled.'),
      spec: audioSample('transcription', 'scribe_v2'), aliases: ['/audio/transcriptions'],
      params: [
        MODEL,
        P('file', 'file', '音频文件，使用 multipart/form-data 上传，支持 mp3、wav、m4a、ogg 等格式。', 'The audio file, sent as multipart/form-data. MP3, WAV, M4A, OGG and more are accepted.', true),
        P('language', 'string', '音频的语言代码，例如 zh、en；不填则自动识别。', 'Language code such as zh or en. Detected automatically when omitted.')
      ],
      fields: [
        P('text', 'string', '完整识别结果。', 'The full transcript.'),
        P('words[]', 'array', '每个词的起止时间，单位为秒。', 'When each word starts and ends, in seconds.')
      ],
      response: json({ text: '你好，欢迎来到小小科技。', language_code: 'zh', audio_duration_secs: 2.5, words: [{ text: '你好', start: 0, end: 0.4 }] })
    },
    {
      id: 'audio-music', studio: 'audio', billing: L('按次计费。', 'Billed per request.'),
      title: L('音乐生成', 'Generate music'),
      desc: L('用一段描述生成一首音乐，直接返回音频文件。', 'Describe a track and get an audio file back.'),
      group: L('OpenAI 或组合分组，且分组里有启用了音乐生成能力的账号。', 'OpenAI or composite groups that include an account with music generation enabled.'),
      spec: audioSample('music', 'music_v2'), aliases: ['/music'],
      params: [
        MODEL,
        { ...PROMPT, desc: L('对音乐的描述：风格、乐器、情绪、节奏等。', 'Describe the music: style, instruments, mood, tempo and so on.') },
        P('lyrics', 'string', '歌词，每行一句；不填则由模型根据描述创作。', 'Lyrics, one line each. Omit to let the model write them.'),
        P('instrumental', 'boolean', '为 true 时只生成纯音乐，不唱人声。', 'When true, generate an instrumental track with no vocals.')
      ],
      notes: [L('返回的是音频文件内容，不是 JSON。', 'The response is the audio file itself, not JSON.')]
    },
    {
      id: 'grok-tts', group: GROK_ONLY,
      title: L('Grok 语音合成', 'Grok text to speech'),
      desc: L('xAI 的语音合成接口，返回音频文件。', 'The xAI text-to-speech endpoint. Returns an audio file.'),
      spec: { method: 'POST', path: '/v1/tts', auth: 'bearer', json: { text: '你好，欢迎来到小小科技。', language: 'zh' } }, aliases: ['/tts'],
      params: [
        P('text', 'string', '要朗读的文字。', 'The text to read aloud.', true),
        P('language', 'string', '文字的语言代码，例如 zh、en。', 'Language code of the text, such as zh or en.')
      ],
      related: [
        { method: 'GET', path: '/v1/custom-voices', desc: L('列出自定义音色', 'List custom voices') },
        { method: 'POST', path: '/v1/custom-voices', desc: L('创建自定义音色', 'Create a custom voice') },
        { method: 'GET', path: '/v1/custom-voices/{voice_id}', desc: L('查看音色', 'Get a voice') },
        { method: 'GET', path: '/v1/custom-voices/{voice_id}/audio', desc: L('下载音色的样本音频', 'Download the voice sample') },
        { method: 'PATCH', path: '/v1/custom-voices/{voice_id}', desc: L('修改音色', 'Update a voice') },
        { method: 'DELETE', path: '/v1/custom-voices/{voice_id}', desc: L('删除音色', 'Delete a voice') }
      ],
      notes: [FORWARDED]
    },
    {
      id: 'grok-stt', group: GROK_ONLY,
      title: L('Grok 语音转文字', 'Grok speech to text'),
      desc: L('xAI 的语音识别接口，上传音频文件。', 'The xAI speech recognition endpoint. Upload an audio file.'),
      spec: { method: 'POST', path: '/v1/stt', auth: 'bearer', form: [['file', { name: 'speech.mp3', dataUrl: '' }]] }, aliases: ['/stt'],
      params: [P('file', 'file', '音频文件，使用 multipart/form-data 上传。', 'The audio file, sent as multipart/form-data.', true)],
      notes: [FORWARDED]
    },
    {
      id: 'grok-realtime', group: GROK_ONLY,
      title: L('Grok 实时语音', 'Grok realtime voice'),
      desc: L('用 WebSocket 边说边听。连接后收发的消息原样转发给 xAI。', 'Speak and listen over a WebSocket. Messages are passed to and from xAI unchanged.'),
      spec: { method: 'GET', path: '/v1/realtime?model=grok-voice-latest', auth: 'bearer' }, aliases: ['/realtime'],
      params: [P('model', 'string', '写在网址里，默认 grok-voice-latest。', 'Set in the URL. Defaults to grok-voice-latest.')],
      notes: [
        L('必须用 WebSocket 客户端连接（wss://），右侧代码只说明地址和请求头，直接运行不会成功。', 'Connect with a WebSocket client (wss://). The code here only shows the address and headers, so running it as is will fail.'),
        L('浏览器的 WebSocket 不能设置请求头，请从自己的服务器连接，不要把密钥放进网页。', 'Browsers cannot set headers on a WebSocket. Connect from your own server and keep the key out of web pages.')
      ]
    }
  ]
}
