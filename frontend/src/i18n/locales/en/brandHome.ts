export default {
  brandHome: {
    titleLine1: 'One key.',
    titleLine2: 'Many models.',
    lead: 'Bring models from several providers into the tools you already use by changing one address. Every call is itemized, and failed accounts are switched automatically.',
    howTo: 'How to connect',
    basedOn: 'Modified from {name} (LGPL-3.0)',
    closing: 'Change one address.\nStart now.',
    copyHint: 'Click to copy the base URL',
    failover: {
      title: 'One account fails.\nYour request finds another.',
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
      title: 'Up and running in three steps',
      key: { title: 'Create a key', desc: 'Generate it in the console, with its own quota and expiry date.', caption: 'Save it as an environment variable' },
      connect: { title: 'Change the base URL', desc: 'Tools that support the OpenAI API format only need a new address.' },
      call: { title: 'Name the model', desc: 'To switch models, change this one parameter.', model: 'model-name', message: 'Hello' }
    },
    facts: {
      billing: { title: 'Every call is accounted for', desc: 'See the model, usage and charge for each request.' },
      formats: { title: 'Works with your tools', desc: 'Supports the OpenAI and Anthropic API formats, including Claude Code, Codex and Gemini CLI.' },
      control: { title: 'You set the limits', desc: 'Cap each key separately. When one runs out, the others keep working.' }
    }
  }
}
