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
  template: 'Users:\n{{optimized.users}}',
});
```

To change the format, pass [TOON options](https://github.com/toon-format/toon) instead of `true`, for example `toon: { delimiter: '|' }`. Invalid options throw when the component is created.

## Result

TOON is more compact than JSON for arrays of objects, because it does not repeat the keys for every item.

Both formats show the same data: values are converted to JSON first, so a date is its ISO text and a `Map` is an object.

Values with nothing to optimize are not in `optimized`: primitives, arrays of primitives, and empty arrays or objects. Neither are values nested more than 20 levels deep, because the indentation would make them larger than JSON. `{{optimized.users}}` uses the input value in that case; in a function template, write `optimized.users ?? JSON.stringify(input.users)`.

See which keys were optimized on:

- `component.render(...).metadata.optimization`
- `prompt.metadata.components[].optimization` when using compositions
