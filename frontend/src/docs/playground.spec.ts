import { describe, expect, it } from 'vitest'
import { PLAYGROUND_ENDPOINTS, buildPlaygroundRequest } from './playground'

describe('buildPlaygroundRequest', () => {
  it('exposes the four supported endpoints', () => {
    expect(PLAYGROUND_ENDPOINTS.map((item) => item.path)).toEqual([
      '/v1/chat/completions',
      '/v1/responses',
      '/v1/messages',
      '/v1/images/generations'
    ])
  })

  it('builds an OpenAI chat completion request', () => {
    const request = buildPlaygroundRequest('https://example.com/', {
      endpoint: 'chat',
      apiKey: ' sk-test ',
      model: ' gpt-4o ',
      prompt: 'hi'
    })
    expect(request.url).toBe('https://example.com/v1/chat/completions')
    expect(request.headers.Authorization).toBe('Bearer sk-test')
    expect(request.body).toEqual({ model: 'gpt-4o', messages: [{ role: 'user', content: 'hi' }] })
  })

  it('uses anthropic headers for messages endpoint', () => {
    const request = buildPlaygroundRequest('https://example.com', {
      endpoint: 'messages',
      apiKey: 'sk-ant',
      model: 'claude',
      prompt: 'hello'
    })
    expect(request.headers['x-api-key']).toBe('sk-ant')
    expect(request.headers.Authorization).toBeUndefined()
    expect(request.headers['anthropic-version']).toBe('2023-06-01')
    expect(request.body.messages).toEqual([{ role: 'user', content: 'hello' }])
  })

  it('builds responses and images payloads', () => {
    const responses = buildPlaygroundRequest('https://example.com', {
      endpoint: 'responses', apiKey: '', model: 'm', prompt: 'p'
    })
    expect(responses.headers.Authorization).toBeUndefined()
    expect(responses.body).toEqual({ model: 'm', input: 'p' })

    const images = buildPlaygroundRequest('https://example.com', {
      endpoint: 'images', apiKey: 'k', model: 'img', prompt: 'cat'
    })
    expect(images.body).toEqual({ model: 'img', prompt: 'cat', n: 1 })
  })
})
