---
'promptype': patch
---

Make two errors clear.

- A custom `componentWrapper` whose functions do not return text throws, and names the component. Before, the prompt could say `undefined`.
- When a check or transform of a schema is async or throws, the error names the component or composition and the field. Before, the original error came without them; now it is the `cause`.
