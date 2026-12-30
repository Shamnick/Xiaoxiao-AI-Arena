import { textSample } from '../samples'
import { BY_TOKEN, json, L, MODEL, P, STREAM, type DocSection } from '../types'

const TEMPERATURE = P('temperature', 'number', '随机程度，数值越大越发散。部分推理模型不接受。', 'Randomness. Higher is more varied. Some reasoning models reject it.')

export const TEXT_SECTION: DocSection = {
  id: 'text',
  title: L('文本对话', 'Text'),
  intro: L('四种格式都能调用文本模型，网关会自动转换。选工具或 SDK 支持的那一种就行。', 'All four formats reach text models and the gateway converts between them. Use the one your tool or SDK speaks.'),
  endpoints: [
    {
      id: 'chat-completions', studio: 'text', billing: BY_TOKEN,
      title: L('Chat Completions', 'Chat Completions'),
      desc: L('OpenAI 对话格式，兼容的工具最多。', 'The OpenAI chat format, supported by most tools.'),
      spec: textSample('chat', 'gpt-6'), aliases: ['/chat/completions'],
      params: [
        MODEL,
        P('messages', 'array', '对话内容，每项有 role（system、user、assistant、tool）和 content。带图片时 content 改为数组，图片写成 {"type":"image_url","image_url":{"url":"…"}}，可以用网址或 data URL。', 'The conversation. Each item has a role (system, user, assistant, tool) and content. To send images, make content an array and add {"type":"image_url","image_url":{"url":"…"}} with a URL or data URL.', true),
        STREAM,
        P('stream_options', 'object', '流式返回时传 {"include_usage": true}，最后一段会带上用量。', 'With streaming, pass {"include_usage": true} to get usage in the last chunk.'),
        P('max_tokens', 'integer', '回复的最大长度。', 'Maximum length of the reply.'),
        TEMPERATURE,
        P('tools', 'array', '可以调用的函数，格式为 {"type":"function","function":{…}}。', 'Functions the model may call, as {"type":"function","function":{…}}.'),
        P('tool_choice', 'string | object', '是否必须调用工具：auto、none、required，或指定某个函数。', 'Whether tools must be called: auto, none, required, or one named function.'),
        P('response_format', 'object', '要求输出 JSON，例如 {"type":"json_object"}，取决于模型。', 'Ask for JSON output, such as {"type":"json_object"}, if the model supports it.')
      ],
      fields: [
        P('choices[].message.content', 'string', '回复内容。', 'The reply.'),
        P('choices[].message.tool_calls', 'array', '模型要调用的函数。', 'Functions the model wants to call.'),
        P('choices[].finish_reason', 'string', '结束原因：stop、length、tool_calls。', 'Why it stopped: stop, length or tool_calls.'),
        P('usage', 'object', '本次用量：prompt_tokens、completion_tokens、total_tokens。', 'Usage: prompt_tokens, completion_tokens and total_tokens.')
      ],
      response: json({ id: 'chatcmpl-…', object: 'chat.completion', choices: [{ index: 0, message: { role: 'assistant', content: '…' }, finish_reason: 'stop' }], usage: { prompt_tokens: 12, completion_tokens: 20, total_tokens: 32 } }),
      notes: [L('流式返回时，每段内容在 choices[0].delta.content，最后一行是 data: [DONE]。', 'When streaming, each piece is in choices[0].delta.content and the last line is data: [DONE].')]
    },
    {
      id: 'responses', studio: 'text', billing: BY_TOKEN,
      title: L('Responses', 'Responses'),
      desc: L('OpenAI 新格式，Codex 使用这个接口。', 'The newer OpenAI format, used by Codex.'),
      spec: textSample('responses', 'gpt-6'), aliases: ['/responses', '/backend-api/codex/responses'],
      params: [
        MODEL,
        P('input', 'string | array', '一段文字，或多轮消息。图片写成 {"type":"input_image","image_url":"…"}。', 'Plain text or a list of messages. Images use {"type":"input_image","image_url":"…"}.', true),
        P('instructions', 'string', '系统提示词。', 'System prompt.'),
        P('max_output_tokens', 'integer', '回复的最大长度。', 'Maximum length of the reply.'),
        P('reasoning', 'object', '推理强度，例如 {"effort":"high"}，取决于模型。', 'Reasoning effort, such as {"effort":"high"}, if the model supports it.'),
        P('tools', 'array', '函数或内置工具，例如 web_search、image_generation。', 'Functions or built-in tools such as web_search and image_generation.'),
        STREAM
      ],
      fields: [
        P('output[]', 'array', '依次为推理、消息和工具调用，文字在 output[].content[].text。', 'Reasoning, messages and tool calls in order. Text is in output[].content[].text.'),
        P('status', 'string', 'completed 表示正常结束，incomplete 表示被截断。', 'completed when finished, incomplete when cut short.'),
        P('usage', 'object', '本次用量：input_tokens、output_tokens。', 'Usage: input_tokens and output_tokens.')
      ],
      response: json({ id: 'resp_…', object: 'response', status: 'completed', output: [{ type: 'message', role: 'assistant', content: [{ type: 'output_text', text: '…' }] }], usage: { input_tokens: 12, output_tokens: 20 } }),
      related: [
        { method: 'POST', path: '/v1/responses/input_tokens', desc: L('只计算输入长度，不生成内容', 'Count input tokens without generating') },
        { method: 'POST', path: '/v1/responses/compact', desc: L('压缩较长的对话，Codex 会自动调用', 'Compact a long conversation. Codex calls it for you') },
        { method: 'GET', path: '/v1/responses', desc: L('WebSocket 连接，请求内容放在消息里发送', 'WebSocket connection. Send the request body as a message') }
      ],
      notes: [L('流式返回时，文字在 response.output_text.delta 事件里，response.completed 表示结束并带有用量。', 'When streaming, text arrives in response.output_text.delta events. response.completed ends the stream and carries usage.')]
    },
    {
      id: 'messages', studio: 'text', billing: BY_TOKEN,
      title: L('Messages', 'Messages'),
      desc: L('Anthropic 格式，Claude Code 使用这个接口。', 'The Anthropic format, used by Claude Code.'),
      group: L('OpenAI 分组需要管理员开启「允许 /v1/messages 调度」，其他分组可以直接使用。', 'OpenAI groups need an administrator to allow /v1/messages dispatch. Other groups work as they are.'),
      spec: textSample('messages', 'claude-sonnet-4-5'),
      params: [
        MODEL,
        P('max_tokens', 'integer', '回复的最大长度，这个格式必须填写。', 'Maximum length of the reply. Required by this format.', true),
        P('messages', 'array', '对话内容。图片写成 {"type":"image","source":{"type":"base64","media_type":"image/png","data":"…"}}。', 'The conversation. Images use {"type":"image","source":{"type":"base64","media_type":"image/png","data":"…"}}.', true),
        P('system', 'string | array', '系统提示词，单独填写，不放进 messages。', 'System prompt. Set it here rather than in messages.'),
        P('tools', 'array', '可以调用的工具，每项有 name、description 和 input_schema。', 'Tools the model may call, each with name, description and input_schema.'),
        P('thinking', 'object', '扩展思考，例如 {"type":"enabled","budget_tokens":4096}，取决于模型。', 'Extended thinking, such as {"type":"enabled","budget_tokens":4096}, if the model supports it.'),
        P('cache_control', 'object', '写在内容块上，标记可以缓存的前缀：{"type":"ephemeral"}。', 'Set on a content block to mark a cacheable prefix: {"type":"ephemeral"}.'),
        STREAM
      ],
      fields: [
        P('content[]', 'array', '回复内容，type 为 text、thinking 或 tool_use。', 'The reply, with type text, thinking or tool_use.'),
        P('stop_reason', 'string', '结束原因：end_turn、max_tokens、tool_use。', 'Why it stopped: end_turn, max_tokens or tool_use.'),
        P('usage', 'object', '本次用量，缓存读写分别在 cache_read_input_tokens 和 cache_creation_input_tokens。', 'Usage. Cache reads and writes are in cache_read_input_tokens and cache_creation_input_tokens.')
      ],
      response: json({ id: 'msg_…', type: 'message', role: 'assistant', content: [{ type: 'text', text: '…' }], stop_reason: 'end_turn', usage: { input_tokens: 12, output_tokens: 20 } }),
      notes: [L('流式返回时，文字在 content_block_delta 事件里，message_stop 表示结束。', 'When streaming, text arrives in content_block_delta events and message_stop ends the stream.')]
    },
    {
      id: 'count-tokens',
      title: L('计算 Token 数量', 'Count tokens'),
      desc: L('发送前估算输入长度，请求内容与 Messages 相同，不需要 max_tokens。', 'Estimate input length before sending. Takes the same body as Messages, without max_tokens.'),
      spec: { method: 'POST', path: '/v1/messages/count_tokens', auth: 'anthropic', json: { model: 'claude-sonnet-4-5', messages: [{ role: 'user', content: '用一句话介绍你自己' }] } },
      aliases: ['/messages/count_tokens'],
      params: [MODEL, P('messages', 'array', '与 Messages 接口相同。', 'Same as the Messages endpoint.', true)],
      response: json({ input_tokens: 14 }),
      notes: [L('Grok 分组由网关估算，结果可能与实际用量略有差别。', 'For Grok groups the gateway estimates the count, so it can differ slightly from actual usage.')]
    },
    {
      id: 'gemini', studio: 'text', billing: BY_TOKEN,
      title: L('Gemini 原生接口', 'Gemini native'),
      desc: L('Google 格式，Gemini CLI 和 Google SDK 使用。模型名写在路径里。', 'The Google format, used by Gemini CLI and the Google SDKs. The model name goes in the path.'),
      group: L('密钥需要属于 Gemini 分组，或包含 Gemini 模型的组合分组。', 'The key must belong to a Gemini group, or a composite group that includes Gemini models.'),
      spec: textSample('gemini', 'gemini-3.5-flash'),
      params: [
        P('contents', 'array', '对话内容，role 为 user 或 model。图片写成 {"inlineData":{"mimeType":"image/png","data":"…"}}。', 'The conversation, with role user or model. Images use {"inlineData":{"mimeType":"image/png","data":"…"}}.', true),
        P('systemInstruction', 'object', '系统提示词。', 'System prompt.'),
        P('generationConfig', 'object', '生成参数，例如 maxOutputTokens、temperature。', 'Generation settings such as maxOutputTokens and temperature.'),
        P('tools', 'array', '函数声明，写在 functionDeclarations 里。', 'Function declarations, in functionDeclarations.'),
        P('cachedContent', 'string', '使用已创建的上下文缓存，见下一节。', 'Use a context cache you created. See the next section.')
      ],
      fields: [
        P('candidates[].content.parts[].text', 'string', '回复内容。', 'The reply.'),
        P('usageMetadata', 'object', '本次用量：promptTokenCount、candidatesTokenCount。', 'Usage: promptTokenCount and candidatesTokenCount.')
      ],
      response: json({ candidates: [{ content: { role: 'model', parts: [{ text: '…' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 20 } }),
      related: [
        { method: 'POST', path: '/v1beta/models/{model}:streamGenerateContent?alt=sse', desc: L('逐段返回', 'Stream the reply') },
        { method: 'POST', path: '/v1beta/models/{model}:countTokens', desc: L('计算输入长度', 'Count input tokens') },
        { method: 'POST', path: '/v1beta/interactions', desc: L('Google Interactions 格式，模型写在 model 里', 'The Google Interactions format, with the model set in model') },
        { method: 'GET', path: '/v1beta/models', desc: L('列出可用模型', 'List available models') },
        { method: 'GET', path: '/v1beta/models/{model}', desc: L('查看单个模型', 'Get one model') }
      ],
      notes: [L('Gemini 原生接口的流没有 [DONE] 标记，连接关闭就是结束。', 'The native Gemini stream has no [DONE] marker. It ends when the connection closes.')]
    },
    {
      id: 'gemini-cache',
      title: L('Gemini 上下文缓存', 'Gemini context caching'),
      desc: L('把长文档存成缓存，后续请求用 cachedContent 引用，不必每次重新发送。', 'Store a long document once, then refer to it with cachedContent instead of sending it each time.'),
      group: L('Gemini 分组，或包含 Gemini 模型的组合分组。', 'Gemini groups, or composite groups that include Gemini models.'),
      spec: { method: 'POST', path: '/v1beta/cachedContents', auth: 'google', json: { model: 'models/gemini-3.5-flash', contents: [{ role: 'user', parts: [{ text: '需要反复引用的长文档' }] }], ttl: '3600s' } },
      params: [
        P('model', 'string', '以后使用这份缓存的模型，必须与请求的模型一致。', 'The model that will use this cache. Later requests must use the same one.', true),
        P('contents', 'array', '要缓存的内容。', 'What to cache.', true),
        P('ttl', 'string', '保存多久，单位为秒，例如 3600s。也可以用 expireTime 指定到期时间。', 'How long to keep it, in seconds, such as 3600s. Or set an exact expireTime.'),
        P('displayName', 'string', '便于辨认的名称。', 'A name to recognise it by.')
      ],
      response: json({ name: 'cachedContents/…', model: 'models/gemini-3.5-flash', expireTime: '2026-12-30T12:00:00Z', usageMetadata: { totalTokenCount: 32000 } }),
      related: [
        { method: 'GET', path: '/v1beta/cachedContents', desc: L('列出缓存', 'List caches') },
        { method: 'GET', path: '/v1beta/cachedContents/{id}', desc: L('查看一份缓存', 'Get one cache') },
        { method: 'PATCH', path: '/v1beta/cachedContents/{id}', desc: L('修改到期时间', 'Change when it expires') },
        { method: 'DELETE', path: '/v1beta/cachedContents/{id}', desc: L('删除缓存', 'Delete a cache') }
      ]
    },
    {
      id: 'embeddings', billing: BY_TOKEN,
      title: L('文本向量', 'Embeddings'),
      desc: L('把文字转换成向量，用于检索和相似度计算。', 'Turn text into vectors for search and similarity.'),
      group: L('OpenAI 分组，或路由到 OpenAI 的组合分组。', 'OpenAI groups, or composite groups that route to OpenAI.'),
      spec: { method: 'POST', path: '/v1/embeddings', auth: 'bearer', json: { model: 'text-embedding-3-small', input: '你好' } }, aliases: ['/embeddings'],
      params: [
        MODEL,
        P('input', 'string | array', '一段或多段文字。', 'One or more texts.', true),
        P('dimensions', 'integer', '向量长度，取决于模型。', 'Vector length, if the model supports it.')
      ],
      response: json({ object: 'list', data: [{ object: 'embedding', index: 0, embedding: [0.01, -0.02] }], usage: { prompt_tokens: 2, total_tokens: 2 } })
    },
    {
      id: 'systemone', billing: BY_TOKEN,
      title: L('System One 判断', 'System One judgements'),
      desc: L('让 Jev 模型对一段内容回答一组问题，返回结构化的判断结果，不生成对话。', 'Ask a Jev model a set of questions about some content and get structured judgements back instead of chat.'),
      group: L('TypeSafe 或 Ollama Cloud 分组，或路由到它们的组合分组。', 'TypeSafe or Ollama Cloud groups, or composite groups that route to them.'),
      spec: { method: 'POST', path: '/v1/systemone', auth: 'bearer', json: { model: 'jev-latest', state: '需要判断的内容', questions: { safety: { type: 'noul', instructions: '判断这段内容是否不安全' } } } },
      params: [
        MODEL,
        P('state', 'string | object | array', '要判断的内容。', 'The content to judge.', true),
        P('questions', 'object', '问题列表，键是自定义编号。', 'Questions keyed by an ID of your choice.', true),
        P('questions.*.type', 'string', 'noul（是否）、choice（多选一）或 score（打分）。', 'noul (yes or no), choice (pick one) or score (rate).', true),
        P('questions.*.instructions', 'string', '判断要求。', 'What to judge.'),
        P('questions.*.criteria', 'object | array', 'choice 用对象写出每个选项的含义，score 用数组写出每一档的标准，这两种都必须填写。', 'For choice, an object describing each option. For score, an array describing each level. Required for both.')
      ],
      notes: [L('不支持 stream，也不能用于对话工具。', 'Streaming is not supported, and chat tools cannot use it.')]
    }
  ]
}
