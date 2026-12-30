export default {
  poster: {
    download: '下载图片',
    copy: '复制图片',
    copied: '图片已复制',
    copyFailed: '没有复制成功，请改用下载',
    share: '分享',
    failed: '图片没有生成成功，请关闭后重试。'
  },
  workPoster: {
    open: '分享卡',
    prompt: '提示词',
    model: '生成模型',
    scan: '扫码打开创作台',
    withPrompt: '带上提示词',
    failed: '这张图只保存了外部链接，浏览器不允许读取，做不成分享卡。可以先下载原图。'
  },
  invitePoster: {
    open: '生成邀请海报',
    title: '一个密钥，多家模型',
    subtitle: '我在用{name}，扫码注册就能一起用。',
    points: { 1: '对话、画图、视频和语音都在一个网页里', 2: '兼容 OpenAI、Anthropic 和 Gemini 格式', 3: '用量和费用逐笔可查' },
    scan: '扫码注册，自动填好邀请码'
  },
  success: {
    paid: '付款已确认，下面是订单信息。',
    next: '接下来可以',
    steps: { studio: '去创作台', keys: '管理密钥', docs: '看 API 文档' }
  },
  usageCalendar: {
    title: '用量日历',
    subtitle: '过去一年每天的用量，颜色越亮用得越多。',
    subtitleSince: '{date}以来每天的用量，颜色越亮用得越多。更早的明细站点不再保留。',
    busiest: '用得最多的一天',
    average: '使用日平均',
    metric: '统计口径',
    metrics: { actual_cost: '费用', requests: '请求', total_tokens: 'Token' },
    less: '少',
    more: '多',
    noUsage: '没有用量',
    failed: '没有读到用量日历。',
    showTable: '查看每月明细',
    hideTable: '收起每月明细',
    month: '月份',
    activeDaysShort: '使用天数',
    streak: '最长连续',
    days: '{n} 天',
    report: '月度报告',
    reportTitle: '我的 AI 月报',
    showCost: '显示金额',
    dailyTokens: '每日 Token',
    topModels: '用得最多的模型（按 Token）',
    scan: '扫码认识{name}'
  }
}
