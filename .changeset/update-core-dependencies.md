---
'promptype': major
---

Update `@toon-format/toon` to 4.4.0 and `tslib` to 2.9.1.

- The TOON output for arrays of objects, nested objects, mixed arrays and strings is unchanged.
- `OptimizerConfig.toon` accepts TOON 4 `EncodeOptions`: `delimiter`, `indentSize` and `replacer`. The `keyFolding` option no longer exists, and `indent` is deprecated in favor of `indentSize`.
- Function values in string templates now render as an empty string instead of the function's source code.
