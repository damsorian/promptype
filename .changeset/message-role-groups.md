---
'promptype': major
'promptype-cli': major
---

Group components by message role. Role groups replace `messageRoles`.

- An item of `components` can be `{ role, components }`. `asMessages()` returns one message for each group, and components outside a group are `system`.
- With groups, `asString('system')` returns only the text of that role. `asString()` without a role does not compile. It throws when TypeScript does not know the groups: in JavaScript, or with a composition from the registry or typed as `PromptComposition`.
- Removed the `messageRoles` option of `createPromptComposition`. A composition that still passes it throws.
- `composition.components` has the role groups, so another composition can reuse them.
- A value in `components` that is not a component, such as an `undefined` import, throws an error with its position.
- `promptype-cli`: previews of prompts with roles show each message under its role.

A component missing from `messageRoles` disappeared from `asMessages()` without a warning, and TypeScript did not check its keys.

**Migration:** put the components in groups.

```ts
// Before
createPromptComposition({
  id: 'assistant',
  components: [role, task],
  messageRoles: { role: 'system', task: 'user' },
});

// After
createPromptComposition({
  id: 'assistant',
  components: [
    { role: 'system', components: [role] },
    { role: 'user', components: [task] },
  ],
});
```

- The components of a group are one message. For one message per component, use one group for each.
- A component without a role was left out of `asMessages()`. Outside a group, it is now part of a `system` message.
- Replace `asString()` with `asString('system')` or another role, or use `asMessages()` for the whole prompt.
