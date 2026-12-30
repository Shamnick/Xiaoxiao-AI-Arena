import { json, L, P, type DocSection } from '../types'

const GROK_ONLY = L('Grok 分组，不支持组合分组。', 'Grok groups only. Composite groups are not supported.')
const RESULTS = [
  P('results[].title', 'string', '网页标题。', 'Page title.'),
  P('results[].url', 'string', '网址。', 'Page address.'),
  P('results[].snippet', 'string', '内容摘要。', 'A short excerpt.')
]

export const SEARCH_SECTION: DocSection = {
  id: 'search',
  title: L('搜索', 'Search'),
  endpoints: [
    {
      id: 'web-search', group: GROK_ONLY, billing: L('按次计费。', 'Billed per request.'),
      title: L('网页搜索', 'Web search'),
      desc: L('搜索网页，返回标题、网址和摘要，可以直接交给模型引用。', 'Search the web and get titles, addresses and excerpts to pass to a model.'),
      spec: { method: 'POST', path: '/v1/web_search', auth: 'bearer', json: { query: '今天有哪些 AI 新闻', max_results: 5 } }, aliases: ['/web_search'],
      params: [
        P('query', 'string', '要搜索的内容。', 'What to search for.', true),
        P('max_results', 'integer', '返回几条，默认 5，最多 20。', 'How many results. Defaults to 5, up to 20.')
      ],
      fields: RESULTS,
      response: json({ query: '今天有哪些 AI 新闻', results: [{ url: 'https://…', title: '…', snippet: '…' }], max_results: 5 })
    },
    {
      id: 'x-search', group: GROK_ONLY, billing: L('按次计费。', 'Billed per request.'),
      title: L('X 搜索', 'X search'),
      desc: L('搜索 X 上的帖子，可以限定账号和日期。', 'Search posts on X, optionally by account and date.'),
      spec: { method: 'POST', path: '/v1/x_search', auth: 'bearer', json: { query: 'AI 新闻', max_results: 5, from_date: '2026-12-01' } }, aliases: ['/x_search'],
      params: [
        P('query', 'string', '要搜索的内容。', 'What to search for.', true),
        P('max_results', 'integer', '返回几条，默认 5，最多 20。', 'How many results. Defaults to 5, up to 20.'),
        P('allowed_x_handles', 'array', '只搜索这些账号。', 'Search only these accounts.'),
        P('excluded_x_handles', 'array', '排除这些账号。', 'Leave these accounts out.'),
        P('from_date / to_date', 'string', '起止日期，格式为 2026-12-01。', 'Start and end dates, such as 2026-12-01.'),
        P('enable_image_understanding', 'boolean', '是否识别帖子里的图片。', 'Whether to read images in posts.'),
        P('enable_video_understanding', 'boolean', '是否识别帖子里的视频。', 'Whether to read videos in posts.')
      ],
      fields: RESULTS,
      response: json({ query: 'AI 新闻', results: [{ url: 'https://x.com/…', title: '…', snippet: '…' }], max_results: 5 })
    }
  ]
}

export const ACCOUNT_SECTION: DocSection = {
  id: 'account',
  title: L('模型与用量', 'Models and usage'),
  intro: L('这几个接口不收费。', 'These endpoints are free.'),
  endpoints: [
    {
      id: 'models',
      title: L('模型列表', 'List models'),
      desc: L('返回当前密钥可以使用的模型。换一个密钥，列表可能不同。', 'Returns the models this key can use. Another key may see a different list.'),
      spec: { method: 'GET', path: '/v1/models', auth: 'bearer' }, aliases: ['/models'],
      fields: [P('data[].id', 'string', '模型名称，调用时原样填写。', 'The model name. Use it exactly as shown.')],
      response: json({ object: 'list', data: [{ id: 'gpt-6', object: 'model' }] }),
      related: [{ method: 'GET', path: '/v1/models/{model}', desc: L('查看单个模型', 'Get one model') }]
    },
    {
      id: 'usage',
      title: L('用量与余额', 'Usage and balance'),
      desc: L('查询这个密钥的余额、额度和用量，适合接进自己的监控。', 'Check the balance, quota and usage of this key, for example from your own monitoring.'),
      spec: { method: 'GET', path: '/v1/usage?days=7', auth: 'bearer' },
      params: [
        P('days', 'integer', '统计最近几天，1 到 90。', 'How many recent days to include, from 1 to 90.'),
        P('start_date / end_date', 'string', '指定起止日期，格式为 2026-12-01。', 'A start and end date instead, such as 2026-12-01.'),
        P('timezone', 'string', '按哪个时区划分日期，例如 Asia/Shanghai。', 'Time zone used to split days, such as Asia/Shanghai.')
      ],
      fields: [
        P('mode', 'string', 'quota_limited 表示密钥设置了额度或限额，unrestricted 表示按余额或订阅使用。', 'quota_limited when the key has its own quota or limits, unrestricted when it uses the balance or a subscription.'),
        P('remaining', 'number', '剩余金额，单位为美元。', 'Amount left, in US dollars.'),
        P('rate_limits[]', 'array', '5 小时、1 天、7 天限额的使用情况。', 'Progress against the 5-hour, 1-day and 7-day limits.'),
        P('usage.today / usage.total', 'object', '今天和累计的请求数、Token 和费用。', 'Requests, tokens and cost for today and in total.'),
        P('daily_usage[]', 'array', '每天的用量。', 'Usage for each day.'),
        P('model_stats[]', 'array', '每个模型的用量。', 'Usage for each model.')
      ],
      response: json({ mode: 'unrestricted', remaining: 12.5, unit: 'USD', balance: 12.5, usage: { today: {}, total: {} }, daily_usage: [], model_stats: [] })
    },
    {
      id: 'billing-info',
      title: L('计费倍率', 'Price multiplier'),
      desc: L('查询这个密钥当前的计费倍率，包含专属倍率和高峰时段。', 'Get the price multiplier in effect for this key, including personal rates and peak hours.'),
      spec: { method: 'GET', path: '/v1/sub2api/billing', auth: 'bearer' },
      params: [P('include', 'string', '传 group 时一起返回分组信息。', 'Pass group to include group details.')],
      fields: [
        P('effective_rate_multiplier', 'number', '现在实际使用的倍率。', 'The multiplier applied right now.'),
        P('group_rate_multiplier', 'number', '分组倍率。', 'The group multiplier.'),
        P('user_rate_multiplier', 'number', '你的专属倍率，没有时不返回。', 'Your personal multiplier. Left out when there is none.'),
        P('peak_rate_enabled', 'boolean', '是否有高峰时段加价。', 'Whether peak-hour pricing is on.')
      ],
      response: json({ billing_scope: 'token', group_rate_multiplier: 1, resolved_rate_multiplier: 1, peak_rate_enabled: false, effective_rate_multiplier: 1, observed_at: '2026-12-30T12:00:00Z' })
    }
  ]
}
