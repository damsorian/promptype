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

## `asMessages()` Behavior

- Without `messageRoles`, `asMessages()` returns one message:
  `{ role: 'system', content: prompt.asString() }`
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
