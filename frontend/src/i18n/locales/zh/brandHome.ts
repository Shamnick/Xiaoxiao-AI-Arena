export default {
  brandHome: {
    titleLine1: '先盲测，',
    titleLine2: '再选模型。',
    lead: '让多个模型回答同一个问题，挑出你更喜欢的，再用一个密钥把它接进你的工具。',
    tryArena: '进入竞技场',
    basedOn: '基于 {name} 修改（LGPL-3.0）',
    closing: '同一个问题，多问几个模型。',
    demo: {
      title: '哪个回答更好？',
      note: '玩法示例',
      prompt: '怎么跟 6 岁的孩子解释“利息”？',
      hint: '选一个，看看两种回答的差别。',
      picked: '你选了它',
      after: '在竞技场里，投票后会揭晓模型名称、用时和实际扣费。',
      a: {
        label: '回答 A',
        answer: '你把 10 颗糖借给小明，他明天还你 11 颗。多出来的那颗，就是谢谢你愿意等的利息。',
        style: '用孩子熟悉的东西打比方'
      },
      b: {
        label: '回答 B',
        answer: '利息是使用别人的钱所付出的报酬，通常按本金、利率和时间计算。',
        style: '定义准确，但更适合大人'
      }
    },
    steps: {
      title: '三笔写成一个“小”，\n三步用上模型',
      key: { title: '创建密钥', desc: '在控制台生成密钥，可以单独设置额度和有效期。', caption: '保存到环境变量' },
      connect: { title: '替换接口地址', desc: '兼容 OpenAI 接口格式的工具，改一下地址就能用。' },
      compare: { title: '指定模型', desc: '换模型只改一个参数，不确定就先去竞技场比一比。', model: '模型名称', message: '你好' }
    },
    facts: {
      billing: { title: '每次调用都有账', desc: '模型、用量和扣费逐条可查，知道钱花在哪里。' },
      routing: { title: '上游故障自动切换', desc: '同一分组有多个可用账号时，请求会自动换到其他账号重试。' },
      control: { title: '额度由你控制', desc: '给每个密钥设置上限，用完即停，不影响其他密钥。' }
    }
  }
}
