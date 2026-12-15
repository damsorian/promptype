---
'promptype': major
---

Render the same data with and without TOON, and fail clearly when a value has no text form.

- String templates insert a `Date` in ISO format without quotes, and a `Map` or a `Set` as JSON. Before, dates had quotes, and `Map` and `Set` rendered as `{}`.
- TOON uses the JSON form of each value. Before, class instances rendered as `null`.
- Empty objects and values nested more than 20 levels deep are not optimized, and use JSON. Before, an empty object rendered as an empty string, and deep nesting multiplied the size of the prompt.
- A value that cannot be converted (a circular reference, or a `bigint` inside an object) throws an error that names the component.
- `createPromptComponent` rejects unknown or invalid optimizer options, a missing template, and keys that are not strings. Templates that do not return a string, such as async ones, throw.
- `render()` accepts the input type of the schema, so fields with a default are optional.
- `optimized` is typed with the fields of the schema as `string | undefined`, because a field is not always optimized.
- Validation errors have the `ZodError` as their `cause`, list the problems of each union option, escape control and invisible characters, and show at most 20 issues; `cause` has all of them. `formatValidationError()` no longer adds quotes around its label.
- The registry rejects entries that are not compositions, and `getCompositions()` returns a new array.
- New exported types: `ChainPatternConfig`, `ComponentRenderResult`, `MessageRole`, `TemplateFunction` and `TemplateFunctionParams`.

**Migration:**

- Update snapshots with dates, `Map` or `Set` values.
- In function templates, write `optimized.users ?? JSON.stringify(input.users)`.
- Update code that compares the text of validation errors; read `error.cause` instead.
