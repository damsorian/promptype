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

- When two components use the same schema key, the later component's type wins, like the runtime merge (Promptype also warns about it).
- With `augmentSchema`, the input type comes from the augmented schema. Fields with `.default()` are optional.
- Each component also validates its own fields with its own schema, so `augmentSchema` can add fields and constraints but not relax a component's. Put defaults for component fields in the component schema.
- Pass the components inline (or as an `as const` tuple) to keep the inference. Any other array (for example `const list = [role, task]`) gives an untyped `Record<string, unknown>` input.
- A component without a schema takes no input: its `render()` accepts only `{}`.

Runtime validation with Zod still runs on every `build()`, for data that TypeScript cannot check (for example, parsed JSON).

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
- With `messageRoles`, only mapped component keys are included as messages
- `componentWrapper` is applied to both `asString()` and `asMessages()`

Wrappers do not escape content: a value that contains `</task>` or `## Rules` can change the structure the model sees. Validate or sanitize untrusted input in the component schema (for example with `.refine()`) when that matters.

## Build Options

```typescript
const prompt = composition.build(data, {
  context: { locale: 'en-US' },
});
```

## Metadata

```typescript
prompt.metadata.id;
prompt.metadata.inputData;
prompt.metadata.components;
```

`metadata.components` has one entry per component of the composition, in order, including those left out of the prompt because they render empty.
