# ✨ promptype

[![npm version](https://img.shields.io/npm/v/promptype.svg)](https://www.npmjs.com/package/promptype)
[![CI](https://github.com/mindtone-ai/promptype/actions/workflows/ci.yml/badge.svg)](https://github.com/mindtone-ai/promptype/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/mindtone-ai/promptype/blob/main/LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.12.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4%2B-blue.svg)](https://www.typescriptlang.org/)

> **Build LLM prompts from reusable components.**
> A TypeScript framework to write each part once, reuse it across hundreds of prompts, and check it before the model reads it.

---

## 📦 Install

```bash
npm install promptype zod
```

Requires Node.js 22.12+, TypeScript 5.4+ and Zod 4.6.6+.

---

## 🚀 Quick Start

A component is a [Zod](https://zod.dev) schema and a template. A composition joins components into a prompt:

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

Promptype returns the prompt. Your code, or a framework such as Mastra or LangChain, calls the model.

---

## 🧩 What's Inside

- ✅ **Components**: a typed schema and a template, reused across prompts
- ✅ **Compositions**: input type inferred from the components, output as text or chat messages
- ✅ **Patterns**: the sections a prompt must have, with RACE, CO-STAR, RISEN and others built in
- ✅ **Registry**: all your prompts in one place
- ✅ **Compact data**: arrays of objects in [TOON](https://github.com/toon-format/toon)
- ✅ **Previews**: the final text of each prompt in a file, with [`promptype-cli`](https://www.npmjs.com/package/promptype-cli)

Promptype does not count tokens or escape the values it inserts.

---

## 📚 Learn More

- [README](https://github.com/mindtone-ai/promptype#readme): every feature, with examples
- [Guides](https://github.com/mindtone-ai/promptype/tree/main/docs/learn): one topic each, in reading order
- [Changelog](https://github.com/mindtone-ai/promptype/blob/main/packages/core/CHANGELOG.md): how to upgrade from 1.x

---

## 📄 License

Apache-2.0
