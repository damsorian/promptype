# Chains

A chain runs several compositions as ordered steps and keeps track of the current one.

## Create a Chain

A chain holds the state of one run, so create one per request or conversation. A function makes that easy:

```typescript
import { createPromptChain } from 'promptype';

const createAnalysisChain = () =>
  createPromptChain({
    id: 'analysis-flow',
    steps: [draftComposition, critiqueComposition, refineComposition],
  });
```

Don't share one chain between requests, for example as a module constant: their steps and history would mix.

## Run It

`current(data)` builds the prompt of the current step. `next(data)` marks that step as done and builds the prompt of the following one, so it takes the input of the step it moves to:

```typescript
const chain = createAnalysisChain();

const draftPrompt = chain.current({ topic: 'AI Ethics' });
const draft = await llm.invoke(draftPrompt.asString());

const critiquePrompt = chain.next({ draft });
const critique = await llm.invoke(critiquePrompt.asString());

const refinePrompt = chain.next({ draft, critique });
const result = await llm.invoke(refinePrompt.asString());

chain.next({}); // marks the last step as done and returns null
chain.completed; // true
```

- Both return `null` when there is no step to build, so with strict TypeScript check the result (or use `?.`) before calling `asString()`.
- The input of the steps is not typed; each composition validates it at runtime.
- If `next()` rejects the data, the chain stays on the same step, and you can call it again with valid data.

The response of one step becomes the input of the next, without escaping. If a step processes untrusted text, its response can carry instructions into the following prompts: treat it as untrusted input too, and validate it in the component schema.

## Runtime API

- `chain.current(data, context?)`: prompt of the current step
- `chain.next(data, context?)`: prompt of the following step
- `chain.reset()`: back to the first step, with an empty history
- `chain.completed`: whether every step is done
- `chain.progress`: `{ current, total, percentage }` of the steps done
- `chain.getHistory()`: steps done, with their time
- `chain.getCurrentIndex()`, `chain.getNextStep()`, `chain.getStep(index)`, `chain.getStepById(id)`
