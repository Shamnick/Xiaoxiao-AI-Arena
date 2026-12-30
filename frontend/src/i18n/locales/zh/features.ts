export default {
  features: {
    command: {
      placeholder: '搜索页面、操作或创作模式…',
      empty: '没有匹配的命令',
      open: '快捷命令',
      close: '关闭',
      hint: '导航',
      sections: {
        navigate: '前往页面',
        studio: '创作台',
        actions: '快捷操作'
      },
      actions: {
        studioText: '创作台 · 对话',
        studioImage: '创作台 · 画图',
        studioVideo: '创作台 · 视频',
        studioAudio: '创作台 · 语音',
        copyBaseUrl: '复制 API Base URL',
        copiedBaseUrl: '已复制 API Base URL',
        toggleLocale: '切换界面语言',
        replayTour: '重播新手引导',
        reduceMotionOn: '开启减少动效',
        reduceMotionOff: '关闭减少动效',
        motionEnabled: '已开启减少动效',
        motionDisabled: '已关闭减少动效',
        cycleAccent: '切换主题色调',
        openAbout: '关于与开源许可'
      }
    },
    pulse: {
      title: '今日消耗',
      todaySpend: '今日实际扣除',
      todayRequests: '今日请求',
      todayTokens: '今日 Tokens',
      rpm: '近 5 分钟 RPM',
      tpm: '近 5 分钟 TPM',
      activeKeys: '活跃密钥',
      adminAlerts: '待处理 {count}',
      adminAlertsTitle: '运营巡检待处理项',
      loading: '读取中…',
      unavailable: '暂不可用'
    },
    checklist: {
      title: '新手任务',
      subtitle: '完成下面几步，把小小科技用起来',
      progress: '{done} / {total}',
      dismiss: '不再显示',
      allDone: '全部完成，开始享受创作吧',
      steps: {
        key: '创建一个 API 密钥',
        keyDesc: '在密钥页新建密钥，后续调用与创作台都用它',
        request: '发出第一次请求',
        requestDesc: '调用任意模型，或直接从模型广场一键试用',
        studio: '在创作台完成一次创作',
        studioDesc: '画图、做视频或生成语音都可以',
        insight: '查看本月用量洞察',
        insightDesc: '了解日均消耗与月末预测，设置预算提醒'
      },
      actions: {
        key: '去创建',
        request: '去试用',
        studio: '去创作',
        insight: '查看洞察'
      }
    },
    studioLibrary: {
      title: '灵感与作品',
      templates: '灵感模板',
      works: '作品库',
      inspirations: '内置灵感',
      search: '搜索模板或作品',
      saveCurrent: '保存当前配置',
      namePlaceholder: '给模板起个名字',
      save: '保存',
      delete: '删除',
      apply: '应用',
      reuse: '复用提示词',
      empty: '还没有匹配的模板',
      emptyWorks: '还没有作品，先去创作一张吧',
      saved: '已保存到灵感模板',
      searchWorks: '搜索作品提示词'
    },
    inspirations: {
      image: [
        { name: '霓虹雨夜', prompt: '雨后的霓虹街道，倒映着青色与品红灯光，电影感构图，35mm 胶片质感，高细节' },
        { name: '未来产品海报', prompt: '极简未来感产品海报，悬浮的透明设备，柔和青色轮廓光，干净的深色背景，商业摄影' }
      ],
      video: [
        { name: '云海日出延时', prompt: '航拍云海上的日出延时，金色光线穿透云层，镜头缓慢推进，电影级色彩' },
        { name: '城市霓虹夜景', prompt: '夜晚城市天际线，霓虹灯与雨水倒影，缓慢横移镜头，浅景深，赛博朋克氛围' }
      ],
      audio: [
        { name: '温柔旁白', prompt: '用温和、清晰的声音朗读一段关于星空的短文，语速适中，富有感染力' },
        { name: '轻快电子配乐', prompt: '一段轻快的电子氛围配乐，适合科技产品演示，节奏明快不喧宾夺主' }
      ]
    },
    playground: {
      title: '在线试跑',
      subtitle: '直接在当前页面调用接口。密钥只在浏览器内存中使用，不会保存。',
      keyLabel: 'API 密钥',
      keyPlaceholder: 'sk-...',
      keyHint: '试跑会真实调用接口，费用从这个密钥扣。',
      endpoint: '接口',
      model: '模型',
      modelPlaceholder: '例如 gpt-6',
      prompt: '提示词',
      promptPlaceholder: '输入想发送的内容…',
      send: '发送请求',
      sending: '请求中…',
      response: '响应',
      requestPreview: '请求预览',
      status: '状态码',
      duration: '耗时',
      copy: '复制响应',
      error: '请求失败',
      needPrompt: '请先填写提示词',
      needModel: '请先填写模型',
      needKey: '请先填写密钥'
    },
    appearance: {
      title: '外观与动效',
      desc: '这些偏好只保存在当前浏览器中。',
      reducedMotion: '减少动效',
      reducedMotionDesc: '关闭页面过渡、滚动与背景动画，适合容易眩晕或低性能设备',
      accent: '主题色调',
      accents: {
        neon: '霓虹青',
        aurora: '极光绿',
        sunset: '落日橙',
        sakura: '樱花粉'
      },
      reset: '恢复默认'
    },
    insights: {
      title: '本月用量洞察',
      subtitle: '基于本月已产生的实际扣除进行统计与线性预测',
      monthCost: '本月实际扣除',
      dailyAverage: '日均消耗',
      projected: '月末预测',
      projectedHint: '按当前日均水平推算至月底',
      mom: '较上月',
      monthRequests: '本月请求',
      monthTokens: '本月 Tokens',
      todayCost: '今日消耗',
      topModels: '模型费用占比',
      share: '占比',
      noModels: '本月还没有模型用量',
      budgetTitle: '月度预算提醒',
      budgetSaved: '预算已保存到账户',
      budgetSaveFailed: '预算保存失败',
      budgetEmail: '邮件提醒',
      budgetEmailHint: '达到 80% 和 100% 时各发一封，收件人是账户邮箱和已验证的提醒邮箱。只提醒，不会中断请求',
      budgetEmailUnavailable: '站点还没有配置发信服务，暂时只能在这里查看预算进度',
      budgetEmailManage: '管理提醒邮箱',
      budgetPlaceholder: '输入预算金额（USD）',
      budgetSave: '保存预算',
      budgetClear: '清除预算',
      budgetRemaining: '预算剩余 {amount}',
      budgetOk: '预算充足',
      budgetWarning: '预计月末接近或超过预算',
      budgetExceeded: '本月已超出预算',
      budgetProjectedExceed: '按当前节奏预计月末超出预算',
      noData: '本月暂无用量'
    },
    adminAttention: {
      title: '运营巡检',
      subtitle: '需要优先关注的账号、订阅与用户动态',
      alertsTotal: '{count} 项待处理',
      noAlerts: '当前没有需要处理的异常',
      errorAccounts: '异常账号',
      ratelimitAccounts: '限流账号',
      overloadAccounts: '过载账号',
      expiring: '即将到期订阅',
      expiringWithin: '{days} 天内到期',
      noExpiring: '近期没有到期的订阅',
      todayNewUsers: '今日新增用户',
      activeUsers: '今日活跃用户',
      viewAccounts: '查看账号',
      viewSubscriptions: '查看订阅',
      daysRemaining: '剩余 {days} 天'
    },
    recent: {
      title: '最近使用'
    },
    changelog: {
      title: '更新日志',
      entries: [
        {
          date: '2026-12-30',
          title: '对比、海报和全新文档',
          items: [
            '创作台可以把同一个问题同时发给多个模型，对比回答、速度和费用',
            'API 文档按模型系列重写，选好模型就能看到可用接口和完整代码',
            '新增用量热力图和月度报告，作品、报告和邀请链接都能存成海报',
            '本月预算保存在账户里，用到 80% 和 100% 时发邮件提醒',
            '支付和兑换成功页、密钥查询页、加载和空状态换成统一样式'
          ]
        },
        {
          date: '2026-12-29',
          title: '语音模式和站点功能',
          items: [
            '创作台新增语音合成、语音转文字和音乐生成',
            '新增命令面板（⌘K / Ctrl+K）、最近访问和站点脉搏',
            '新增新手任务清单、灵感模板、作品库和用量洞察',
            '可以更换主题色调、减少动效，文档页可以在线试跑',
            '新增关于页和开源许可说明'
          ]
        },
        {
          date: '2026-12-28',
          title: '创作台上线',
          items: [
            '新增创作台，对话、画图和做视频都在一个页面',
            '新增 API 文档，开放模型广场',
            '各家视频模型统一用 /v1/videos 调用'
          ]
        },
        {
          date: '2026-12-27',
          title: '小小科技上线',
          items: ['全新的霓虹风格界面、品牌图形和首页']
        }
      ]
    }
  }
}
