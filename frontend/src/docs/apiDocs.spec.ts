import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { modelMode } from '@/studio/capabilities'
import { DOC_SECTIONS, displayPath, findEndpoint } from './apiDocs'
import { familyFor, MODEL_CATEGORIES } from './modelFamilies'
import { modelUses } from './modelUses'
import { imageSample, localizeResponse, localizeSpec, protocolForDoc, videoSample } from './samples'
import type { VideoProtocol } from '@/studio/types'

const endpoints = DOC_SECTIONS.flatMap(({ endpoints: items }) => items)

/** 参数名各写各的（:id、{task_id}、TASK_ID、具体模型名），比较时都换成 * */
const normalize = (path: string) => displayPath(path)
  .replace(/\/models\/[^/]+:(\w+)$/, '/models/*')
  .replace(/\/responses\/\w+$/, '/responses/*')
  .replace(/:[a-z_A-Z]+|\{[a-z_]+\}|TASK_ID|REQUEST_ID|\*\w+/g, '*')

/** 给特定客户端内部使用的接口，不对外说明 */
const INTERNAL = [
  '/v1/live', '/v1/live/*', '/v1/files', '/v1/files/*', '/v1/alpha/search',
  '/v1/videos/generations/*', '/v1/videos/edits/*', '/v1/videos/extensions/*',
  '/v1/videos/generations/*/content', '/v1/videos/edits/*/content', '/v1/videos/extensions/*/content'
]

function gatewayRoutes(): string[] {
  const source = readFileSync(resolve(process.cwd(), '../backend/internal/server/routes/gateway.go'), 'utf8')
  const prefixes: Record<string, string> = { gateway: '/v1', gemini: '/v1beta' }
  return [...source.matchAll(/\b(gateway|gemini)\.(GET|POST|PATCH|DELETE)\("([^"]+)"/g)]
    .map(([, group, method, path]) => `${method} ${normalize(prefixes[group] + path)}`)
}

describe('api docs', () => {
  it('uses unique anchors and complete translations', () => {
    const ids = [...DOC_SECTIONS.map(({ id }) => id), ...endpoints.map(({ id }) => id)]
    expect(new Set(ids).size).toBe(ids.length)
    const untranslated: string[] = []
    const walk = (value: unknown, path: string) => {
      if (!value || typeof value !== 'object') return
      const record = value as Record<string, unknown>
      if (typeof record.zh === 'string' && (!record.en || /[\u4e00-\u9fff]/.test(String(record.en)))) untranslated.push(`${path}: ${record.zh}`)
      for (const [key, item] of Object.entries(record)) walk(item, `${path}.${key}`)
    }
    walk(DOC_SECTIONS, 'docs')
    walk(MODEL_CATEGORIES, 'families')
    expect(untranslated).toEqual([])
  })

  it('shows English samples without Chinese text', () => {
    for (const { id, spec, response } of endpoints) {
      const text = JSON.stringify(localizeSpec(spec, 'en')) + (response ? localizeResponse(response, 'en') : '')
      expect(text, id).not.toMatch(/[\u4e00-\u9fff]/)
    }
  })

  it('covers every public gateway route', () => {
    const documented = new Set(endpoints.flatMap(({ spec, related = [] }) => [`${spec.method} ${normalize(spec.path)}`, ...related.map(({ method, path }) => `${method} ${normalize(path)}`)]))
    const routes = gatewayRoutes()
    expect(routes.length).toBeGreaterThan(50)
    const missing = routes.filter((route) => !documented.has(route) && !INTERNAL.includes(route.split(' ')[1]))
    expect([...new Set(missing)]).toEqual([])
  })

  it('only documents routes the gateway serves', () => {
    const routes = new Set(gatewayRoutes())
    const unknown = endpoints
      .flatMap(({ spec, related = [] }) => [spec, ...related])
      .map(({ method, path }) => `${method} ${normalize(path)}`)
      .filter((route) => !routes.has(route) && !route.includes('/api/v3/') && !route.startsWith('POST /v1beta/models/*'))
    expect(unknown).toEqual([])
  })
})

describe('model families', () => {
  const families = MODEL_CATEGORIES.flatMap(({ id, families: items }) => items.map((family) => ({ category: id, family })))

  it.each(families.filter(({ family }) => family.sample).map(({ category, family }) => [family.sample, category, family] as const))('recognises %s', (sample, category, family) => {
    expect(familyFor(sample)?.id).toBe(family.id)
    if (['image', 'video'].includes(category)) expect(modelMode(sample)).toBe(category)
    expect(modelUses(sample).length).toBeGreaterThan(0)
  })

  it('links only to documented endpoints', () => {
    for (const { family } of families) for (const id of family.docs) expect(findEndpoint(id), `${family.id} → ${id}`).toBeDefined()
  })

  it('builds a request for every video family, format and way of making it', () => {
    for (const { family } of families.filter(({ category }) => category === 'video')) {
      for (const protocol of family.docs.map(protocolForDoc).filter(Boolean)) {
        const spec = videoSample(protocol as VideoProtocol, family.sample)
        expect(spec.json?.model, family.id).toBe(family.sample)
      }
    }
    expect(videoSample('openai-video', 'doubao-seedance-2.5', 'edit').json?.metadata).toMatchObject({ omni_reference_task_type: 'edit' })
    expect(imageSample('images', 'gpt-image-2').path).toBe('/v1/images/generations')
  })
})

describe('modelUses', () => {
  const docs = (model: string, platforms?: string[]) => modelUses(model, platforms).map(({ doc }) => doc)

  it('puts the native format first', () => {
    expect(docs('claude-opus-5', ['composite'])).toEqual(['messages', 'chat-completions', 'responses'])
    expect(docs('gpt-6', ['openai'])).toEqual(['responses', 'chat-completions'])
    expect(docs('gemini-3.5-flash', ['gemini'])[0]).toBe('gemini')
  })

  it('follows the platform of the group that offers the model', () => {
    expect(docs('grok-imagine-video', ['grok'])).toEqual(['video-grok'])
    expect(docs('gpt-image-2', ['anthropic'])).toEqual([])
    expect(docs('qwen-image-3.0', ['composite'])).toEqual(['image-generations'])
  })

  it('handles names it does not know and models without a chat mode', () => {
    expect(docs('my-private-model')).toEqual(expect.arrayContaining(['chat-completions', 'responses', 'messages']))
    expect(modelUses('text-embedding-3-large')[0]).toMatchObject({ doc: 'embeddings', spec: { json: { model: 'text-embedding-3-large' } } })
    expect(docs('jev-latest')).toEqual(['systemone'])
    expect(docs('grok-voice-latest')).toContain('grok-realtime')
    expect(docs('text-moderation-latest')).toEqual([])
  })
})
