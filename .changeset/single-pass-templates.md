---
'promptype': major
---

Render string templates in a single pass and check them when a component is created.

- Each placeholder is replaced once and values are inserted literally. Before, a value containing `{{other}}` received the value of `other`, and `$$`, `$&`, `` $` `` and `$'` in values were interpreted as replacement patterns (`costs $$5` rendered `costs $5`). Keys with regex characters now resolve correctly.
- `createPromptComponent` checks string templates and throws for:
  - A placeholder that does not match a schema field, including extra keys allowed by `.passthrough()`. Before, it reached the model as `{{placeholder}}`.
  - An optional field without a default, or a field that accepts `null`. Before, they rendered empty.
  - Any leftover `{{` or `}}`, for example `{{ }}` or `{{#if x}}`. Before, they reached the model.
- `{{optimized.key}}` uses the input value when the optimizer does not optimize `key`. Before, the placeholder reached the model.
- `composition.build()` gives each component the original input, and the component parses its own fields with its own schema. Before, components parsed data already transformed by the composition schema, so a component with a `.transform()` failed inside `build()`. Component constraints always apply, also when another component or `augmentSchema` redefines a field.
- Documented that wrappers do not escape content.

**Migration:**

- Fix placeholders that do not match a schema field, and remove leftover `{{` or `}}`.
- Give optional fields used in string templates a default (`z.string().optional().default('')`), and remove `.nullable()` or map `null` with `.transform()`. To omit text when a value is absent, use a function template.
- Move defaults that `augmentSchema` added to a component field into the component schema.
- A template that must show literal braces needs a function template.
