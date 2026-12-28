# ✨ promptype

[![npm version](https://img.shields.io/npm/v/promptype.svg)](https://www.npmjs.com/package/promptype)
[![CI](https://github.com/damsorian/promptype/actions/workflows/ci.yml/badge.svg)](https://github.com/damsorian/promptype/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/damsorian/promptype/blob/main/LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.12.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4%2B-blue.svg)](https://www.typescriptlang.org/)

> **Prompts are part of your system. Build them like the rest of your code.**
> A TypeScript framework to build the prompts of agentic systems from typed, reusable components.

![Three agents share one policy component. Its text changes once, npx promptype build writes the three prompts again, and the pull request shows the old and the new line in each one.](https://raw.githubusercontent.com/damsorian/promptype/main/docs/assets/demo.gif)

---

## 📦 Install

```bash
npm install promptype zod
```

Requires Node.js 22.12+, TypeScript 5.4+ and Zod 4.6.6+.

---

## 🚀 Quick Start

A component is a template, with a [Zod](https://zod.dev) schema when it takes data. A composition joins components into a prompt:

```ts
import { createPromptComponent, createPromptComposition } from 'promptype';
import { z } from 'zod';

const role = createPromptComponent({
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

const refundsAgent = createPromptComposition({
  id: 'refunds-agent',
  components: [role, customer, policies],
});

refundsAgent.build({ plan: 'pro', openOrders: 2 }).asString();
// You are the refunds agent of an online store.
// Customer plan: pro. Open orders: 2.
// Never promise a refund date.
```

Promptype returns the prompt. Your code, or a framework such as Mastra or LangChain, calls the model.

---

## 🧩 What's Inside

- ✅ **Components**: a typed schema and a template, reused across prompts
- ✅ **Compositions**: input type inferred from the components, output as text or chat messages
- ✅ **Patterns**: the mandatory sections of a prompt, with RACE, CO-STAR, RISEN and others built in
- ✅ **Registry**: all your prompts in one place
- ✅ **Compact data**: arrays of objects in [TOON](https://github.com/toon-format/toon)
- ✅ **Previews**: the final text of each prompt in a file, with [`promptype-cli`](https://www.npmjs.com/package/promptype-cli)

Promptype does not count tokens or escape the values it inserts.

---

## 📚 Learn More

- [README](https://github.com/damsorian/promptype#readme): every feature, with examples
- [Guides](https://github.com/damsorian/promptype/tree/main/docs/learn): one topic each, in reading order
- [Changelog](https://github.com/damsorian/promptype/blob/main/packages/core/CHANGELOG.md): how to upgrade from an earlier version

---

## 📄 License

Apache-2.0
