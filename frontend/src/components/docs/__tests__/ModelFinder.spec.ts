import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import zh from '@/i18n/locales/zh'
import ModelFinder from '../ModelFinder.vue'
import ModelGuide from '../ModelGuide.vue'

const { getModelPlaza } = vi.hoisted(() => ({ getModelPlaza: vi.fn() }))
vi.mock('@/api/modelPlaza', () => ({ getModelPlaza }))
vi.mock('@/composables/useClipboard', () => ({ useClipboard: () => ({ copied: { value: false }, copyToClipboard: vi.fn() }) }))

const i18n = () => createI18n({ legacy: false, locale: 'zh', messages: { zh } as never })
const open = async () => {
  const wrapper = mount(ModelFinder, { global: { plugins: [i18n()] } })
  await flushPromises()
  return wrapper
}
const button = (wrapper: ReturnType<typeof mount>, text: string) => wrapper.findAll('button').find((item) => item.text() === text)!

describe('ModelFinder', () => {
  beforeEach(() => {
    getModelPlaza.mockResolvedValue({
      description: '',
      groups: [
        { platform: 'openai', models: [{ name: 'gpt-image-2' }, { name: 'gpt-6' }] },
        { platform: 'composite', models: [{ name: 'gpt-6' }, { name: 'happywan-prime' }] }
      ]
    })
  })

  it('lists each public model once and shows its request', async () => {
    const wrapper = await open()
    expect(wrapper.findAll('ul button').map((item) => item.text())).toEqual(['gpt-6', 'gpt-image-2', 'happywan-prime'])
    await button(wrapper, 'happywan-prime').trigger('click')
    expect(wrapper.find('pre').text()).toContain('/v1/videos')
    expect(wrapper.find('pre').text()).toContain('"model": "happywan-prime"')
  })

  it('filters by type', async () => {
    const wrapper = await open()
    await button(wrapper, '图像').trigger('click')
    expect(wrapper.findAll('ul button').map((item) => item.text())).toEqual(['gpt-image-2'])
    expect(wrapper.find('pre').text()).toContain('/v1/images/generations')
  })

  it('explains a typed name that is not listed', async () => {
    const wrapper = await open()
    await wrapper.get('#docs-model').setValue('claude-opus-5')
    expect(wrapper.text()).toContain('列表里没有这个模型')
    expect(wrapper.find('pre').text()).toContain('"model": "claude-opus-5"')
  })

  it('still works when the plaza is closed', async () => {
    getModelPlaza.mockRejectedValue(new Error('404'))
    const wrapper = await open()
    expect(wrapper.text()).toContain('本站没有公开模型列表')
    await wrapper.get('#docs-model').setValue('scribe_v2')
    expect(wrapper.find('pre').text()).toContain('/v1/audio/transcriptions')
  })
})

describe('ModelGuide', () => {
  it('rewrites the request for the chosen video family and way of making it', async () => {
    const wrapper = mount(ModelGuide, { props: { mode: 'video' }, global: { plugins: [i18n()] } })
    await button(wrapper, 'Kling 3').trigger('click')
    await button(wrapper, '图片动起来').trigger('click')
    expect(wrapper.find('pre').text()).toContain('"Usage": "FirstFrame"')
    expect(wrapper.text()).toContain('只收公开网址')
    await button(wrapper, 'Seedance 2.5').trigger('click')
    await button(wrapper, '编辑视频').trigger('click')
    expect(wrapper.find('pre').text()).toContain('"omni_reference_task_type": "edit"')
    await button(wrapper, 'Sora · Veo').trigger('click')
    expect(wrapper.find('pre').text()).toContain('"seconds"')
  })

  it('shows image sizes, limits and the edit request of each family', async () => {
    const wrapper = mount(ModelGuide, { props: { mode: 'image' }, global: { plugins: [i18n()] } })
    await button(wrapper, 'Grok Imagine').trigger('click')
    await button(wrapper, '参考图').trigger('click')
    expect(wrapper.text()).toContain('最多 5 张')
    expect(wrapper.find('pre').text()).toContain('/v1/images/edits')
    await button(wrapper, 'Gemini Image').trigger('click')
    expect(wrapper.find('pre').text()).toContain(':generateContent')
  })
})
