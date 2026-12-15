# Components

A component is one part of a prompt: a key, an optional Zod schema and a template. The key identifies it in wrappers, message roles and patterns.

```ts
import { createPromptComponent } from 'promptype';
import { z } from 'zod';

const task = createPromptComponent({
  key: 'task',
  schema: z.object({ task: z.string(), tone: z.string().default('neutral') }),
  template: 'Task: {{task}}\nTone: {{tone}}',
});

task.render({ task: 'Summarize the report' }).content;
// Task: Summarize the report
// Tone: neutral
```

Use `render()` to test a component. In your application, build the whole [composition](compositions.md).

## String templates

`{{field}}` inserts a field of the schema. Templates are checked when you create the component, so these throw:

- A placeholder that is not a field, such as a typo. Paths like `{{user.name}}` are not supported.
- An optional field without a default, or a field that accepts `null` (`z.any()` and `z.unknown()` do): they would leave a blank.
- Any other `{{` or `}}`.

Values are inserted as they are. Dates use the ISO format, and other objects use JSON. An empty string leaves a blank; reject it with `.min(1)`. `render()` and `build()` throw when a value is `null`, `undefined` or a function, for example after a transform.

## Function templates

Use a function for conditions, nested fields or literal braces:

```ts
const customer = createPromptComponent({
  key: 'customer',
  schema: z.object({
    user: z.object({ name: z.string() }),
    note: z.string().optional(),
  }),
  template: ({ input }) =>
    input.note
      ? `Customer: ${input.user.name}\nNote: ${input.note}`
      : `Customer: ${input.user.name}`,
});
```

A component that returns `''` is left out of the prompt, with its wrapper and message.

Functions also receive `context`, an option of `build()`. It is not validated, so pass only values you trust.

Schemas and templates are synchronous. Load data first, then pass it as input.

## Compact data

Set `toon` and use `{{optimized.field}}` to insert objects and arrays in [TOON](https://github.com/toon-format/toon), which does not repeat the keys of each item:

```ts
const users = createPromptComponent({
  key: 'users',
  schema: z.object({
    users: z.array(z.object({ id: z.number(), name: z.string() })).max(100),
  }),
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

`{{optimized.users}}` falls back to JSON when TOON does not apply: empty values, lists of plain values, or more than 20 levels of nesting. In a function template, write the fallback yourself: `optimized.users ?? JSON.stringify(input.users)`.
