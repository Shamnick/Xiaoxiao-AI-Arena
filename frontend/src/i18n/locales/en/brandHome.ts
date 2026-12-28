export default {
  brandHome: {
    titleLine1: 'One key.',
    titleLine2: 'Many models.',
    lead: 'Bring models from several providers into the tools you already use by changing one address. Every call is itemized, and failed accounts are switched automatically.',
    basedOn: 'Modified from {name} (LGPL-3.0)',
    copyHint: 'Click to copy the base URL',
    create: 'Start creating',
    studio: {
      title: 'No code, ',
      accent: 'just create',
      desc: 'It works right in your browser. Text, images and video share one key, and references are one drop away.',
      enter: 'Try it',
      text: { title: 'Chat', desc: 'Talk to different models, attach images, and switch models to compare.' },
      image: { title: 'Images', desc: 'Create from words, or add references to edit details and keep a subject consistent.' },
      video: { title: 'Video', desc: 'Start from text or animate an image. Use references, and edit or extend videos.' }
    },
    hints: {
      scroll: { action: 'Scroll', effect: 'to reshape the strands' },
      click: { action: 'Click', effect: 'to send a ripple' },
      hover: { action: 'Move', effect: 'to light up nearby nodes' }
    },
    terminal: {
      title: 'What happens to a request',
      note: 'Illustration, not live data',
      auth: 'Key is valid and has quota left',
      pick: 'Account A picked from the group',
      fail: 'Account A is unavailable',
      retry: 'Retrying with account B',
      stream: 'Response is streaming',
      bill: 'Model, usage and charge recorded'
    },
    figures: { platforms: 'upstream platforms supported', formats: 'API formats', windows: 'rate windows: 5 hours, 1 day, 7 days', address: 'base URL for every model' },
    platforms: { title: 'Platforms you can ', accent: 'connect', desc: 'Once an administrator adds an account for a platform, its models are available at the same address.' },
    features: {
      title: 'Core ',
      accent: 'features',
      desc: 'Manage everything from keys to charges in one console.',
      billing: { title: 'Every call is accounted for', desc: 'See the model, usage and charge for each request.' },
      formats: { title: 'Works with your tools', desc: 'Supports the OpenAI, Anthropic and Gemini API formats, including Claude Code, Codex and Gemini CLI.' },
      quota: { title: 'Limits for each key', desc: 'Give a key a total quota and rate limits. When it runs out, the others keep working.' },
      groups: { title: 'Models by group', desc: 'Put accounts in separate groups, each with its own models and price multiplier.' },
      usage: { title: 'Usage at a glance', desc: 'See how requests, tokens and cost change over time and by model.' },
      redeem: { title: 'Balance and plans', desc: 'Pay from a balance or subscribe to a plan. Redeem codes add credit.' }
    },
    failover: {
      title: 'One account fails.\n',
      accent: 'Your request finds another.',
      desc: 'Put several accounts in a group. When one is unavailable, the request is retried on the next, and your tools need no changes.',
      account: 'Account {name}',
      active: 'Handling requests',
      standby: 'Ready to take over',
      offline: 'Disconnected. Click to restore',
      hint: 'Click the working account to disconnect it.',
      switched: 'The request moved to an available account. Click a disconnected one to restore it.',
      allDown: 'All three are disconnected. Only now does the request fail. Click any account to restore it.'
    },
    steps: {
      title: 'Up and running ',
      accent: 'in three steps',
      key: { title: 'Create a key', desc: 'Generate it in the console, with its own quota and expiry date.', caption: 'Save it as an environment variable' },
      connect: { title: 'Change the base URL', desc: 'Tools that support the OpenAI API format only need a new address.' },
      call: { title: 'Name the model', desc: 'To switch models, change this one parameter.', model: 'model-name', message: 'Hello' }
    },
    security: {
      title: 'Keys and accounts ',
      accent: 'under control',
      desc: 'Set limits on sign-in, API calls and admin actions.',
      totp: { title: 'Two-step verification', desc: 'Sign-in asks for a one-time code, so a password alone is not enough.' },
      passkey: { title: 'Passkey sign-in', desc: 'Sign in with a fingerprint, face or security key instead of a password.' },
      ip: { title: 'IP allow and block lists', desc: 'Choose which addresses may use a key, or block specific ones.' },
      expiry: { title: 'Automatic expiry', desc: 'Give a key an expiry date. After that it stops accepting requests.' },
      audit: { title: 'Operation log', desc: 'Admin actions are recorded so you can review them later.' },
      isolate: { title: 'Disable one key', desc: 'If a key causes trouble, turn off just that one.' }
    },
    closing: { title: 'Change one address.\n', accent: 'Start now.' }
  }
}
