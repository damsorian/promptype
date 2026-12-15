---
'promptype': major
---

Update the requirements and `@toon-format/toon`.

- Requires Node.js 22.12 or later. The declared minimum was 22.0.
- Requires Zod 4.6.6 or later. Earlier versions have a known vulnerability (GHSA-mrhx-c7xc-m3w5).
- `@toon-format/toon` 4.4 writes arrays whose nested objects have the same keys as a table, for example `[2]{id,p{a}}:`. Before, each item took several lines. Other output is unchanged.
- `OptimizerConfig.toon` accepts TOON 4 `EncodeOptions`: `delimiter`, `indentSize` and `replacer`. The `keyFolding` option no longer exists, and `indent` is deprecated in favor of `indentSize`.
- Function values in string templates render as an empty string instead of the function's source code.
- Removed the `tslib` dependency and the source maps, which pointed to files that were not published. The package includes its license.

**Migration:** update Node.js and Zod, remove `keyFolding`, and update snapshots of prompts that use TOON with nested objects.
