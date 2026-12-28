# 👋 Introduction

Promptype builds LLM prompts from typed, reusable components. It returns the prompt; your code or your framework calls the model.

---

## 💡 The Main Ideas

| Piece           | What it is                                             |
| --------------- | ------------------------------------------------------ |
| **Component**   | One part of a prompt: a key, a Zod schema, a template  |
| **Composition** | Components, in order, joined into one prompt           |
| **Pattern**     | The components a prompt must have, and their order     |
| **Registry**    | The list of your prompts, for your application and CLI |
| **Preview**     | A text file with the final prompt, written by the CLI  |

Components and compositions are enough to start. Add the others when you need them.

---

## 📦 Install

```bash
npm install promptype zod
```

Requires Node.js 22.12+, TypeScript 5.4+ and Zod 4.6.6+.

---

## 🚀 Your First Prompt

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
  schema: z.object({ task: z.string().max(2000) }),
  template: 'Task: {{task}}',
});

const assistant = createPromptComposition({
  id: 'assistant',
  components: [
    { role: 'system', components: [role] },
    { role: 'user', components: [task] },
  ],
});

const prompt = assistant.build({ role: 'data analyst', task: 'Explain the trend' });
```

Read it as chat messages, or as the text of one role:

```ts
prompt.asMessages();
// [
//   { role: 'system', content: 'You are a data analyst.' },
//   { role: 'user', content: 'Task: Explain the trend' },
// ]

prompt.asString('system');
// You are a data analyst.
```

When no field has text from users, `components: [role, task]` is enough, and `asString()` returns the whole prompt.

---

## 🛡️ What Is Checked, and When

| When                     | What                                                                                                      |
| ------------------------ | --------------------------------------------------------------------------------------------------------- |
| You write the code       | TypeScript checks the input and context of `build()`                                                      |
| You create a component   | Each `{{placeholder}}` is a field that cannot be missing or `null`                                        |
| You create a composition | The shared fields, the message roles and the pattern                                                      |
| You build a prompt       | Zod validates the data and the context. If one is invalid, `build()` throws and the model is never called |
