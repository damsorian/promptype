# Components Optimization

Promptype can serialize structured input data in a compact format (TOON) before it reaches the template.

## Enable Optimization

```typescript
import { createPromptComponent } from 'promptype';
import { z } from 'zod';

const usersComponent = createPromptComponent({
  key: 'users',
  schema: z.object({
    users: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        role: z.string(),
      }),
    ),
  }),
  optimizer: {
    toon: true,
  },
  template: ({ optimized }) => `Users:\n${optimized.users}`,
});
```

## Result

TOON is more compact than JSON for arrays of objects, because it does not repeat the keys for every item.

See which keys were optimized on:

- `component.render(...).metadata.optimization`
- `prompt.metadata.components[].optimization` when using compositions
