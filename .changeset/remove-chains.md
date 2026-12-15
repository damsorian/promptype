---
'promptype': major
---

Remove chains. Promptype builds prompts; your code or your framework runs the steps.

- Removed `createPromptChain`, `createChainPattern` and `PREBUILT_CHAIN_PATTERNS`.
- Removed the chain patterns `DRAFT_CRITIQUE_REFINE_PATTERN`, `CHAIN_REACT_PATTERN`, `CHAIN_OF_DENSITY_PATTERN`, `RESEARCH_OUTLINE_WRITE_EDIT_PATTERN` and `ANALYSIS_HYPOTHESIS_TEST_PATTERN`.
- Removed the types `PromptChain`, `PromptChainConfig`, `ChainHistory`, `ChainProgress`, `ChainPattern`, `ChainPatternStep` and `PrebuiltChainPatternName`.

A chain did not call the model, its state could mix between requests, and it did not check the types of the input.

**Migration:** build each composition when you need it. TypeScript now checks the input of every step:

```ts
// Before
const chain = createPromptChain({ id: 'writing', steps: [draft, refine] });
const text = await ask(chain.current({ topic })!.asString());
const result = await ask(chain.next({ text })!.asString());

// After
const text = await ask(draft.build({ topic }).asString());
const result = await ask(refine.build({ text }).asString());
```

If you used the history or the progress, keep them in your code or in the workflow of your framework. `CHAIN_OF_THOUGHT_PATTERN` and `COMPOSITION_REACT_PATTERN` are composition patterns and stay.
