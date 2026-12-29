/** API 文档内置试跑器：构造浏览器同源请求，密钥只在当前页面内存中使用 */

export type PlaygroundEndpointId = 'chat' | 'responses' | 'messages' | 'images'

export interface PlaygroundEndpoint {
  id: PlaygroundEndpointId
  method: 'POST'
  path: string
}

export const PLAYGROUND_ENDPOINTS: PlaygroundEndpoint[] = [
  { id: 'chat', method: 'POST', path: '/v1/chat/completions' },
  { id: 'responses', method: 'POST', path: '/v1/responses' },
  { id: 'messages', method: 'POST', path: '/v1/messages' },
  { id: 'images', method: 'POST', path: '/v1/images/generations' }
]

export interface PlaygroundRequestInput {
  endpoint: PlaygroundEndpointId
  apiKey: string
  model: string
  prompt: string
}

export interface PlaygroundRequest {
  url: string
  method: 'POST'
  headers: Record<string, string>
  body: Record<string, unknown>
}

function trimBase(origin: string): string {
  return origin.replace(/\/+$/, '')
}

export function buildPlaygroundRequest(origin: string, input: PlaygroundRequestInput): PlaygroundRequest {
  const endpoint = PLAYGROUND_ENDPOINTS.find((item) => item.id === input.endpoint) ?? PLAYGROUND_ENDPOINTS[0]
  const prompt = input.prompt
  const model = input.model.trim()
  const apiKey = input.apiKey.trim()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`

  let body: Record<string, unknown>
  switch (endpoint.id) {
    case 'responses':
      body = { model, input: prompt }
      break
    case 'messages':
      headers['anthropic-version'] = '2023-06-01'
      if (apiKey) {
        headers['x-api-key'] = apiKey
        delete headers.Authorization
      }
      body = { model, max_tokens: 1024, messages: [{ role: 'user', content: prompt }] }
      break
    case 'images':
      body = { model, prompt, n: 1 }
      break
    default:
      body = { model, messages: [{ role: 'user', content: prompt }] }
  }

  return {
    url: `${trimBase(origin)}${endpoint.path}`,
    method: 'POST',
    headers,
    body
  }
}
