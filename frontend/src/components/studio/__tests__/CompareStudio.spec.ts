import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { listModels, streamText, getModelPlaza } = vi.hoisted(() => ({ listModels: vi.fn(), streamText: vi.fn(), getModelPlaza: vi.fn() }))
vi.mock('@/studio/client', async (load) => ({ ...(await load<typeof import('@/studio/client')>()), listModels, streamText }))
vi.mock('@/api/modelPlaza', () => ({ getModelPlaza }))
vi.mock('vue-router', () => ({ useRoute: () => ({ fullPath: '/studio?mode=compare' }) }))
vi.mock('vue-i18n', async (load) => ({
  ...(await load<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key) })
}))
vi.mock('@/composables/useClipboard', () => ({ useClipboard: () => ({ copyToClipboard: vi.fn() }) }))

import CompareStudio from '../CompareStudio.vue'

const keys = [
  { id: 1, name: 'A', key: 'sk-a', group: { id: 10, name: 'OpenAI', platform: 'openai' } },
  { id: 2, name: 'B', key: 'sk-b', group: { id: 20, name: 'Claude', platform: 'anthropic' } }
]
async function open(overrides = {}) {
  const wrapper = mount(CompareStudio, {
    props: { userId: 1, keys, keyId: 1, loadingKeys: false, keysError: false, options: { system: '', temperature: null, maxTokens: null }, ...overrides } as never,
    global: { stubs: { Select: true, Icon: true, StudioParams: true, RouterLink: true } }
  })
  await flushPromises()
  return wrapper
}

describe('CompareStudio', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    getModelPlaza.mockRejectedValue(new Error('disabled'))
    listModels.mockImplementation(async (key: string) => (key === 'sk-a' ? ['gpt-x', 'gpt-image-1'] : ['claude-x']))
  })

  it('starts with two vendors and sends the same question to both', async () => {
    streamText.mockImplementation(async (_protocol, _spec, key, onDelta) => {
      onDelta({ text: `from ${key}` })
      onDelta({ usage: { input: 5, output: 7 } })
    })
    const wrapper = await open()
    await wrapper.find('textarea').setValue('hello')
    await wrapper.find('form').trigger('submit')
    await flushPromises()

    expect(streamText.mock.calls.map(([protocol, spec, key]) => [protocol, spec.json.model, key])).toEqual([
      ['chat', 'gpt-x', 'sk-a'],
      ['messages', 'claude-x', 'sk-b']
    ])
    const lanes = wrapper.findAll('[data-test="compare-lane"]')
    expect(lanes[0].text()).toContain('from sk-a')
    expect(lanes[1].text()).toContain('from sk-b')
    expect(lanes[0].text()).toContain('5 / 7')
  })

  it('keeps one failed model from affecting the others', async () => {
    streamText.mockImplementation(async (_protocol, _spec, key, onDelta) => {
      if (key === 'sk-a') throw new Error('boom')
      onDelta({ text: 'fine' })
    })
    const wrapper = await open()
    await wrapper.find('textarea').setValue('hello')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    const lanes = wrapper.findAll('[data-test="compare-lane"]')
    expect(lanes[0].text()).toContain('boom')
    expect(lanes[1].text()).toContain('fine')
  })

  it('blocks sending without a login', async () => {
    const wrapper = await open({ userId: null, keys: [] })
    await wrapper.find('textarea').setValue('hello')
    expect(wrapper.find('button[type="submit"]').attributes('disabled')).toBeDefined()
    await wrapper.find('form').trigger('submit')
    expect(streamText).not.toHaveBeenCalled()
  })

  it('aborts running requests when leaving the page', async () => {
    let signal: AbortSignal | undefined
    streamText.mockImplementation((_protocol, _spec, _key, _onDelta, given) => { signal = given; return new Promise(() => {}) })
    const wrapper = await open()
    await wrapper.find('textarea').setValue('hello')
    await wrapper.find('form').trigger('submit')
    wrapper.unmount()
    expect(signal?.aborted).toBe(true)
  })
})
