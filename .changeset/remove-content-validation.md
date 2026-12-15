---
'promptype': major
---

Remove content validation. Composition patterns are now structural only.

- Removed the `validation` option from components and pattern components (`required`, `optional`, `forbidden`, `maxTokens` and `custom` rules).
- Removed `maxTokens` from composition patterns.
- Removed the exported `ContentValidation` type.
- Components and patterns now reject unknown options with an error that names the option and lists the valid ones. Configs that still pass the removed options (for example from JavaScript, a variable or an `as` cast) fail at creation instead of being ignored.
- Patterns check that the required components are present and in order, when the composition is created. Extra components are still allowed.

**Migration:** Promptype no longer checks the content of rendered prompts. The removed rules checked the rendered text, so moving them to Zod is not equivalent: Zod checks the input data.

- To validate input data, use Zod refinements in the component schema (`.refine()`, `.min()`, `.max()`).
- To keep a rule on the rendered text (for example forbidden or required terms), check the output of `build()` yourself:

```ts
const prompt = composition.build(data);
const text = prompt.asString();

if (/\b(diagnose|prescribe)\b/i.test(text)) {
  throw new Error('Prompt contains a forbidden term');
}
```

This is a coarse filter, not a security boundary: a whole-word, case-insensitive match misses inflections (`diagnosis`), look-alike or zero-width characters and non-ASCII word edges. It also runs on the whole prompt, wrappers included, while the old rules ran on each component's content. To check one component, test `component.render(data).content`.

- To limit the size of user input, use `.max()` on the strings in the component schema.
- Cover templates with unit tests that assert on `asString()`.
