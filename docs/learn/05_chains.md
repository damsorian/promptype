# Chains

A chain orchestrates multiple compositions as ordered steps.

## Create a Chain

```typescript
import { createPromptChain } from 'promptype';

const chain = createPromptChain({
  id: 'analysis-flow',
  steps: [draftComposition, critiqueComposition, refineComposition],
});
```

## Runtime API

- `chain.current(data, context?)`
- `chain.next(data, context?)`
- `chain.reset()`
- `chain.progress`
- `chain.getHistory()`

## Example

```typescript
const first = chain.current(data);
const second = chain.next(data);
const third = chain.next(data);
```
