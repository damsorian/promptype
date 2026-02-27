# Composition Patterns

Composition patterns enforce structure and validation rules across components.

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
  maxTokens: 4096,
});
```

Apply it with `pattern` in `createPromptComposition`.
