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

> **Prompts are part of your system. Build them like the rest of your code.**
> A TypeScript framework to build the prompts of agentic systems from typed, reusable components.

![Three agents share one policy component. Its text changes once, npx promptype build writes the three prompts again, and the pull request shows the old and the new line in each one.](docs/assets/demo.gif)

---

## 🎯 Why Promptype?

An agentic system runs on dozens of prompts: one per agent, per step, per handoff. They share policies, take live data and change every week. Promptype turns each part into a typed component that you validate, reuse, version and improve on its own.

- **Validated:** every prompt declares its inputs. Wrong or missing data stops before the model call.
- **Reusable:** agents import the same policy. You maintain it in one place.
- **Mandatory:** a pattern defines the sections an agent's prompt must have. Without them, it is not created.
- **Versioned:** prompts live in git, and each pull request shows the final text that changed.

Promptype builds the prompt. Mastra, LangChain or your own code runs the agent.

---

## 🚀 Quick Start

```bash
npm install promptype zod
```

This is the system prompt of an agent that handles refunds in an online store. A component is a template, with a [Zod](https://zod.dev) schema when it takes data. A composition joins components into a prompt:

```ts
import { createPromptComponent, createPromptComposition } from 'promptype';
import { z } from 'zod';

// 1. Define the components
const refundsRole = createPromptComponent({
  key: 'role',
  template: 'You are the refunds agent of an online store.',
});

const customer = createPromptComponent({
  key: 'customer',
  schema: z.object({ plan: z.enum(['free', 'pro']), openOrders: z.number().int() }),
  template: 'Customer plan: {{plan}}. Open orders: {{openOrders}}.',
});

const policies = createPromptComponent({
  key: 'policies',
  template: 'Never promise a refund date.',
});

// 2. Compose the prompt of the agent
const refundsAgent = createPromptComposition({
  id: 'refunds-agent',
  components: [refundsRole, customer, policies],
});

// 3. Build it with typed input
refundsAgent.build({ plan: 'pro', openOrders: 2 }).asString();
// You are the refunds agent of an online store.
// Customer plan: pro. Open orders: 2.
// Never promise a refund date.
```

Leave out a field, or pass a plan that does not exist, and it does not compile:

```ts
refundsAgent.build({ plan: 'pro' });
// ❌ Property 'openOrders' is missing

refundsAgent.build({ plan: 'gold', openOrders: 2 });
// ❌ Type '"gold"' is not assignable to type '"free" | "pro"'
```

Then give the prompt to your agent. See [Integrations](#-integrations) for Mastra and LangChain.

---

## 📦 Packages

| Package                                                        | What it does                                    | Install                        | Node.js           |
| -------------------------------------------------------------- | ----------------------------------------------- | ------------------------------ | ----------------- |
| [`promptype`](https://www.npmjs.com/package/promptype)         | Components, compositions, patterns and registry | `npm install promptype zod`    | 22.12+            |
| [`promptype-cli`](https://www.npmjs.com/package/promptype-cli) | Writes your prompts to files, to review them    | `npm install -D promptype-cli` | 22.18+ (or 23.6+) |

Requires TypeScript 5.4+ and Zod 4.6.6+.

---

## 🧩 Core Primitives

The examples below continue the online store of the Quick Start.

### 1. Components

**One part of a prompt: a key, a schema and a template.**

```ts
const escalation = createPromptComponent({
  key: 'escalation',
  schema: z.object({ reasons: z.array(z.string()).default([]) }),
  // A function template, for conditions and lists
  template: ({ input }) =>
    input.reasons.length > 0
      ? `Hand over to a person when:\n${input.reasons.map((reason) => `- ${reason}`).join('\n')}`
      : '',
});

escalation.render({ reasons: ['The customer asks for one', 'The order is lost'] }).content;
// Hand over to a person when:
// - The customer asks for one
// - The order is lost
```

- ✅ String templates with `{{field}}`, checked when the component is created: a typo throws
- ✅ Function templates for conditions, lists and nested data
- ✅ A component that returns `''` is left out of the prompt, with its wrapper and message
- ✅ Static components, without a schema
- ✅ Values of the request, such as the language, typed and validated with `contextSchema`

### 2. Compositions

**Components, in order, joined into one prompt.** A second agent reuses the same parts:

```ts
const shippingRole = createPromptComponent({
  key: 'role',
  template: 'You are the shipping agent of an online store.',
});

const shippingAgent = createPromptComposition({
  id: 'shipping-agent',
  components: [shippingRole, customer, policies], // customer and policies are the same ones
  componentWrapper: 'xml',
});

shippingAgent.build({ plan: 'free', openOrders: 1 }).asString();
// <role>
// You are the shipping agent of an online store.
// </role>
// <customer>
// Customer plan: free. Open orders: 1.
// </customer>
// <policies>
// Never promise a refund date.
// </policies>
```

Edit `policies`, and both agents change.

A composition can also return messages, one for each group of components with a role. This step reads the ticket and chooses the agent:

```ts
const instructions = createPromptComponent({
  key: 'instructions',
  template: 'Classify the ticket. Answer only "refunds" or "shipping".',
});

const ticket = createPromptComponent({
  key: 'ticket',
  schema: z.object({ ticket: z.string().min(1).max(5000) }),
  template: '{{ticket}}',
});

const triage = createPromptComposition({
  id: 'triage',
  components: [
    { role: 'system', components: [instructions] },
    { role: 'user', components: [ticket] },
  ],
});

triage.build({ ticket: 'Where is my package?' }).asMessages();
// [
//   { role: 'system', content: 'Classify the ticket. Answer only "refunds" or "shipping".' },
//   { role: 'user', content: 'Where is my package?' },
// ]
```

- ✅ Input type inferred from the components
- ✅ Output as text or as `system`, `user` and `assistant` messages
- ✅ XML, Markdown, brackets or custom wrappers
- ✅ Extra fields, and rules between fields, with `augmentSchema`

### 3. Patterns

**The mandatory components of a prompt, and their order.**

```ts
import { createCompositionPattern } from 'promptype';

const supportAgent = createCompositionPattern({
  id: 'support-agent',
  components: [{ key: 'role' }, { key: 'customer' }, { key: 'policies' }],
});

createPromptComposition({
  id: 'returns-agent',
  components: [refundsRole, customer], // policies is missing
  pattern: supportAgent,
});
// Error: [Promptype] Composition "returns-agent" does not match pattern "support-agent".
// > Missing required components: policies
```

The error is thrown when the composition is created, before any prompt is built. A pattern checks the compositions that declare it.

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
    triage,
    {
      composition: refundsAgent,
      // Example inputs, used only by the CLI
      fixtures: { pro: { plan: 'pro', openOrders: 2 } },
    },
  ],
});

registry.getComposition('refunds-agent')?.composition;
```

- ✅ Find a composition by id, when the id comes from data
- ✅ The same list gives the CLI what it needs to write the previews

### 5. Compact Data

**Arrays of objects in [TOON](https://github.com/toon-format/toon), which writes the keys once instead of once per item.**

```ts
const orders = createPromptComponent({
  key: 'orders',
  schema: z.object({ orders: z.array(z.object({ id: z.string(), status: z.string() })) }),
  optimizer: { toon: true },
  template: 'Latest orders:\n{{optimized.orders}}',
});

orders.render({
  orders: [
    { id: 'A-1001', status: 'delivered' },
    { id: 'A-1002', status: 'shipped' },
  ],
}).content;
// Latest orders:
// [2]{id,status}:
//   A-1001,delivered
//   A-1002,shipped
```

---

## 🔌 Integrations

`asString()` returns a string and `asMessages()` returns `{ role, content }` objects, so there are no adapters to install.

### Mastra

Pass a function to `instructions`, so the prompt is built and validated for each request:

```ts
import { Agent } from '@mastra/core/agent';
import { RequestContext } from '@mastra/core/request-context';

const agent = new Agent({
  id: 'refunds-agent',
  name: 'Refunds agent',
  model: 'openai/gpt-6.2-sol',
  instructions: ({ requestContext }) =>
    refundsAgent
      .build({ plan: requestContext.get('plan'), openOrders: requestContext.get('openOrders') })
      .asString(),
});

const requestContext = new RequestContext();
requestContext.set('plan', 'pro');
requestContext.set('openOrders', 2);

await agent.generate('Where is my refund?', { requestContext });
```

### LangChain

```ts
import { createAgent } from 'langchain';

const agent = createAgent({
  model: 'openai:gpt-6.2-sol',
  tools: [],
  systemPrompt: refundsAgent.build({ plan: 'pro', openOrders: 2 }).asString(),
});

await agent.invoke({ messages: [{ role: 'user', content: 'Where is my refund?' }] });
```

### Model providers

Without a framework, send the text of each role with the client of your provider. These examples send the triage step:

```ts
const triagePrompt = triage.build({ ticket: 'Where is my package?' });
```

#### OpenAI

```ts
import OpenAI from 'openai';

const openai = new OpenAI();

await openai.responses.create({
  model: 'gpt-6.2-sol',
  instructions: triagePrompt.asString('system'),
  input: triagePrompt.asString('user'),
});
```

#### Gemini

```ts
import { GoogleGenAI } from '@google/genai';

const gemini = new GoogleGenAI({});

await gemini.interactions.create({
  model: 'gemini-4-hydrogen',
  system_instruction: triagePrompt.asString('system'),
  input: triagePrompt.asString('user'),
});
```

#### Claude

```ts
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic();

await anthropic.messages.create({
  model: 'claude-opus-5-6',
  max_tokens: 16000,
  system: triagePrompt.asString('system'),
  messages: [{ role: 'user', content: triagePrompt.asString('user') }],
});
```

### Several steps

When one prompt needs the response of another, build each one when you need it. `ask` is your function that calls the model:

```ts
const team = await ask(triage.build({ ticket: question }).asMessages());
const agent = team === 'refunds' ? refundsAgent : shippingAgent;
const answer = await ask([
  { role: 'system', content: agent.build({ plan: 'pro', openOrders: 2 }).asString() },
  { role: 'user', content: question },
]);
```

---

## 🛠️ CLI

List your prompts, with example inputs, in `promptype.config.ts`:

```ts
import { Promptype } from 'promptype';
import { refundsAgent } from './prompts.ts';

export default new Promptype({
  compositions: [
    {
      composition: refundsAgent,
      fixtures: {
        pro: { plan: 'pro', openOrders: 2 },
      },
    },
  ],
});
```

```bash
npx promptype build
# writes .promptype/builds/refunds-agent_pro.txt
```

Commit the previews. When someone edits a component, the pull request shows what the model will read, in every prompt that uses it:

```diff
 You are the refunds agent of an online store.
 Customer plan: pro. Open orders: 2.
-Never promise a refund date.
+Never promise a refund date. Offer store credit first.
```

- ✅ One file per prompt and example, without calling a model
- ✅ Placeholders and a warning for the fields an example leaves out
- ✅ Exit code `1` when a complete example does not build, for CI
- ✅ Previews that no example generates anymore are deleted (`--no-clean` keeps them)

---

## 🛡️ Type Safety & Validation

TypeScript checks the data you write. Zod checks the data that arrives at runtime:

```ts
refundsAgent.build(JSON.parse('{ "plan": "gold", "openOrders": 2 }'));
// Error: [Promptype] Validation failed for Composition "refunds-agent"
//
//   Issue 1:
//     Path: plan
//     Problem: Invalid option: expected one of "free"|"pro"
//     Code: invalid_value
```

The error is thrown before you call the model. Its `cause` is the original `ZodError`.

---

## 🤔 When to Use It

| Your situation                                               | Use                                                                      |
| ------------------------------------------------------------ | ------------------------------------------------------------------------ |
| One fixed prompt                                             | A template literal                                                       |
| Several prompts that share parts, or take data that can fail | Promptype                                                                |
| Agents and workflows in Mastra, LangChain or your own code   | Promptype for the prompts, and the framework for tools, memory and steps |
| Many agents, written by several people                       | Promptype, with patterns, the registry and previews in pull requests     |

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
| [07 Integrations](docs/learn/07_integrations.md)             | OpenAI, Gemini, Claude, LangChain, Mastra          |

To run a complete project, see [examples/basic](examples/basic). Upgrading from an earlier version? See the [changelog](packages/core/CHANGELOG.md).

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
