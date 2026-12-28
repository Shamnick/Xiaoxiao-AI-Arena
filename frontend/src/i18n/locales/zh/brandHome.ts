export default {
  brandHome: {
    titleLine1: '一个密钥，',
    titleLine2: '多家模型。',
    lead: '把多家 AI 模型接进你常用的工具，只需要改一个地址。每次调用都有账，账号出错自动切换。',
    basedOn: '基于 {name} 修改（LGPL-3.0）',
    copyHint: '点击复制接口地址',
    create: '开始创作',
    studio: {
      title: '不写代码，',
      accent: '直接生成',
      desc: '打开网页就能用。文本、图像和视频共用一个密钥，参考图放进去就行。',
      enter: '去试试',
      text: { title: '对话', desc: '和不同模型聊天，附上图片让它看，随时换模型对比。' },
      image: { title: '画图', desc: '用文字出图，或放上参考图修改局部、保持同一个主体。' },
      video: { title: '做视频', desc: '用文字生成，让图片动起来，也能参考素材、编辑和延长视频。' }
    },
    hints: {
      scroll: { action: '滚动', effect: '光丝变换形态' },
      click: { action: '点击', effect: '激起一圈涟漪' },
      hover: { action: '移动', effect: '点亮附近节点' }
    },
    terminal: {
      title: '一次请求的经过',
      note: '流程演示，非实时数据',
      auth: '密钥有效，额度充足',
      pick: '分组内选中 账号 A',
      fail: '账号 A 暂时不可用',
      retry: '换到 账号 B 重试',
      stream: '开始返回内容',
      bill: '记录模型、用量和扣费'
    },
    figures: { platforms: '可接入的上游平台', formats: '兼容的接口格式', windows: '限额窗口：5 小时、1 天、7 天', address: '接口地址，换模型不用换' },
    platforms: { title: '接得上的', accent: '模型平台', desc: '管理员添加对应平台的账号后，就能在同一个地址下调用。' },
    features: {
      title: '核心',
      accent: '能力',
      desc: '从密钥到账单，一个控制台管完。',
      billing: { title: '每次调用都有账', desc: '模型、用量和扣费逐条可查，知道钱花在哪里。' },
      formats: { title: '常用工具直接接入', desc: '支持 OpenAI、Anthropic 和 Gemini 接口格式，Claude Code、Codex 和 Gemini CLI 都能用。' },
      quota: { title: '每个密钥单独限额', desc: '给密钥设置总额度和时段限额，用完即停，不影响其他密钥。' },
      groups: { title: '分组管理模型', desc: '把账号放进不同分组，各自设置可用模型和价格倍率。' },
      usage: { title: '用量一眼看清', desc: '按时间、按模型查看请求数、Token 和费用的变化。' },
      redeem: { title: '余额与订阅', desc: '支持余额计费和订阅套餐，也可以用兑换码充值。' }
    },
    failover: {
      title: '一个账号出错，\n',
      accent: '请求自己换条路',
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
      title: '三步，\n',
      accent: '用上你要的模型',
      key: { title: '创建密钥', desc: '在控制台生成密钥，可以单独设置额度和有效期。', caption: '保存到环境变量' },
      connect: { title: '替换接口地址', desc: '兼容 OpenAI 接口格式的工具，改一下地址就能用。' },
      call: { title: '指定模型', desc: '想换模型，只改这一个参数。', model: '模型名称', message: '你好' }
    },
    security: {
      title: '账号和密钥，',
      accent: '管得住',
      desc: '登录、调用和后台操作，每一处都能设限。',
      totp: { title: '两步验证', desc: '登录时再输入一次动态验证码，只有密码登不进来。' },
      passkey: { title: '通行密钥登录', desc: '用指纹、面容或安全密钥登录，不必输入密码。' },
      ip: { title: 'IP 黑白名单', desc: '指定密钥只能从哪些地址调用，或拦下某些地址。' },
      expiry: { title: '到期自动失效', desc: '给密钥设置有效期，到期后不再接受请求。' },
      audit: { title: '操作日志', desc: '后台的管理操作会留下记录，方便事后核对。' },
      isolate: { title: '单独停用', desc: '某个密钥有问题时只停用它，其他密钥照常工作。' }
    },
    closing: { title: '改一个地址，\n', accent: '现在开始' }
  }
}
