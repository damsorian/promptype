---
'promptype': major
---

Leave components that render an empty string out of the prompt.

- `asString()` no longer adds a separator or a wrapper for a component whose content is `''`. Before, the prompt got a stray blank line or an empty `<tag>\n\n</tag>`.
- `asMessages()` no longer returns a message for it. When every component (or, with `messageRoles`, every mapped component) renders empty, it returns `[]`. Before, it returned messages with empty content or only a wrapper.
- Only the empty string is skipped; content with spaces or line breaks is kept as it is.
- `metadata.components` still lists every component of the composition, including the skipped ones. Pattern checks are unchanged.

**Migration:**

- Update tests and snapshots that expect the blank line or the empty wrapper.
- Find messages by `role`, not by position: if the system component renders empty, `asMessages()[0]` is now the next message. To make a section mandatory, reject empty values in the component schema (for example with `.trim().min(1)`).
- If every component that produces a message can render empty, check that `asMessages()` is not empty before calling a model.
- If you used a component with an empty template to get a blank line or only the wrapper's text, render that text from the template instead.
