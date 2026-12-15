# Composition Patterns

Composition patterns enforce a structure: the required components must be present, in the pattern's order. Extra components are allowed. The pattern is checked when the composition is created.

## Use a Prebuilt Pattern

```typescript
import { createPromptComposition, RACE_PATTERN } from 'promptype';

const composition = createPromptComposition({
  id: 'race-example',
  components: [roleComponent, actionComponent, contextComponent, expectationComponent],
  pattern: RACE_PATTERN,
});
```

## Create a Custom Pattern

```typescript
import { createCompositionPattern } from 'promptype';

const customPattern = createCompositionPattern({
  id: 'custom-structure',
  components: [
    { key: 'role' },
    { key: 'task' },
    { key: 'rules' },
  ],
});
```

Apply it with `pattern` in `createPromptComposition`.
