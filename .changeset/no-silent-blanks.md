---
'promptype': major
---

Reject values that would leave a blank in the prompt.

- A `{{placeholder}}` throws when its value is `null`, `undefined`, a function or an object without a JSON form, for example because a `.transform()` returned it. Before, it rendered empty.
- A component rejects a schema field named `__proto__`, which could not reach the template.
- A pattern rejects a component whose key is not a string.
- Long validation messages no longer cut an emoji in two, and show unpaired surrogates as `\u{…}`.

**Migration:** return text from the transform (`value ?? 'none'`), or use a function template to omit the text.
