# promptype

Build reusable, validated prompt architectures for production LLM workflows.

Before you start:

- [Repository README](https://github.com/mindtone-ai/promptype/blob/main/README.md)
- [Learning Docs](https://github.com/mindtone-ai/promptype/tree/main/docs/learn)

## Installation

```bash
npm install promptype zod
```

Requires Node.js 22.12+, TypeScript 5.4+ and Zod 4.6.6+.

## Quick Usage

```ts
import { createPromptComponent, createPromptComposition } from 'promptype';
import { z } from 'zod';

const role = createPromptComponent({
  key: 'role',
  schema: z.object({ role: z.string() }),
  template: 'You are a {{role}}.',
});

const task = createPromptComponent({
  key: 'task',
  schema: z.object({ task: z.string() }),
  template: 'Task: {{task}}',
});

const prompt = createPromptComposition({
  id: 'assistant',
  components: [role, task],
}).build({ role: 'analyst', task: 'review this report' });

console.log(prompt.asString());
```

## Features

- Prompt components
- Prompt compositions
- Composition patterns
- Prompt chains and chain patterns
- Registry (`Promptype`)
- Metadata (composition ID, input data, per-component details)

## License

Apache-2.0
