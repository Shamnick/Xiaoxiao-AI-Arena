export default {
  brandHome: {
    titleLine1: 'Test blind.',
    titleLine2: 'Then choose.',
    lead: 'Ask several models the same question, pick the answer you prefer, and connect that model to your tools with one key.',
    tryArena: 'Open the arena',
    basedOn: 'Modified from {name} (LGPL-3.0)',
    closing: 'One question. Several models.',
    demo: {
      title: 'Which answer is better?',
      note: 'Example',
      prompt: 'How would you explain interest to a six-year-old?',
      hint: 'Pick one to see how they differ.',
      picked: 'Your pick',
      after: 'In the arena, voting reveals the model name, time taken and actual charge.',
      a: {
        label: 'Answer A',
        answer: 'You lend Sam 10 sweets and he gives you 11 back tomorrow. The extra one is interest: a thank-you for waiting.',
        style: 'Uses something a child already knows'
      },
      b: {
        label: 'Answer B',
        answer: 'Interest is the payment for using someone else’s money, usually based on principal, rate and time.',
        style: 'Accurate, but written for adults'
      }
    },
    steps: {
      title: 'Up and running in three steps',
      key: { title: 'Create a key', desc: 'Generate it in the console, with its own quota and expiry date.', caption: 'Save it as an environment variable' },
      connect: { title: 'Change the base URL', desc: 'Tools that support the OpenAI API format only need a new address.' },
      compare: { title: 'Name the model', desc: 'Switching models means changing one parameter. Not sure which? Try the arena.', model: 'model-name', message: 'Hello' }
    },
    facts: {
      billing: { title: 'Every call is accounted for', desc: 'See the model, usage and charge for each request.' },
      routing: { title: 'Automatic failover', desc: 'When a group has several available accounts, failed requests are retried on another one.' },
      control: { title: 'You set the limits', desc: 'Cap each key separately. When one runs out, the others keep working.' }
    }
  }
}
