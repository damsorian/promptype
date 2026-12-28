# 🗂️ Registry

The registry lists your compositions in one place. Your application finds them by id, and the CLI writes a preview of each one.

```ts
import { createPromptComponent, createPromptComposition, Promptype } from 'promptype';
import { z } from 'zod';

const greeting = createPromptComposition({
  id: 'greeting',
  components: [
    createPromptComponent({
      key: 'greeting',
      schema: z.object({ name: z.string() }),
      template: 'Greet {{name}}.',
    }),
  ],
});

const farewell = createPromptComposition({
  id: 'farewell',
  components: [createPromptComponent({ key: 'farewell', template: 'Say goodbye.' })],
});

const registry = new Promptype({
  compositions: [
    farewell,
    {
      composition: greeting,
      fixtures: { alice: { name: 'Alice' } },
    },
  ],
});
```

- ✅ Pass a composition, or an object with the composition and its fixtures
- ✅ Fixtures are example inputs for the CLI; they do not change `build()`
- ✅ `context`, next to `fixtures`, is the example context of a composition
- ✅ Each composition needs a unique `id`: a duplicate throws

---

## 🔎 Find a Composition

```ts
const entry = registry.getComposition('greeting');

entry?.composition.build({ name: 'Alice' }).asString();
// Greet Alice.
```

| Method               | Returns                          |
| -------------------- | -------------------------------- |
| `getComposition(id)` | The entry, or `undefined`        |
| `getCompositions()`  | A new array with all the entries |

The input of a composition found by id is not typed: Zod validates it when you call `build()`, but TypeScript cannot check it. Import the composition directly when you know which one you need, and use the registry when the id comes from data.
