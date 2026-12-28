# 🧩 Compositions

A composition joins components, in order, into one prompt.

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
  template: '{{task}}',
});

const assistant = createPromptComposition({
  id: 'assistant',
  components: [role, task],
  componentWrapper: 'xml',
});

const prompt = assistant.build({ role: 'data analyst', task: 'Explain the trend' });

prompt.asString();
// <role>
// You are a data analyst.
// </role>
// <task>
// Explain the trend
// </task>
```

Leave out the input when no field is required: `build()`. Invalid input throws an `Error` that lists each invalid field. Its `cause` is the Zod error.

Pass `components` as an inline array. A variable such as `const list = [role, task]` loses the input types. Each component needs its own `key`: a duplicate throws.

---

## 💬 Messages

Group components with `{ role, components }` to choose the role of each message:

```ts
const chat = createPromptComposition({
  id: 'chat',
  components: [
    { role: 'system', components: [role] },
    { role: 'user', components: [task] },
  ],
});

const chatPrompt = chat.build({ role: 'data analyst', task: 'Explain the trend' });

chatPrompt.asMessages();
// [
//   { role: 'system', content: 'You are a data analyst.' },
//   { role: 'user', content: 'Explain the trend' },
// ]

chatPrompt.asString('system');
// You are a data analyst.
```

- Roles are `system`, `user` and `assistant`. Each group is one message, in order.
- Components outside a group are `system`. Without groups, `asMessages()` returns one `system` message with the whole prompt.
- With groups, `asString()` needs a role, so instructions and user text are never joined by accident. Without one, it does not compile. It throws when TypeScript does not know the groups: in JavaScript, or with a composition from the registry.
- A group cannot contain another group.
- A group whose components all render empty has no message, so find messages by `role`, not by position. If every component is empty, the result is `[]`.

Add the messages of the conversation in your code, or let your framework do it.

---

## 🎁 Wrappers

`componentWrapper` marks where each component starts and ends:

| Value              | Output for the key `task`   |
| ------------------ | --------------------------- |
| `'none'` (default) | Only the content            |
| `'xml'`            | `<task>` … `</task>`        |
| `'markdown'`       | `## Task`, then the content |
| `'brackets'`       | `[TASK]` … `[/TASK]`        |

Or write your own:

```ts
createPromptComposition({
  id: 'custom-wrapper',
  components: [role, task],
  componentWrapper: { before: (key) => `--- ${key} ---\n` },
});
```

Add `after` to close the wrapper. `before` must return a string; an empty one adds nothing. Components are separated by a line break.

---

## 🔒 Untrusted Input

Promptype inserts values without escaping. A user can write `</task>` or new instructions in a field, and the model will see them.

- Put user text in a `user` group. A component outside a group is `system`, also when you add it later.
- Pass each field by name. `build(request.body)` lets the sender fill any field of the prompt.
- Context values are inserted the same way, often in a `system` message. Use `z.enum()` when you can, and do not pass `request.body` as the context.
- Limit the size with `.max()`, and reject or clean values with `.refine()` or `.transform()`.
- `prompt.metadata.inputData` holds the whole input. Keep it out of your logs if it is sensitive.

---

## 🔗 Shared Fields

Two components can use the same field if they share the schema constant. Different schemas for one field throw, even if they look the same.

```ts
const language = z.enum(['English', 'Spanish']);

const tone = createPromptComponent({
  key: 'tone',
  schema: z.object({ language }),
  template: 'Write like a native {{language}} speaker.',
});

const output = createPromptComponent({
  key: 'output',
  schema: z.object({ language }),
  template: 'Answer in {{language}}.',
});

createPromptComposition({ id: 'localized', components: [tone, output] }).build({
  language: 'Spanish',
});
```

---

## ⚖️ Rules Between Fields

`augmentSchema` adds rules or fields to the combined schema. It cannot change a component field; do that in the component.

```ts
const source = createPromptComponent({
  key: 'source',
  schema: z.object({ source: z.string() }),
  template: 'Translate from {{source}}.',
});

const target = createPromptComponent({
  key: 'target',
  schema: z.object({ target: z.string() }),
  template: 'Translate to {{target}}.',
});

createPromptComposition({
  id: 'translation',
  components: [source, target],
  augmentSchema: (schema) =>
    schema.refine((data) => data.source !== data.target, { message: 'Use two languages' }),
});
```

Templates do not receive the fields it adds. Use the context for that.

---

## 🌐 Context

Pass the values of the request, such as the language of the user, in `context`. The composition joins the `contextSchema` of its components, as it does with the input:

```ts
const answerLanguage = createPromptComponent({
  key: 'language',
  contextSchema: z.object({ language: z.enum(['English', 'Spanish']) }),
  template: ({ context }) => `Answer in ${context.language}.`,
});

const localizedAssistant = createPromptComposition({
  id: 'localized-assistant',
  components: [role, answerLanguage],
});

localizedAssistant.build({ role: 'data analyst' }, { context: { language: 'Spanish' } }).asString();
// You are a data analyst.
// Answer in Spanish.
```

- `build()` requires `context` when a declared field is required. A missing or invalid value does not compile, and it throws at runtime.
- The object can have other fields, so every prompt of a request can take the same one. In an object literal, TypeScript reports the fields that no component declares.
- Two components can declare the same field if they share the schema constant.
