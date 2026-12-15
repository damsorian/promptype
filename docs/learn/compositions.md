# Compositions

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
  messageRoles: { role: 'system', task: 'user' },
});

const prompt = assistant.build({ role: 'data analyst', task: 'Explain the trend' });

prompt.asString();
// <role>
// You are a data analyst.
// </role>
// <task>
// Explain the trend
// </task>

prompt.asMessages();
// [
//   { role: 'system', content: '<role>\nYou are a data analyst.\n</role>' },
//   { role: 'user', content: '<task>\nExplain the trend\n</task>' },
// ]
```

Invalid input throws an `Error` that lists each invalid field. Its `cause` is the Zod error.

Pass `components` as an inline array. A variable such as `const list = [role, task]` loses the input types.

## Messages

- Without `messageRoles`, `asMessages()` returns one `system` message with the whole prompt.
- Roles are `system`, `user` and `assistant`.
- With `messageRoles`, it returns one message per listed component. The others appear only in `asString()`.
- A component that renders empty has no message, so find messages by `role`, not by position. If every component is empty, the result is `[]`.

## Wrappers

`componentWrapper` can be `'xml'`, `'markdown'`, `'brackets'`, `'none'` (default) or your own:

```ts
createPromptComposition({
  id: 'custom-wrapper',
  components: [role, task],
  componentWrapper: { before: (key) => `## ${key}\n` },
});
```

Add `after` to close the wrapper. Components are separated by a line break.

## Untrusted input

Promptype inserts values without escaping. A user can write `</task>` or new instructions in a field, and the model will see them.

- Put user text in `user` messages, not in `system`.
- Pass each field by name. `build(request.body)` lets the sender fill any field of the prompt.
- Limit the size with `.max()`, and reject or clean values with `.refine()` or `.transform()`.
- `prompt.metadata.inputData` holds the whole input. Keep it out of your logs if it is sensitive.

## Shared fields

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

## Rules between fields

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

Templates do not receive the fields it adds. Use `context` for that: `build(data, { context: { plan: 'free' } })`.

## Required structure

A pattern checks, when you create the composition, that some components are present and in order. Extra components are allowed.

```ts
import { createCompositionPattern } from 'promptype';

const supportPattern = createCompositionPattern({
  id: 'support',
  components: [{ key: 'role' }, { key: 'task' }],
});

createPromptComposition({
  id: 'refund',
  components: [role, task],
  pattern: supportPattern,
});
```

Built-in patterns, with the component keys they require:

| Pattern                    | Keys                                                            | Use it for                        |
| -------------------------- | --------------------------------------------------------------- | --------------------------------- |
| `RTF_PATTERN`              | `role`, `task`, `format`                                        | Everyday, well-defined tasks      |
| `RACE_PATTERN`             | `role`, `action`, `context`, `expectation`                      | Tasks that need background        |
| `COSTAR_PATTERN`           | `context`, `objective`, `style`, `tone`, `audience`, `response` | Writing for an audience           |
| `RISEN_PATTERN`            | `role`, `instructions`, `steps`, `endGoal`, `narrowing`         | Tasks with a procedure and limits |
| `CRISPE_PATTERN`           | `capacity`, `insight`, `statement`, `personality`, `experiment` | Exploring several options         |
| `FEW_SHOT_PATTERN`         | `instruction`, `examples`, `task`                               | Teaching a format with examples   |
| `CHAIN_OF_THOUGHT_PATTERN` | `task`, `reasoning`, `constraints`                              | Models without built-in reasoning |
