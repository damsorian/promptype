---
'promptype': major
---

Update the built-in patterns.

- Added `RTF_PATTERN`, `RISEN_PATTERN` and `CRISPE_PATTERN`.
- `RACE_PATTERN` requires `expectation` instead of `examples`. The E in RACE usually stands for Expectation.
- Removed `COMPOSITION_REACT_PATTERN` and `PREBUILT_PATTERNS.REACT`. In ReAct, the thought, the action and the observation happen while an agent runs; they are not sections of a prompt.

**Migration:** rename the `examples` component of a RACE prompt to `expectation` if that is what it describes. To keep a previous structure, define it in your code:

```ts
const racePattern = createCompositionPattern({
  id: 'race',
  components: [{ key: 'role' }, { key: 'action' }, { key: 'context' }, { key: 'examples' }],
});

const reactPattern = createCompositionPattern({
  id: 'react',
  components: [{ key: 'thought' }, { key: 'action' }, { key: 'observation' }],
});
```
