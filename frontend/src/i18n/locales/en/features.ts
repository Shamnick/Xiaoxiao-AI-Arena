export default {
  features: {
    command: {
      placeholder: 'Search pages, actions or studio modes…',
      empty: 'No matching commands',
      open: 'Quick commands',
      close: 'Close',
      hint: 'Navigate',
      sections: {
        navigate: 'Go to page',
        studio: 'Studio',
        actions: 'Quick actions'
      },
      actions: {
        studioText: 'Studio · Chat',
        studioImage: 'Studio · Image',
        studioVideo: 'Studio · Video',
        studioAudio: 'Studio · Audio',
        copyBaseUrl: 'Copy API Base URL',
        copiedBaseUrl: 'API Base URL copied',
        toggleLocale: 'Switch language',
        replayTour: 'Replay onboarding tour',
        reduceMotionOn: 'Enable reduced motion',
        reduceMotionOff: 'Disable reduced motion',
        motionEnabled: 'Reduced motion enabled',
        motionDisabled: 'Reduced motion disabled',
        cycleAccent: 'Cycle accent tone',
        openAbout: 'About & open-source license'
      }
    },
    pulse: {
      title: 'Today spend',
      todaySpend: 'Today actual charge',
      todayRequests: 'Today requests',
      todayTokens: 'Today tokens',
      rpm: 'RPM (last 5 min)',
      tpm: 'TPM (last 5 min)',
      activeKeys: 'Active keys',
      adminAlerts: '{count} pending',
      adminAlertsTitle: 'Operations attention items',
      loading: 'Loading…',
      unavailable: 'Unavailable'
    },
    checklist: {
      title: 'Getting started',
      subtitle: 'Finish a few steps to get the most out of Xiaoxiao Tech',
      progress: '{done} / {total}',
      dismiss: 'Don\'t show again',
      allDone: 'All done — enjoy creating',
      steps: {
        key: 'Create an API key',
        keyDesc: 'Add a key on the Keys page for API calls and the Studio',
        request: 'Send your first request',
        requestDesc: 'Call any model, or try one instantly from the Model Plaza',
        studio: 'Create something in the Studio',
        studioDesc: 'Generate an image, video or audio',
        insight: 'Check your monthly usage insights',
        insightDesc: 'See daily average, month-end forecast and budget alerts'
      },
      actions: {
        key: 'Create',
        request: 'Try it',
        studio: 'Open Studio',
        insight: 'View insights'
      }
    },
    studioLibrary: {
      title: 'Inspiration & works',
      templates: 'Templates',
      works: 'Works',
      inspirations: 'Built-in ideas',
      search: 'Search templates or works',
      saveCurrent: 'Save current setup',
      namePlaceholder: 'Name this template',
      save: 'Save',
      delete: 'Delete',
      apply: 'Apply',
      reuse: 'Reuse prompt',
      empty: 'No matching templates',
      emptyWorks: 'No works yet — go create something',
      saved: 'Saved to templates',
      searchWorks: 'Search work prompts'
    },
    inspirations: {
      image: [
        { name: 'Neon rain night', prompt: 'A neon-lit street after rain reflecting cyan and magenta lights, cinematic framing, 35mm film look, high detail' },
        { name: 'Future product poster', prompt: 'Minimal futuristic product poster, floating translucent device, soft cyan rim light, clean dark backdrop, commercial photography' }
      ],
      video: [
        { name: 'Sunrise above clouds', prompt: 'Aerial timelapse of sunrise above a sea of clouds, golden light breaking through, slow push-in, cinematic color' },
        { name: 'City neon night', prompt: 'Night city skyline with neon signs and rain reflections, slow lateral pan, shallow depth of field, cyberpunk mood' }
      ],
      audio: [
        { name: 'Gentle narration', prompt: 'Read a short passage about the night sky in a warm, clear voice at a moderate pace' },
        { name: 'Light electronic score', prompt: 'A light, upbeat ambient electronic track for a tech product demo, energetic but unobtrusive' }
      ]
    },
    playground: {
      title: 'Live playground',
      subtitle: 'Call the API right from this page. Your key stays in browser memory and is never saved.',
      keyLabel: 'API key',
      keyPlaceholder: 'sk-...',
      keyHint: 'This makes a real request, charged to this key.',
      endpoint: 'Endpoint',
      model: 'Model',
      modelPlaceholder: 'e.g. gpt-6',
      prompt: 'Prompt',
      promptPlaceholder: 'Type what you want to send…',
      send: 'Send request',
      sending: 'Sending…',
      response: 'Response',
      requestPreview: 'Request preview',
      status: 'Status',
      duration: 'Duration',
      copy: 'Copy response',
      error: 'Request failed',
      needPrompt: 'Please enter a prompt first',
      needModel: 'Please enter a model first',
      needKey: 'Please enter an API key first'
    },
    appearance: {
      title: 'Appearance & motion',
      desc: 'These preferences are stored in this browser only.',
      reducedMotion: 'Reduce motion',
      reducedMotionDesc: 'Disable transitions, smooth scrolling and background animation for comfort or low-end devices',
      accent: 'Accent tone',
      accents: {
        neon: 'Neon cyan',
        aurora: 'Aurora green',
        sunset: 'Sunset orange',
        sakura: 'Sakura pink'
      },
      reset: 'Reset to defaults'
    },
    insights: {
      title: 'Monthly usage insights',
      subtitle: 'Based on actual charges this month with a linear month-end forecast',
      monthCost: 'Month actual charge',
      dailyAverage: 'Daily average',
      projected: 'Month-end forecast',
      projectedHint: 'Extrapolated from the current daily average',
      mom: 'vs last month',
      monthRequests: 'Month requests',
      monthTokens: 'Month tokens',
      todayCost: 'Today',
      topModels: 'Spend by model',
      share: 'Share',
      noModels: 'No model usage this month yet',
      budgetTitle: 'Monthly budget alert',
      budgetSaved: 'Budget saved to your account',
      budgetSaveFailed: 'Could not save the budget',
      budgetEmail: 'Email alerts',
      budgetEmailHint: 'One email at 80% and one at 100%, sent to your account email and verified alert emails. Requests are never blocked',
      budgetEmailUnavailable: 'This site has no mail server set up yet, so you can only check budget progress here',
      budgetEmailManage: 'Manage alert emails',
      budgetPlaceholder: 'Budget amount (USD)',
      budgetSave: 'Save budget',
      budgetClear: 'Clear budget',
      budgetRemaining: '{amount} remaining',
      budgetOk: 'On track',
      budgetWarning: 'Forecast is close to or over budget',
      budgetExceeded: 'Over budget this month',
      budgetProjectedExceed: 'Forecast to exceed budget at current pace',
      noData: 'No usage this month yet'
    },
    adminAttention: {
      title: 'Operations attention',
      subtitle: 'Accounts, subscriptions and user activity that need attention first',
      alertsTotal: '{count} pending items',
      noAlerts: 'Nothing needs attention right now',
      errorAccounts: 'Error accounts',
      ratelimitAccounts: 'Rate-limited',
      overloadAccounts: 'Overloaded',
      expiring: 'Expiring subscriptions',
      expiringWithin: 'Within {days} days',
      noExpiring: 'No subscriptions expiring soon',
      todayNewUsers: 'New users today',
      activeUsers: 'Active users today',
      viewAccounts: 'View accounts',
      viewSubscriptions: 'View subscriptions',
      daysRemaining: '{days} days left'
    },
    recent: {
      title: 'Recently used'
    },
    changelog: {
      title: 'Changelog',
      entries: [
        {
          date: '2026-12-30',
          title: 'Comparison, posters and new docs',
          items: [
            'Send one question to several models in Studio and compare replies, speed and cost',
            'API docs rewritten by model family: pick a model to see its endpoints and full code',
            'New usage heatmap and monthly report. Save works, reports and invite links as posters',
            'Monthly budgets are saved to your account, with emails at 80% and 100%',
            'A consistent look for payment and redemption results, key usage, loading and empty states'
          ]
        },
        {
          date: '2026-12-29',
          title: 'Audio mode and site features',
          items: [
            'Studio can read text aloud, transcribe audio and generate music',
            'New command palette (⌘K / Ctrl+K), recent pages and site pulse',
            'New getting-started checklist, inspiration templates, works library and usage insights',
            'Change the accent color, reduce motion and try the API from the docs page',
            'New About page with open-source license details'
          ]
        },
        {
          date: '2026-12-28',
          title: 'Studio launched',
          items: [
            'New Studio for chat, images and video on one page',
            'New API docs, and the model plaza is open to everyone',
            'Every video model can be called through /v1/videos'
          ]
        },
        {
          date: '2026-12-27',
          title: 'Xiaoxiao Tech launched',
          items: ['A new neon interface, logo and home page']
        }
      ]
    }
  }
}
