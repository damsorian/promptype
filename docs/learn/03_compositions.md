# Compositions

A composition combines multiple components into one prompt definition.

## Create a Composition

```typescript
import { createPromptComposition } from 'promptype';

const composition = createPromptComposition({
  id: 'medical-analysis',
  components: [roleComponent, contextComponent, taskComponent],
  componentWrapper: 'xml',
  messageRoles: {
    role: 'system',
    task: 'user',
  },
});
```

## Build a Prompt

```typescript
const prompt = composition.build({
  role: 'doctor',
  context: 'Patient with persistent fever',
  task: 'Provide differential diagnosis',
});
```

### Typed Input

The input type of `build()` is inferred from the component schemas, so TypeScript checks it at compile time and your editor autocompletes it:

```typescript
composition.build({ role: 'doctor', context: '...' }); // ❌ Type error: task is missing
```

- With `augmentSchema`, the input type comes from the augmented schema. Fields with `.default()` are optional.
- Pass the components inline (or as an `as const` tuple) to keep the inference. Any other array (for example `const list = [role, task]`) gives an untyped `Record<string, unknown>` input.
- A component without a schema takes no input: its `render()` accepts only `{}`.

Runtime validation with Zod still runs on every `build()`, for data that TypeScript cannot check (for example, parsed JSON).

Name the fields you pass. Don't give `build()` a whole object from a request, such as `composition.build(request.body)`: its sender could then fill any field of the prompt, including the ones you meant to set yourself.

Limit the size of input from end users with `.max()` on its strings and arrays: Promptype renders all of it.

### Fields Shared by Components

Two components can use the same field if they use the same schema. Declare it once:

```typescript
const locale = z.enum(['en', 'es']);

const toneComponent = createPromptComponent({
  key: 'tone',
  schema: z.object({ locale }),
  template: 'Use the tone of {{locale}} readers.',
});

const languageComponent = createPromptComponent({
  key: 'language',
  schema: z.object({ locale }),
  template: 'Answer in {{locale}}.',
});
```

Two different schemas for one field throw when the composition is created, even if they look alike. Share the constant, or rename one of the fields.

### Extend the Schema

`augmentSchema` adds fields, or rules between fields, to the schema inferred from the components:

```typescript
const composition = createPromptComposition({
  id: 'translation',
  components: [sourceComponent, targetComponent],
  augmentSchema: (schema) =>
    schema
      .extend({ requestId: z.string() })
      .refine((data) => data.source !== data.target, { message: 'The languages must differ' }),
});
```

- Added fields are validated and kept in `prompt.metadata.inputData`, but templates do not receive them. To give templates a value that is not in their schema, use `context`.
- Redefining or removing a component field throws, because components render their fields with their own schema. Put defaults, limits and transforms in the component schema.
- Transforms can run twice, in the composition schema and in the component, so keep them free of side effects.

## Output APIs

- `prompt.asString()`
- `prompt.asMessages()`

## Components That Render Empty

A component that renders an empty string is left out of the prompt: no separator, no wrapper and no message. Use it to omit a section when a value is absent:

```typescript
const noteComponent = createPromptComponent({
  key: 'note',
  schema: z.object({ note: z.string().optional() }),
  template: ({ input }) => (input.note ? `Note: ${input.note}` : ''),
});
```

- Only the empty string is skipped. Content with spaces or line breaks is kept as it is.
- When every component renders empty, `asString()` returns `''` and `asMessages()` returns `[]`. With `messageRoles`, it is enough that every mapped component renders empty for `asMessages()` to return `[]`. Check for it before calling a model if that can happen.
- The number of messages depends on the input, so find a message by its `role`, not by its position: if the system component renders empty, the first message is the next one. To make a section mandatory, reject empty values in the component schema (for example with `.trim().min(1)`).
- Patterns check which components the composition has when it is created, not what they render.

## `asMessages()` Behavior

- Without `messageRoles`, `asMessages()` returns one message:
  `{ role: 'system', content: prompt.asString() }`, or `[]` when the prompt is empty
- With `messageRoles`, only mapped component keys are included as messages. A key that is not a component, or a role other than `system`, `user` or `assistant`, throws when the composition is created
- `componentWrapper` is applied to both `asString()` and `asMessages()`

Wrappers do not escape content: a value that contains `</task>` or `## Rules` can change the structure the model sees. Validate or sanitize untrusted input in the component schema (for example, reject it with `.refine()` or clean it with `.transform()`) when that matters.

## Build Options

```typescript
const prompt = composition.build(data, {
  context: { locale: 'en-US' },
});
```

`context` reaches function templates as it is: it is not validated or typed. Pass only values you trust.

## Metadata

```typescript
prompt.metadata.id;
prompt.metadata.inputData;
prompt.metadata.components;
```

`metadata.components` has one entry per component of the composition, in order, including those left out of the prompt because they render empty.

`metadata.inputData` holds the whole input. Leave it out of your logs if it can contain personal or confidential data.
