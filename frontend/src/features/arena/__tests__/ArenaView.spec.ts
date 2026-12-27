import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ArenaView from '../ArenaView.vue'

const { listKeys, listUsage } = vi.hoisted(() => ({ listKeys: vi.fn(), listUsage: vi.fn() }))
vi.mock('@/api/keys', () => ({ keysAPI: { list: listKeys } }))
vi.mock('@/api/usage', () => ({ usageAPI: { list: listUsage } }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ user: { id: 7 }, refreshUser: vi.fn().mockResolvedValue({}) }) }))
vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string, params?: Record<string, unknown>) => (params ? `${key} ${Object.values(params).join(' ')}` : key) })
}))

const STORAGE_KEY = 'xiaoxiao:arena:standings:7'

function answer(text: string) {
  const body = [
    `data: ${JSON.stringify({ choices: [{ delta: { content: text } }] })}`,
    `data: ${JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }], usage: { completion_tokens: 5 } })}`,
    'data: [DONE]',
    ''
  ].join('\n\n')
  return new Response(body, { status: 200, headers: { 'X-Client-Request-ID': 'req-1' } })
}

function stubGateway(chat: (model: string) => Response) {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/v1/models')) return Response.json({ data: [{ id: 'model-x' }, { id: 'model-y' }] })
    return chat(JSON.parse(String(init?.body)).model)
  }))
}

async function mountArena() {
  const wrapper = mount(ArenaView, {
    global: {
      stubs: {
        AppLayout: { template: '<div><slot /></div>' },
        Select: true,
        Icon: true,
        ConfirmDialog: true,
        LoadingSpinner: true,
        RouterLink: { props: ['to'], template: '<a :href="to"><slot /></a>' }
      }
    }
  })
  await flushPromises()
  return wrapper
}

async function runRound(wrapper: Awaited<ReturnType<typeof mountArena>>) {
  await wrapper.get('#arena-prompt').setValue('你好')
  await wrapper.get('form').trigger('submit')
  // 读取流需要多个宏任务
  await vi.waitFor(() => expect(wrapper.find('form button[type="submit"]').exists()).toBe(true))
  await flushPromises()
}

const button = (wrapper: Awaited<ReturnType<typeof mountArena>>, text: string) =>
  wrapper.findAll('button').find((item) => item.text().startsWith(text))

describe('ArenaView', () => {
  beforeEach(() => {
    localStorage.clear()
    listKeys.mockReset().mockResolvedValue({ items: [{ id: 1, name: '默认', key: 'sk-test' }] })
    listUsage.mockReset().mockResolvedValue({ items: [] })
  })

  it('没有密钥时引导用户去创建', async () => {
    listKeys.mockResolvedValue({ items: [] })
    const wrapper = await mountArena()
    expect(wrapper.get('a[href="/keys"]').text()).toBe('arena.createKey')
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('盲测在投票前隐藏模型名，投票后揭晓并记入战绩', async () => {
    stubGateway((model) => answer(`answer-from-${model.slice(-1)}`))
    const wrapper = await mountArena()
    await runRound(wrapper)

    const entries = () => wrapper.findAll('[data-testid="arena-entry"]')
    expect(entries()).toHaveLength(2)
    expect(entries().some((entry) => /model-[xy]/.test(entry.html()))).toBe(false)
    expect(wrapper.html()).not.toContain('arena.metrics.cost')

    await button(wrapper, 'arena.voteFor A')!.trigger('click')
    const winner = entries()[0].get('h2').text()
    expect(winner).toMatch(/^model-[xy]$/)
    const loser = winner === 'model-x' ? 'model-y' : 'model-x'
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({
      [winner]: { wins: 1, rounds: 1 },
      [loser]: { wins: 0, rounds: 1 }
    })
    expect(button(wrapper, 'arena.voteFor')).toBeUndefined()
  })

  it('有模型失败时直接揭晓且不计战绩', async () => {
    stubGateway((model) =>
      model === 'model-x' ? answer('ok') : Response.json({ error: { message: '余额不足' } }, { status: 402 })
    )
    const wrapper = await mountArena()
    await runRound(wrapper)

    expect(wrapper.text()).toContain('余额不足')
    expect(wrapper.text()).toContain('arena.voteUnavailable')
    expect(button(wrapper, 'arena.voteFor')).toBeUndefined()
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
  })

  it('清洗回答中的脚本与图片', async () => {
    stubGateway(() => answer('**粗体** <img src="https://evil.test/a.png" onerror="alert(1)"><script>alert(1)</script>'))
    const wrapper = await mountArena()
    await runRound(wrapper)

    const html = wrapper.get('.arena-answer').html()
    expect(html).toContain('<strong>粗体</strong>')
    expect(html).not.toMatch(/<img|<script|onerror/)
  })
})
