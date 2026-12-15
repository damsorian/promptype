# Components

A component is the smallest prompt unit.

## Create a Component

```typescript
import { createPromptComponent } from 'promptype';
import { z } from 'zod';

const roleComponent = createPromptComponent({
  key: 'role',
  schema: z.object({ role: z.string() }),
  template: 'You are a {{role}}.',
  description: 'Defines assistant role',
});
```

## Core Fields

- `key`: unique component key
- `schema`: optional Zod schema (defaults to empty object)
- `template`: string template or function
- `optimizer`: optional optimization config
- `description`: optional documentation

## Template Forms

String template:

```typescript
template: 'Task: {{task}}';
```

Function template:

```typescript
template: ({ input, context }) => `Task: ${input.task} (${context?.env ?? 'default'})`;
```

### String Template Rules

String templates are checked when the component is created, so no `{{placeholder}}` and no unintended blank reaches the model:

- Each placeholder (`{{key}}`, `{{input.key}}` or `{{optimized.key}}`) must match a schema field. A typo, or leftover `{{` or `}}`, throws.
- A field that accepts `null` throws, because a default does not replace `null`. This includes `z.any()` and `z.unknown()`. Remove `.nullable()` or map `null` to text with `.transform()`.
- An optional field needs a default in the schema:

```typescript
schema: z.object({
  task: z.string(),
  note: z.string().optional().default('none'),
}),
template: 'Task: {{task}}. Note: {{note}}',
```

- To omit text when a value is absent, use a function template:

```typescript
template: ({ input }) => (input.note ? `Note: ${input.note}` : ''),
```

Values are inserted as they are: a value that contains `{{other}}` or `$&` is not interpreted. Dates are inserted in ISO format and other objects as JSON, with a `Map` as an object and a `Set` as an array. An empty string is inserted as it is; reject it in the schema with `.min(1)` if the text needs a value.

Placeholders name a top-level field; paths such as `{{user.name}}` are not supported. Use a function template for them. `{{optimized.key}}` falls back to the input value when the optimizer does not optimize `key`.

## Render

```typescript
const result = roleComponent.render({ role: 'security reviewer' });
console.log(result.content);
```

Schemas and templates are synchronous: async refinements, async transforms and async templates throw. Load the data first and pass it as input.

Use `render()` for component-level validation and output.
Prefer `composition.build()` in production.
