# Chain Patterns

Chain patterns validate step structure for multi-step workflows.

## Use a Prebuilt Pattern

```typescript
import { createPromptChain, DRAFT_CRITIQUE_REFINE_PATTERN } from 'promptype';

const chain = createPromptChain({
  id: 'writing-flow',
  steps: [draftComposition, critiqueComposition, refineComposition],
  pattern: DRAFT_CRITIQUE_REFINE_PATTERN,
});
```

## Custom Pattern

```typescript
import { createChainPattern } from 'promptype';

const custom = createChainPattern({
  id: 'custom-flow',
  steps: [{ id: 'analyze' }, { id: 'plan' }, { id: 'execute' }],
});
```

Use patterns to keep chain definitions consistent and predictable.
