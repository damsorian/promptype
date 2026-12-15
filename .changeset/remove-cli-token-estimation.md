---
'promptype-cli': major
---

Remove token and cost estimates from previews. Headers no longer show the `Estimated Input Cost` block, the static and dynamic token breakdown, or the `Estimated Tokens` line.

**Migration:** remove `defaultCost` and `cost` from `promptype.config.ts`; `promptype` 2 rejects them.
