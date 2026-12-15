# Chain Patterns

Chain patterns validate the steps of a chain when it is created: the required steps must be present, in the pattern's order. Extra steps are allowed.

## Use a Prebuilt Pattern

```typescript
import { createPromptChain, DRAFT_CRITIQUE_REFINE_PATTERN } from 'promptype';

const chain = createPromptChain({
  id: 'writing-flow',
  steps: [draftComposition, critiqueComposition, refineComposition],
  pattern: DRAFT_CRITIQUE_REFINE_PATTERN,
});
```

A step matches by the `id` of its composition: here, the compositions are `draft`, `critique` and `refine`.

Other prebuilt patterns: `CHAIN_REACT_PATTERN`, `CHAIN_OF_DENSITY_PATTERN`, `RESEARCH_OUTLINE_WRITE_EDIT_PATTERN` and `ANALYSIS_HYPOTHESIS_TEST_PATTERN`.

## Custom Pattern

```typescript
import { createChainPattern } from 'promptype';

const custom = createChainPattern({
  id: 'custom-flow',
  steps: [{ id: 'analyze' }, { id: 'plan' }, { id: 'execute' }],
});
```

Use patterns to keep chain definitions consistent and predictable.
