# Chains

A chain builds several prompts in order, when each one needs the response of the previous one. You call the model; the chain tracks the step.

In this example, `ask` is your function that sends a prompt and returns the text of the response.

```ts
import { createPromptChain, createPromptComponent, createPromptComposition } from 'promptype';
import { z } from 'zod';

const draft = createPromptComposition({
  id: 'draft',
  components: [
    createPromptComponent({
      key: 'draft',
      schema: z.object({ topic: z.string() }),
      template: 'Write a paragraph about {{topic}}.',
    }),
  ],
});

const refine = createPromptComposition({
  id: 'refine',
  components: [
    createPromptComponent({
      key: 'refine',
      schema: z.object({ text: z.string() }),
      template: 'Make this text shorter:\n{{text}}',
    }),
  ],
});

async function writeAbout(topic: string) {
  const chain = createPromptChain({ id: 'writing', steps: [draft, refine] });

  const first = chain.current({ topic });
  if (!first) return;
  const text = await ask(first.asString());

  const second = chain.next({ text });
  if (!second) return;
  return ask(second.asString());
}
```

- `current(data)` builds the current step. `next(data)` moves to the following step and builds it, so it takes the input of that step.
- Both return `null` when no step is left. Call `next({})` once more after the last step to mark the chain as completed.
- If `next()` rejects the data, the chain stays where it was.
- TypeScript does not check the input of the steps; each composition validates it when it runs.
- Steps run in order, without loops or branches, and each composition can appear once.

**Create one chain per request.** A chain shared between requests mixes their steps.

Responses go into the next prompt without escaping. If one step reads [untrusted input](compositions.md#untrusted-input), treat its response as untrusted too.

## State

| Member                | Returns                                             |
| --------------------- | --------------------------------------------------- |
| `chain.completed`     | `true` when every step is done                      |
| `chain.progress`      | `{ current, total, percentage }` of completed steps |
| `chain.getHistory()`  | Completed steps, with their time                    |
| `chain.getNextStep()` | The following composition, or `null`                |
| `chain.reset()`       | Nothing; goes back to the first step                |

## Required steps

A chain pattern checks, when you create the chain, that some steps are present and in order. It compares the `id` of each composition.

```ts
import { createChainPattern } from 'promptype';

const writingPattern = createChainPattern({
  id: 'writing',
  steps: [{ id: 'draft' }, { id: 'refine' }],
});

createPromptChain({ id: 'post', steps: [draft, refine], pattern: writingPattern });
```

Built-in patterns:

| Pattern                               | Step ids                                                     |
| ------------------------------------- | ------------------------------------------------------------ |
| `DRAFT_CRITIQUE_REFINE_PATTERN`       | `draft`, `critique`, `refine`                                |
| `CHAIN_REACT_PATTERN`                 | `thought`, `action`, `observation`                           |
| `CHAIN_OF_DENSITY_PATTERN`            | `initial`, `compress-1`, `compress-2`, `compress-3`, `final` |
| `RESEARCH_OUTLINE_WRITE_EDIT_PATTERN` | `research`, `outline`, `write`, `edit`                       |
| `ANALYSIS_HYPOTHESIS_TEST_PATTERN`    | `analysis`, `hypothesis`, `test`, `conclusion`               |
