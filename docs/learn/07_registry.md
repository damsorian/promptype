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

- `composition`: prompt definition. Its `id` must be unique in the registry
- `fixtures`: fixture map for CLI previews

Without fixtures, pass the composition directly.

## Runtime Methods

- `registry.getCompositions()`: new array with every entry
- `registry.getComposition(id)`: the entry, or `undefined`. Its `composition.build()` input is not typed
