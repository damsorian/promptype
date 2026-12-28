# 🧱 Components

A component is one part of a prompt: a key, an optional Zod schema and a template.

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

| Option          | What it does                                                             |
| --------------- | ------------------------------------------------------------------------ |
| `key`           | Required. Identifies the component in wrappers and patterns              |
| `template`      | Required. A string with `{{field}}`, or a function that returns a string |
| `schema`        | Zod object with the input. Without it, the component takes no input      |
| `contextSchema` | Zod object with the `context` fields that the template uses              |
| `optimizer`     | Writes objects and arrays in a compact format                            |
| `description`   | Documents the purpose of the component                                   |

Use `render()` to test a component. It takes no argument when no field is required. In your application, join components with `createPromptComposition()` and call its `build()`.

---

## 📝 String Templates

`{{field}}` inserts a field of the schema. The template is checked when you create the component, so these throw:

- ❌ A placeholder that is not a field, such as a typo. Paths like `{{user.name}}` are not supported.
- ❌ An optional field without a default, or a field that accepts `null` (`z.any()` and `z.unknown()` do): they would leave a blank.
- ❌ Any other `{{` or `}}`.

Values are inserted as they are:

- Dates use the ISO format, and other objects use JSON.
- An empty string leaves a blank. Reject it with `.min(1)`.
- `render()` and `build()` throw when a value is `null`, `undefined` or a function, for example after a transform.

Checks and transforms of the schema must be synchronous. Run async ones first, and pass the result.

---

## ⚙️ Function Templates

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

customer.render({ user: { name: 'Alice' } }).content;
// Customer: Alice
```

| Parameter   | What it contains                                                 |
| ----------- | ---------------------------------------------------------------- |
| `input`     | The validated data                                               |
| `context`   | The `context` of `build()`: values that are not input, see below |
| `optimized` | The compact version of the fields, when `optimizer` is set       |

### Context

Some values belong to the request and not to one prompt, such as the language of the user. Declare them in `contextSchema`, and the template gets them typed and validated:

```ts
const language = createPromptComponent({
  key: 'language',
  contextSchema: z.object({ language: z.enum(['English', 'Spanish']) }),
  template: ({ context }) => `Answer in ${context.language}.`,
});

language.render({}, { language: 'Spanish' }).content;
// Answer in Spanish.
```

- The context is the second argument of `render()`, and the `context` option of `build()`.
- The template gets only the declared fields. String templates read the input, not the context.
- Without `contextSchema`, a template has no `context`. Reading it does not compile, and it throws in JavaScript.
- The schema checks the type, not the intent: a value is inserted without escaping. Prefer `z.enum()` to `z.string()`.

Schemas and templates are synchronous. Load data first, then pass it as input.

---

## 🫥 Optional Sections

A component that returns `''` is left out of the prompt, with its wrapper and message:

```ts
const note = createPromptComponent({
  key: 'note',
  schema: z.object({ note: z.string().optional() }),
  template: ({ input }) => (input.note ? `Note: ${input.note}` : ''),
});
```

---

## 🗜️ Compact Data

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
