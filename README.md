<div align="center">

<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo-light.svg" alt="Promptype" width="444">
  </picture>
</h1>

[![npm version](https://img.shields.io/npm/v/promptype.svg)](https://www.npmjs.com/package/promptype)
[![CI](https://github.com/damsorian/promptype/actions/workflows/ci.yml/badge.svg)](https://github.com/damsorian/promptype/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.12.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4%2B-blue.svg)](https://www.typescriptlang.org/)

</div>

> **Build LLM prompts from reusable components.**
> A TypeScript framework to write each part once, reuse it across hundreds of prompts, and check it before the model reads it.

---

## 🎯 Why Promptype?

Most prompts start like this:

```ts
const prompt = `You are a ${user.role}.
Review this code:
${code}`;
```

For one prompt, that is all you need. Then the project grows:

- `user.role` arrives as `undefined`. The model reads "You are a undefined." and answers anyway.
- The refund policy lives in forty prompts. Someone updates thirty-eight.
- A new prompt ships without the compliance section that all the others have.
- A pull request changes a helper. Nobody can tell which prompts changed, or what the model reads now.

None of these throws an error. You find out from the answers.

The rest of your code already has a solution for each one: types, shared modules, structure checks and diffs. Promptype applies them to prompts:

| When                         | What happens                                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| A value is missing           | TypeScript reports it. At runtime, `build()` throws before you call the model                     |
| Forty prompts share a policy | They import one component. You edit it once                                                       |
| A section is mandatory       | A pattern rejects the prompt that does not have it                                                |
| Someone changes a component  | With the CLI previews committed, the pull request shows the new text of every prompt that uses it |

---

## 🚀 Quick Start

```bash
npm install promptype zod
```

A component is a [Zod](https://zod.dev) schema and a template. A composition joins components into a prompt:

```ts
import { createPromptComponent, createPromptComposition } from 'promptype';
import { z } from 'zod';

// 1. Define reusable components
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

// 2. Compose them
const codeReview = createPromptComposition({
  id: 'code-review',
  components: [role, task],
  messageRoles: { role: 'system', task: 'user' },
});

// 3. Build with typed input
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

Leave out a field, and it does not compile:

```ts
codeReview.build({ role: 'security engineer' });
// ❌ Property 'code' is missing
```

Promptype stops there: it returns the prompt, and you send it with the client you already use.

---

## 📦 Packages

| Package                                                        | What it does                                    | Install                        | Node.js           |
| -------------------------------------------------------------- | ----------------------------------------------- | ------------------------------ | ----------------- |
| [`promptype`](https://www.npmjs.com/package/promptype)         | Components, compositions, patterns and registry | `npm install promptype zod`    | 22.12+            |
| [`promptype-cli`](https://www.npmjs.com/package/promptype-cli) | Writes your prompts to files, to review them    | `npm install -D promptype-cli` | 22.18+ (or 23.6+) |

Requires TypeScript 5.4+ and Zod 4.6.6+.

---

## 🧩 Core Primitives

The examples below reuse `role`, `task` and `codeReview` from the Quick Start.

### 1. Components

**One part of a prompt: a key, a schema and a template.**

```ts
const rules = createPromptComponent({
  key: 'rules',
  schema: z.object({ rules: z.array(z.string()).default([]) }),
  // A function template, for conditions and lists
  template: ({ input }) =>
    input.rules.length > 0 ? `Rules:\n${input.rules.map((rule) => `- ${rule}`).join('\n')}` : '',
});

rules.render({ rules: ['Explain each risk', 'Suggest a fix'] }).content;
// Rules:
// - Explain each risk
// - Suggest a fix
```

- ✅ String templates with `{{field}}`, checked when the component is created: a typo throws
- ✅ Function templates for conditions, lists and nested data
- ✅ A component that returns `''` is left out of the prompt, with its wrapper and message
- ✅ Static components, without a schema

### 2. Compositions

**Components, in order, joined into one prompt.**

```ts
const strictReview = createPromptComposition({
  id: 'strict-review',
  components: [role, rules, task], // role and task are the same ones code-review uses
  componentWrapper: 'xml',
});

strictReview
  .build({ role: 'security engineer', rules: ['Suggest a fix'], code: 'eval(input)' })
  .asString();
// <role>
// You are a security engineer.
// </role>
// <rules>
// Rules:
// - Suggest a fix
// </rules>
// <task>
// Review this code:
// eval(input)
// </task>
```

- ✅ Input type inferred from the components
- ✅ Output as text or as `system`, `user` and `assistant` messages
- ✅ XML, Markdown, brackets or custom wrappers
- ✅ Extra fields, and rules between fields, with `augmentSchema`

### 3. Patterns

**A structure your prompts must follow: which components, in which order.**

```ts
import { createCompositionPattern } from 'promptype';

const reviewPattern = createCompositionPattern({
  id: 'review',
  components: [{ key: 'role' }, { key: 'rules' }, { key: 'task' }],
});

createPromptComposition({
  id: 'team-review',
  components: [role, rules, task], // Without rules, this throws
  pattern: reviewPattern,
});
```

Built-in patterns:

| Pattern                    | Components                                            |
| -------------------------- | ----------------------------------------------------- |
| `RTF_PATTERN`              | Role, Task, Format                                    |
| `RACE_PATTERN`             | Role, Action, Context, Expectation                    |
| `COSTAR_PATTERN`           | Context, Objective, Style, Tone, Audience, Response   |
| `RISEN_PATTERN`            | Role, Instructions, Steps, End goal, Narrowing        |
| `CRISPE_PATTERN`           | Capacity, Insight, Statement, Personality, Experiment |
| `FEW_SHOT_PATTERN`         | Instruction, Examples, Task                           |
| `CHAIN_OF_THOUGHT_PATTERN` | Task, Reasoning, Constraints                          |

### 4. Registry

**All your prompts in one place, for your application and the CLI.**

```ts
import { Promptype } from 'promptype';

const registry = new Promptype({
  compositions: [
    strictReview,
    {
      composition: codeReview,
      // Example inputs, used only by the CLI
      fixtures: { security: { role: 'security engineer', code: 'eval(input)' } },
    },
  ],
});

registry.getComposition('code-review')?.composition;
```

- ✅ Find a composition by id, when the id comes from data
- ✅ The same list gives the CLI what it needs to write the previews

### 5. Compact Data

**Arrays of objects in [TOON](https://github.com/toon-format/toon), which writes the keys once instead of once per item.**

```ts
const users = createPromptComponent({
  key: 'users',
  schema: z.object({ users: z.array(z.object({ id: z.number(), name: z.string() })) }),
  optimizer: { toon: true },
  template: 'Users:\n{{optimized.users}}',
});

users.render({
  users: [
    { id: 1, name: 'Alice' },
    { id: 2, name: 'Bob' },
  ],
}).content;
// Users:
// [2]{id,name}:
//   1,Alice
//   2,Bob
```

---

## 🔌 Integrations

`asString()` returns a string and `asMessages()` returns `{ role, content }` objects, so there are no adapters to install.

### OpenAI

```ts
import OpenAI from 'openai';

const openai = new OpenAI();

await openai.chat.completions.create({ model: 'gpt-4o', messages: prompt.asMessages() });
```

### Anthropic

The system prompt goes apart from the messages:

```ts
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic();

await anthropic.messages.create({
  model: 'claude-opus-5-5',
  max_tokens: 16000,
  system: prompt
    .asMessages()
    .filter((message) => message.role === 'system')
    .map((message) => message.content)
    .join('\n'),
  messages: prompt
    .asMessages()
    .flatMap(({ role, content }) => (role === 'system' ? [] : [{ role, content }])),
});
```

### LangChain

```ts
import { ChatOpenAI } from '@langchain/openai';

const model = new ChatOpenAI({ model: 'gpt-4o' });

await model.invoke(prompt.asMessages().map(({ role, content }) => ({ type: role, content })));
```

### Mastra

```ts
import { Agent } from '@mastra/core/agent';

const reviewer = createPromptComposition({ id: 'reviewer', components: [role] });

const agent = new Agent({
  id: 'reviewer',
  name: 'Reviewer',
  model: 'anthropic/claude-opus-5-5',
  instructions: reviewer.build({ role: 'security engineer' }).asString(),
});

await agent.generate('Review this code: eval(input)');
```

### Several steps

When one prompt needs the response of another, build each one when you need it. `ask` is your function that calls the model, and `applyReview` is another composition:

```ts
const review = await ask(codeReview.build({ role: 'security engineer', code }).asString());
const fix = await ask(applyReview.build({ code, review }).asString());
```

---

## 🛠️ CLI

List your prompts, with example inputs, in `promptype.config.ts`:

```ts
import { Promptype } from 'promptype';
import { codeReview } from './prompts.ts';

export default new Promptype({
  compositions: [
    {
      composition: codeReview,
      fixtures: {
        security: { role: 'security engineer', code: 'eval(input)' },
      },
    },
  ],
});
```

```bash
npx promptype build
# writes .promptype/builds/code-review_security.txt
```

Commit the previews. When someone edits a component, the pull request shows what the model will read, in every prompt that uses it:

```diff
 You are a security engineer.
-Review this code:
+Review this code. Report only what an attacker can reach:
 eval(input)
```

- ✅ One file per prompt and example, without calling a model
- ✅ Placeholders and a warning for the fields an example leaves out
- ✅ Exit code `1` when a complete example does not build, for CI
- ✅ Previews that no example generates anymore are deleted (`--no-clean` keeps them)

---

## 🛡️ Type Safety & Validation

TypeScript checks the data you write. Zod checks the data that arrives at runtime:

```ts
codeReview.build(JSON.parse('{ "role": "security engineer" }'));
// Error: [Promptype] Validation failed for Composition "code-review"
//
//   Issue 1:
//     Path: code
//     Problem: Invalid input: expected string, received undefined
//     Code: invalid_type
```

The error is thrown before you call the model. Its `cause` is the original `ZodError`.

---

## 🤔 When to Use It

| Your situation                                               | Use                                                                  |
| ------------------------------------------------------------ | -------------------------------------------------------------------- |
| One fixed prompt                                             | A template literal                                                   |
| Several prompts that share parts, or take data that can fail | Promptype                                                            |
| Hundreds of business prompts, written by several people      | Promptype, with patterns, the registry and previews in pull requests |
| Tools, memory, retries or agents                             | An agent framework, and Promptype for its prompts                    |

Promptype does not call models, count tokens or escape the values it inserts. Put user text in `user` messages, and limit it in the schema.

---

## 📚 Guides

Each guide stands on its own. The numbers are the reading order.

| Guide                                                        | What it covers                                     |
| ------------------------------------------------------------ | -------------------------------------------------- |
| [00 Introduction](docs/learn/00_introduction.md)             | Install, first prompt, main ideas                  |
| [01 Components](docs/learn/01_components.md)                 | Templates, optional text, compact data             |
| [02 Compositions](docs/learn/02_compositions.md)             | Messages, wrappers, untrusted input, shared fields |
| [03 Patterns](docs/learn/03_patterns.md)                     | Built-in structures and your own                   |
| [04 Registry](docs/learn/04_registry.md)                     | All your prompts in one place                      |
| [05 Previews](docs/learn/05_previews.md)                     | Prompts as text files, options, CI                 |
| [06 Multi-step prompts](docs/learn/06_multi_step_prompts.md) | Prompts that use the response of the previous one  |
| [07 Integrations](docs/learn/07_integrations.md)             | OpenAI, Anthropic, LangChain, Mastra               |

To run a complete project, see [examples/basic](examples/basic). Upgrading from 1.x? See the [changelog](packages/core/CHANGELOG.md).

---

## 🤝 Contributing

Contributions are welcome: bug reports, features and integration guides.

```bash
npm ci
npm run validate
```

Read the [conventions](docs/conventions) before you open a pull request. Report vulnerabilities as [SECURITY.md](SECURITY.md) describes.

---

## 📄 License

[Apache-2.0](LICENSE) © 2026 Promptype
