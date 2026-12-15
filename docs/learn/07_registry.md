# Registry

`Promptype` is the central registry for compositions and fixtures.

## Create a Registry

```typescript
import { Promptype } from 'promptype';

export default new Promptype({
  compositions: [
    medicalDiagnosis,
    {
      composition: codeReview,
      fixtures: {
        complete: { role: 'reviewer', task: 'audit dependencies' },
        partial: { role: 'reviewer' },
      },
    },
  ],
});
```

## Composition Entry

- `composition`: prompt definition
- `fixtures`: fixture map for CLI previews

## Runtime Methods

- `registry.getCompositions()`
- `registry.getComposition(id)`
