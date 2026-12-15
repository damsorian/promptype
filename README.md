# Promptype

[![npm](https://img.shields.io/npm/v/promptype.svg)](https://www.npmjs.com/package/promptype)
[![CI](https://github.com/mindtone-ai/promptype/actions/workflows/ci.yml/badge.svg)](https://github.com/mindtone-ai/promptype/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

Build LLM prompts from typed, reusable components.

Each component has a [Zod](https://zod.dev) schema and a template. Promptype validates the input, joins the components and returns text or chat messages for any provider.

## Install

```bash
npm install promptype zod
```

Requires Node.js 22.12+, TypeScript 5.4+ and Zod 4.6.6+.

## Example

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

prompt.asString();
// You are a security engineer.
// Review this code:
// eval(input)

prompt.asMessages();
// [
//   { role: 'system', content: 'You are a security engineer.' },
//   { role: 'user', content: 'Review this code:\neval(input)' },
// ]
```

The input of `build()` is inferred from the components: a missing or mistyped field is a compile error, and invalid data throws before you call the model.

## When to use it

Use it when several prompts share parts, when they take data that needs validation, or when you want to review the final text of each prompt in a pull request.

For one fixed prompt, a template literal is enough.

Promptype builds the prompt. Your code, or a framework such as Mastra or LangChain, calls the model. Promptype does not count tokens or escape the values it inserts.

## Guides

| Guide                                                  | What it covers                                        |
| ------------------------------------------------------ | ----------------------------------------------------- |
| [Components](docs/learn/components.md)                 | Templates, optional text, compact data                |
| [Compositions](docs/learn/compositions.md)             | Messages, wrappers, shared fields, required structure |
| [Multi-step prompts](docs/learn/multi-step-prompts.md) | Prompts that use the response of the previous one     |
| [Previews](docs/learn/previews.md)                     | Prompts as text files, with `promptype-cli`           |
| [Integrations](docs/learn/integrations.md)             | OpenAI, Anthropic, LangChain, Mastra                  |

Upgrading from 1.x? See the [changelog](packages/core/CHANGELOG.md).

## Contributing

```bash
npm ci
npm run validate
```

Read the [conventions](docs/conventions) before you open a pull request. Report vulnerabilities as [SECURITY.md](SECURITY.md) describes.

## License

[Apache-2.0](LICENSE)
