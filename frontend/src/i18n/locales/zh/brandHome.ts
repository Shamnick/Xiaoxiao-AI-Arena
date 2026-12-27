export default {
  brandHome: {
    titleLine1: '一个密钥，',
    titleLine2: '多家模型。',
    lead: '把多家 AI 模型接进你常用的工具，只需要改一个地址。每次调用都有账，账号出错自动切换。',
    howTo: '怎么接入',
    basedOn: '基于 {name} 修改（LGPL-3.0）',
    closing: '改一个地址，\n现在开始。',
    copyHint: '点击复制接口地址',
    failover: {
      title: '一个账号出错，\n请求自己换条路。',
      desc: '同一分组里放几个账号，其中一个不可用时，请求会换到下一个重试，你的工具不用改任何设置。',
      account: '账号 {name}',
      active: '正在处理请求',
      standby: '随时接手',
      offline: '已断开，点击恢复',
      hint: '点一下正在工作的账号，把它断开试试。',
      switched: '请求已经换到可用的账号。点击断开的账号可以恢复它。',
      allDown: '三个账号都断开了，这时请求才会报错。点击任意账号恢复。'
    },
    steps: {
      title: '三笔写成一个“小”，\n三步用上模型',
      key: { title: '创建密钥', desc: '在控制台生成密钥，可以单独设置额度和有效期。', caption: '保存到环境变量' },
      connect: { title: '替换接口地址', desc: '兼容 OpenAI 接口格式的工具，改一下地址就能用。' },
      call: { title: '指定模型', desc: '想换模型，只改这一个参数。', model: '模型名称', message: '你好' }
    },
    facts: {
      billing: { title: '每次调用都有账', desc: '模型、用量和扣费逐条可查，知道钱花在哪里。' },
      formats: { title: '常用工具直接接入', desc: '支持 OpenAI 和 Anthropic 接口格式，Claude Code、Codex 和 Gemini CLI 都能用。' },
      control: { title: '额度由你控制', desc: '给每个密钥设置上限，用完即停，不影响其他密钥。' }
    }
  }
}
