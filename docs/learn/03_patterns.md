# 📐 Patterns

A pattern is a structure your prompts must follow: which components they need, and in which order. It is checked when you create the composition, before any prompt is built.

```ts
import {
  createCompositionPattern,
  createPromptComponent,
  createPromptComposition,
} from 'promptype';
import { z } from 'zod';

const role = createPromptComponent({
  key: 'role',
  template: 'You are a support agent.',
});

const policy = createPromptComponent({
  key: 'policy',
  template: 'Never promise a refund date.',
});

const task = createPromptComponent({
  key: 'task',
  schema: z.object({ question: z.string().max(2000) }),
  template: 'Answer the customer:\n{{question}}',
});

const supportPattern = createCompositionPattern({
  id: 'support',
  components: [
    { key: 'role' },
    { key: 'policy', description: 'What the agent must not do' },
    { key: 'task' },
  ],
});

createPromptComposition({
  id: 'refund',
  components: [role, policy, task], // Without policy, this throws
  pattern: supportPattern,
});
```

- ✅ The required components must be present, in the order of the pattern
- ✅ Extra components are allowed
- ✅ Components are matched by `key`

A pattern checks which components a composition has, not their text: one that renders empty still counts.

---

## 📚 Built-in Patterns

The keys of your components must match the keys of the pattern:

| Pattern                    | Keys                                                            | Use it for                        |
| -------------------------- | --------------------------------------------------------------- | --------------------------------- |
| `RTF_PATTERN`              | `role`, `task`, `format`                                        | Everyday, well-defined tasks      |
| `RACE_PATTERN`             | `role`, `action`, `context`, `expectation`                      | Tasks that need background        |
| `COSTAR_PATTERN`           | `context`, `objective`, `style`, `tone`, `audience`, `response` | Writing for an audience           |
| `RISEN_PATTERN`            | `role`, `instructions`, `steps`, `endGoal`, `narrowing`         | Tasks with a procedure and limits |
| `CRISPE_PATTERN`           | `capacity`, `insight`, `statement`, `personality`, `experiment` | Exploring several options         |
| `FEW_SHOT_PATTERN`         | `instruction`, `examples`, `task`                               | Teaching a format with examples   |
| `CHAIN_OF_THOUGHT_PATTERN` | `task`, `reasoning`, `constraints`                              | Models without built-in reasoning |

```ts
import { RTF_PATTERN } from 'promptype';

const format = createPromptComponent({
  key: 'format',
  template: 'Answer in one paragraph.',
});

createPromptComposition({
  id: 'short-answer',
  components: [role, task, format],
  pattern: RTF_PATTERN,
});
```
