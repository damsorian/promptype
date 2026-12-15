---
'promptype': major
'promptype-cli': major
---

Remove token estimation and cost configuration. Promptype no longer measures tokens or cost.

**promptype**

- Removed `countTokens()`, `metadata.estimatedTokens`, `ComponentMetadata.estimatedTokens` and the `js-tiktoken` dependency. Estimates used an OpenAI tokenizer and were inaccurate for other providers.
- Removed `CostConfig`, `PromptypeConfig.defaultCost`, the `Promptype#defaultCost` property and `CompositionEntry.cost`. The registry now rejects unknown options, so a config that still passes `defaultCost` or `cost` fails when it is created instead of being ignored.
- Removed the TOON token metrics `originalTokens`, `optimizedTokens` and `reduction`. `OptimizationMetadata` keeps `keysOptimized`, and TOON optimization itself is unchanged.

**promptype-cli**

- Preview headers no longer show the `Estimated Input Cost` block, the static and dynamic token breakdown, or the `Estimated Tokens` line.

**Migration:**

- Remove `defaultCost` and `cost` from `promptype.config.ts`.
- To measure real tokens and cost after a call, use the usage reported by your provider (for example `response.usage`) or the observability of your framework.
- To check the size of a prompt before sending it, use your provider's token counting endpoint or a tokenizer for your model on `prompt.asString()`.
- In JavaScript, reading a removed field returns `undefined` instead of throwing (for example `metadata.estimatedTokens * price` is `NaN`). Search your code for `estimatedTokens`, `countTokens`, `originalTokens`, `optimizedTokens` and `reduction`.
