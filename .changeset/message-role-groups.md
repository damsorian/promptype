---
'promptype': minor
---

Group components by message role, and get the text of one role.

- An item of `components` can be `{ role, components }`. `asMessages()` returns one message for each group, and components outside a group are `system`.
- With groups, `asString('system')` returns only the text of that role. `asString()` without a role does not compile, and it throws in JavaScript.
- `messageRoles` is deprecated: it still works, and the next major version removes it. Replace `components: [role, task], messageRoles: { role: 'system', task: 'user' }` with `components: [{ role: 'system', components: [role] }, { role: 'user', components: [task] }]`.
- A value in `components` that is not a component, such as an `undefined` import, throws an error with its position.
