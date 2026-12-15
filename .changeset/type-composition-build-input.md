---
'promptype': major
'promptype-cli': patch
---

Type the input of `composition.build()`.

**promptype**

- `createPromptComposition` infers the input type of `build()` from the component schemas, in order, and from `augmentSchema` when present. Missing or mistyped fields are compile errors, and editors autocomplete the input. Runtime validation is unchanged.
- `PromptComposition` takes the input type as a parameter: `PromptComposition<TInput = unknown>`. Plain `PromptComposition` (in arrays, the registry and chains) still accepts any composition and `unknown` data.
- New exported types: `ComposableComponent`, `InferredShape` and `InferredSchema`. `PromptCompositionConfig` is generic, and `components` accepts readonly arrays.
- `augmentSchema` receives the typed inferred schema. `PromptComposition` no longer declares the `augmentSchema` property, which was never set on created compositions.
- `composition.components` is now `readonly ComposableComponent[]`: it keeps `key`, `schema`, `render`, `optimizer` and `description`, but not `template`, and it cannot be mutated.
- Components created without a schema take no input: `render()` accepts only `{}` (new exported type `EmptyShape`), instead of any record.
- Removed the remaining `any` types from compositions.
- Requires TypeScript 5.4 or later.

**Migration:**

- TypeScript code that passed incomplete or mistyped data to `build()` now fails to compile; fix the data or the schemas. To keep an untyped input, annotate the composition as `PromptComposition`.
- Calls that pass data to `render()` of a component without a schema, or to `build()` of a composition whose components have no schema, now fail to compile; pass `{}` or add a schema.
- Code that read `template` from `composition.components` must keep its own reference to the component.

**promptype-cli**

- Removed `any` and the undeclared `zod` type import from fixture analysis.
