---
'promptype': minor
---

Validate the context, and leave out the input when it is not needed.

- `createPromptComponent` accepts a `contextSchema`. The template gets a typed and validated context, and `build()` and `render()` require it when a field is required. Without it, the context works as before.
- `render()` and `build()` take no argument when no input field is required: `policies.render()` instead of `policies.render({})`.
- `build()` throws when its options have an unknown name, such as a typo in `context`. Before, it ignored them.
- A registry entry accepts an example `context`, which `promptype-cli` uses for the previews.
