---
'promptype': major
---

Reject compositions that cannot work, when they are created.

- Two components can define the same field only with the same schema instance. Before, different schemas printed a warning, and `build()` could reject every input.
- `augmentSchema` can add fields and rules between fields, but not redefine or remove a component field. Before, a redefined field changed `metadata.inputData` but never the prompt.
- `messageRoles` rejects keys that are not components and unknown roles. Before, a typo left the component out of the messages.
- Compositions reject unknown options and invalid `componentWrapper` values.
- Components receive only their own fields, so `z.strictObject()` works in a composition with other components, and `z.looseObject()` no longer receives their fields.
- Patterns are frozen, and reject invalid component keys.

**Migration:**

- Declare a shared field once (`const locale = z.enum(['en', 'es'])`) and use that constant in every component, or rename one of the fields.
- Move defaults, limits and transforms that `augmentSchema` applied to component fields into the component schema.
- Remove `messageRoles` keys that do not match a component.
