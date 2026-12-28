---
'promptype': major
'promptype-cli': major
---

Validate the context, and leave out the input when it is not needed.

- `createPromptComponent` accepts a `contextSchema`. The template gets only the fields that it declares, typed and validated.
- A template that reads the context without a `contextSchema` does not compile, and throws in JavaScript. Before, it got the whole object without validation, and a missing value printed `undefined`.
- `build()` and `render()` require the context when a field is required. `build()` accepts fields that no component declares, so several prompts can take the same object.
- `render()` and `build()` take no argument when no input field is required: `policies.render()` instead of `policies.render({})`.
- `build()` throws when its options have an unknown name, such as a typo in `context`. Before, it ignored them.
- Components and compositions made with promptype 2.x cannot be mixed with 3.x: they throw a clear error.
- A registry entry accepts an example `context`. `promptype-cli` builds the previews with it, lists its fields in the header, and uses placeholders for the missing ones.

**Migration:** declare the context fields that each template uses.

```ts
// Before
createPromptComponent({
  key: 'language',
  template: ({ context }) => `Answer in ${context?.language}.`,
});

// After
createPromptComponent({
  key: 'language',
  contextSchema: z.object({ language: z.enum(['English', 'Spanish']) }),
  template: ({ context }) => `Answer in ${context.language}.`,
});
```
