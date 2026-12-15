# promptype

Build LLM prompts from typed, reusable components. Each component has a [Zod](https://zod.dev) schema and a template; Promptype validates the input and returns text or chat messages for any provider.

```bash
npm install promptype zod
```

Requires Node.js 22.12+, TypeScript 5.4+ and Zod 4.6.6+.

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
  schema: z.object({ code: z.string().max(5000) }),
  template: 'Review this code:\n{{code}}',
});

const codeReview = createPromptComposition({
  id: 'code-review',
  components: [role, task],
  messageRoles: { role: 'system', task: 'user' },
});

const prompt = codeReview.build({ role: 'security engineer', code: 'eval(input)' });

prompt.asMessages();
// [
//   { role: 'system', content: 'You are a security engineer.' },
//   { role: 'user', content: 'Review this code:\neval(input)' },
// ]
```

Promptype builds the prompt. Your code, or a framework such as Mastra or LangChain, calls the model. Promptype does not count tokens or escape the values it inserts.

## Guides

- [Components](https://github.com/mindtone-ai/promptype/blob/main/docs/learn/components.md): templates, optional text, compact data
- [Compositions](https://github.com/mindtone-ai/promptype/blob/main/docs/learn/compositions.md): messages, wrappers, shared fields, required structure
- [Multi-step prompts](https://github.com/mindtone-ai/promptype/blob/main/docs/learn/multi-step-prompts.md): prompts that use the response of the previous one
- [Previews](https://github.com/mindtone-ai/promptype/blob/main/docs/learn/previews.md): prompts as text files, with [`promptype-cli`](https://www.npmjs.com/package/promptype-cli)
- [Integrations](https://github.com/mindtone-ai/promptype/blob/main/docs/learn/integrations.md): OpenAI, Anthropic, LangChain, Mastra

Upgrading from 1.x? See the [changelog](https://github.com/mindtone-ai/promptype/blob/main/packages/core/CHANGELOG.md).

## License

Apache-2.0
