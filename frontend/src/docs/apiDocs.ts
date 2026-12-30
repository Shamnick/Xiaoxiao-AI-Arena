import { ACCOUNT_SECTION, SEARCH_SECTION } from './sections/account'
import { AUDIO_SECTION } from './sections/audio'
import { IMAGE_SECTION } from './sections/image'
import { TEXT_SECTION } from './sections/text'
import { VIDEO_SECTION } from './sections/video'
import { L, type DocEndpoint, type DocSection, type Localized } from './types'

export type { DocEndpoint, DocParam, DocSection, Localized } from './types'

export const DOC_SECTIONS: DocSection[] = [TEXT_SECTION, IMAGE_SECTION, VIDEO_SECTION, AUDIO_SECTION, SEARCH_SECTION, ACCOUNT_SECTION]

const ENDPOINTS = new Map(DOC_SECTIONS.flatMap((section) => section.endpoints.map((item) => [item.id, item] as const)))
export const findEndpoint = (id: string): DocEndpoint | undefined => ENDPOINTS.get(id)

/** 显示用的路径：去掉查询参数和转义 */
export const displayPath = (path: string): string => decodeURIComponent(path).split('?')[0]

/** 所有接口都遵守的约定 */
export const CONVENTIONS: Array<{ id: string; title: Localized; rows: Array<{ term: string | Localized; desc: Localized }> }> = [
  {
    id: 'auth', title: L('密钥放在哪里', 'Where to put the key'),
    rows: [
      { term: 'Authorization: Bearer sk-…', desc: L('OpenAI 格式的工具和大多数接口。', 'OpenAI-style tools and most endpoints.') },
      { term: 'x-api-key: sk-…', desc: L('Anthropic 格式的工具。', 'Anthropic-style tools.') },
      { term: 'x-goog-api-key: sk-…', desc: L('Gemini 格式的工具。', 'Gemini-style tools.') },
      { term: '?api_key=…', desc: L('/v1 接口不接受写在网址里的密钥，会返回 400。', 'The /v1 endpoints reject keys in the URL with a 400.') }
    ]
  },
  {
    id: 'streaming', title: L('流式返回怎样算结束', 'How a stream ends'),
    rows: [
      { term: 'Chat Completions', desc: L('最后一行是 data: [DONE]。', 'The last line is data: [DONE].') },
      { term: 'Responses', desc: L('收到 response.completed 事件。', 'A response.completed event.') },
      { term: 'Messages', desc: L('收到 message_stop 事件。', 'A message_stop event.') },
      { term: 'Gemini', desc: L('没有结束标记，连接关闭就是结束。', 'No marker. The connection closes.') }
    ]
  },
  {
    id: 'limits', title: L('大小和重试', 'Size and retries'),
    rows: [
      { term: L('请求大小', 'Request size'), desc: L('默认最大 256 MB，文本向量等纯文本接口为 32 MB，超出返回 413。管理员可以调整。', '256 MB by default, or 32 MB for text-only endpoints such as embeddings. Larger requests get a 413. Administrators can change this.') },
      { term: 'Retry-After', desc: L('返回 429 时，如果带有这个响应头，按里面的秒数等待后再试。', 'When a 429 includes this header, wait that many seconds before trying again.') }
    ]
  }
]

/** 各工具的最简配置；更完整的版本在控制台「使用密钥」弹窗里 */
export function toolConfigs(origin: string): Array<{ id: string; name: string; desc: Localized; code: string }> {
  return [
    { id: 'claude-code', name: 'Claude Code', desc: L('在终端设置环境变量后运行 claude。', 'Set these variables, then run claude.'), code: `export ANTHROPIC_BASE_URL="${origin}"\nexport ANTHROPIC_AUTH_TOKEN="sk-..."` },
    { id: 'codex', name: 'Codex', desc: L('写入 ~/.codex/config.toml，并在终端设置 API_KEY。', 'Add this to ~/.codex/config.toml and set API_KEY in your shell.'), code: `model_provider = "xiaoxiao"\n\n[model_providers.xiaoxiao]\nname = "xiaoxiao"\nbase_url = "${origin}/v1"\nwire_api = "responses"\nenv_key = "API_KEY"` },
    { id: 'gemini-cli', name: 'Gemini CLI', desc: L('需要 Gemini 分组的密钥。', 'Needs a key from a Gemini group.'), code: `export GOOGLE_GEMINI_BASE_URL="${origin}"\nexport GEMINI_API_KEY="sk-..."` },
    { id: 'openai-sdk', name: 'OpenAI SDK', desc: L('Python 和 Node.js 的官方 SDK 只需改地址，地址带 /v1。', 'For the official Python and Node.js SDKs, change only the base URL. Include /v1.'), code: `from openai import OpenAI\n\nclient = OpenAI(base_url="${origin}/v1", api_key="sk-...")` },
    { id: 'anthropic-sdk', name: 'Anthropic SDK', desc: L('地址不带 /v1，SDK 会自己加上。', 'Leave out /v1. The SDK adds it.'), code: `from anthropic import Anthropic\n\nclient = Anthropic(base_url="${origin}", api_key="sk-...")` },
    { id: 'google-sdk', name: 'Google GenAI SDK', desc: L('地址不带 /v1beta，需要能使用 Gemini 模型的密钥。', 'Leave out /v1beta. Needs a key that can use Gemini models.'), code: `from google import genai\nfrom google.genai import types\n\nclient = genai.Client(\n    api_key="sk-...",\n    http_options=types.HttpOptions(base_url="${origin}"),\n)` }
  ]
}

export const ERROR_CODES: Array<{ status: string; codes?: string[]; desc: Localized }> = [
  { status: '400', codes: ['invalid_request_error'], desc: L('参数有误。按返回的 message 修改请求。', 'Invalid parameters. Fix the request as described in message.') },
  { status: '401', codes: ['API_KEY_REQUIRED', 'INVALID_API_KEY', 'API_KEY_DISABLED', 'USER_INACTIVE'], desc: L('没有带密钥、密钥错误，或密钥、账户已停用。', 'The key is missing or wrong, or the key or account is disabled.') },
  { status: '403', codes: ['API_KEY_EXPIRED', 'INSUFFICIENT_BALANCE', 'SUBSCRIPTION_NOT_FOUND', 'GROUP_NOT_ALLOWED', 'ACCESS_DENIED'], desc: L('密钥已过期、余额不足、没有有效订阅，或分组没有权限使用这个接口。', 'The key has expired, the balance is empty, there is no active subscription, or the group cannot use this endpoint.') },
  { status: '404', codes: ['not_found_error'], desc: L('分组不支持这个接口或模型，或任务不存在。', 'The group does not support this endpoint or model, or the task does not exist.') },
  { status: '413', desc: L('请求太大。压缩图片或音频后再试。', 'The request is too large. Compress images or audio and try again.') },
  { status: '429', codes: ['API_KEY_QUOTA_EXHAUSTED', 'insufficient_quota', 'rate_limit_exceeded'], desc: L('密钥额度用完、达到时段限额，或请求太频繁。有 Retry-After 时按它等待。', 'The key quota is used up, a usage window is full, or requests are too frequent. Follow Retry-After when present.') },
  { status: '502 / 503', desc: L('上游出错，或分组里暂时没有可用账号。稍后重试。', 'The upstream failed, or the group has no available account. Try again later.') }
]
