# Changelog — promptype

## 3.0.1

### Patch Changes

- Add a demo to the README. It shows how one edited component updates every prompt that uses it. The code does not change.

## 3.0.0

### Major Changes

- 17333e6: Validate the context, and leave out the input when it is not needed.

  - `createPromptComponent` accepts a `contextSchema`. The template gets only the fields that it declares, typed and validated.
  - A template that reads the context without a `contextSchema` does not compile, and throws in JavaScript. Before, it got the whole object without validation, and a missing value printed `undefined`.
  - `build()` and `render()` require the context when a field is required. `build()` accepts fields that no component declares, so several prompts can take the same object.
  - `render()` and `build()` take no argument when no input field is required: `policies.render()` instead of `policies.render({})`.
  - `build()` throws when its options have an unknown name, such as a typo in `context`. Before, it ignored them.
  - 3.x rejects components and compositions made with promptype 2.x, with a clear error.
  - A registry entry accepts an example `context`. `promptype-cli` builds the previews with it, lists its fields in the header, and uses placeholders for the missing ones.

  **Migration:** declare the context fields that each template uses.

  ```ts
  // Before
  createPromptComponent({
    key: 'language',
    template: ({ context }) => `Answer in ${context?.language}.`,
  });

  // After
  createPromptComponent({
    key: 'language',
    contextSchema: z.object({ language: z.enum(['English', 'Spanish']) }),
    template: ({ context }) => `Answer in ${context.language}.`,
  });
  ```

  When several components use the same context field, declare its schema once and use that constant in all of them. Different schemas for one field throw.

- 77c5008: Group components by message role. Role groups replace `messageRoles`.

  - An item of `components` can be `{ role, components }`. `asMessages()` returns one message for each group, and components outside a group are `system`.
  - With groups, `asString('system')` returns only the text of that role. `asString()` without a role does not compile. It throws when TypeScript does not know the groups: in JavaScript, or with a composition from the registry or typed as `PromptComposition`.
  - Removed the `messageRoles` option of `createPromptComposition`. A composition that still passes it throws.
  - `composition.components` has the role groups, so another composition can reuse them.
  - A value in `components` that is not a component, such as an `undefined` import, throws an error with its position.
  - `promptype-cli`: previews of prompts with roles show each message under its role.

  A component missing from `messageRoles` disappeared from `asMessages()` without a warning, and TypeScript did not check its keys.

  **Migration:** put the components in groups.

  ```ts
  // Before
  createPromptComposition({
    id: 'assistant',
    components: [role, task],
    messageRoles: { role: 'system', task: 'user' },
  });

  // After
  createPromptComposition({
    id: 'assistant',
    components: [
      { role: 'system', components: [role] },
      { role: 'user', components: [task] },
    ],
  });
  ```

  - The components of a group are one message. For one message per component, use one group for each.
  - A component without a role was left out of `asMessages()`. Outside a group, it is now part of a `system` message.
  - Replace `asString()` with `asString('system')` or another role, or use `asMessages()` for the whole prompt.

### Patch Changes

- b3a4006: Make two errors clear.

  - A custom `componentWrapper` whose functions do not return text throws, and names the component. Before, the prompt could say `undefined`. An `after` that returns nothing still adds nothing.
  - When a check or transform of a schema is async or throws, the error names the component or composition and the field. Before, the original error came without them; now it is the `cause`.

## 2.0.2

### Patch Changes

- a5d2602: Update the repository links: the project moved to `damsorian/promptype`.

## 2.0.1

### Patch Changes

- f9131a7: Rewrite the package README with badges, features and links to the numbered guides.

## 2.0.0

### Major Changes

- fb5f437: Render the same data with and without TOON, and fail clearly when a value has no text form.

  - String templates insert a `Date` in ISO format without quotes, and a `Map` or a `Set` as JSON. Before, dates had quotes, and `Map` and `Set` rendered as `{}`.
  - TOON uses the JSON form of each value. Before, class instances rendered as `null`.
  - Empty objects and values nested more than 20 levels deep are not optimized, and use JSON. Before, an empty object rendered as an empty string, and deep nesting multiplied the size of the prompt.
  - A value that cannot be converted (a circular reference, or a `bigint` inside an object) throws an error that names the component.
  - `createPromptComponent` rejects unknown or invalid optimizer options, a missing template, and keys that are not strings. Templates that do not return a string, such as async ones, throw.
  - `render()` accepts the input type of the schema, so fields with a default are optional.
  - `optimized` is typed with the fields of the schema as `string | undefined`, because a field is not always optimized.
  - Validation errors have the `ZodError` as their `cause`, list the problems of each union option, escape control and invisible characters, and show at most 20 issues; `cause` has all of them. `formatValidationError()` no longer adds quotes around its label.
  - The registry rejects entries that are not compositions, and `getCompositions()` returns a new array.
  - New exported types: `ComponentRenderResult`, `MessageRole`, `TemplateFunction` and `TemplateFunctionParams`.

  **Migration:**

  - Update snapshots with dates, `Map` or `Set` values.
  - In function templates, write `optimized.users ?? JSON.stringify(input.users)`.
  - Update code that compares the text of validation errors; read `error.cause` instead.

- df7f03f: Reject values that would leave a blank in the prompt.

  - A `{{placeholder}}` throws when its value is `null`, `undefined`, a function or an object without a JSON form, for example because a `.transform()` returned it. Before, it rendered empty.
  - A component rejects a schema field named `__proto__`, which could not reach the template.
  - A pattern rejects a component whose key is not a string.
  - Long validation messages no longer cut an emoji in two, and show unpaired surrogates as `\u{…}`.

  **Migration:** return text from the transform (`value ?? 'none'`), or use a function template to omit the text.

- 12b2a74: Remove chains. Promptype builds prompts; your code or your framework runs the steps.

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

  If you used the history or the progress, keep them in your code or in the workflow of your framework. `CHAIN_OF_THOUGHT_PATTERN` is a composition pattern and stays.

- fe17162: Remove content validation. Composition patterns are now structural only.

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

- 4a6d56a: Remove token estimation and cost configuration. Promptype no longer measures tokens or cost.

  - Removed `countTokens()`, `metadata.estimatedTokens`, `ComponentMetadata.estimatedTokens` and the `js-tiktoken` dependency. Estimates used an OpenAI tokenizer and were inaccurate for other providers.
  - Removed `CostConfig`, `PromptypeConfig.defaultCost`, the `Promptype#defaultCost` property and `CompositionEntry.cost`. The registry now rejects unknown options, so a config that still passes `defaultCost` or `cost` fails when it is created instead of being ignored.
  - Removed the TOON token metrics `originalTokens`, `optimizedTokens` and `reduction`. `OptimizationMetadata` keeps `keysOptimized`.

  **Migration:**

  - Remove `defaultCost` and `cost` from `promptype.config.ts`.
  - To measure real tokens and cost after a call, use the usage reported by your provider (for example `response.usage`) or the observability of your framework.
  - To check the size of a prompt before sending it, use your provider's token counting endpoint or a tokenizer for your model on `prompt.asString()`.
  - In JavaScript, reading a removed field returns `undefined` instead of throwing (for example `metadata.estimatedTokens * price` is `NaN`). Search your code for `estimatedTokens`, `countTokens`, `originalTokens`, `optimizedTokens` and `reduction`.

- 2734721: Render string templates in a single pass and check them when a component is created.

  - Each placeholder is replaced once and values are inserted literally. Before, a value containing `{{other}}` received the value of `other`, and `$$`, `$&`, `` $` `` and `$'` in values were interpreted as replacement patterns (`costs $$5` rendered `costs $5`). Keys with regex characters now resolve correctly.
  - `createPromptComponent` checks string templates and throws for:
    - A placeholder that does not match a schema field, including extra keys allowed by `.passthrough()`. Before, it reached the model as `{{placeholder}}`.
    - An optional field without a default, or a field that accepts `null`. Before, they rendered empty.
    - Any leftover `{{` or `}}`, for example `{{ }}` or `{{#if x}}`. Before, they reached the model.
  - `{{optimized.key}}` uses the input value when the optimizer does not optimize `key`. Before, the placeholder reached the model.
  - `composition.build()` gives each component the original input, and the component parses its own fields with its own schema. Before, components parsed data already transformed by the composition schema, so a component with a `.transform()` failed inside `build()`.
  - Documented that wrappers do not escape content.

  **Migration:**

  - Fix placeholders that do not match a schema field, and remove leftover `{{` or `}}`.
  - Give optional fields used in string templates a default (`z.string().optional().default('')`), and remove `.nullable()` or map `null` with `.transform()`. To omit text when a value is absent, use a function template.
  - A template that must show literal braces needs a function template.

- 10a04fe: Leave components that render an empty string out of the prompt.

  - `asString()` no longer adds a separator or a wrapper for a component whose content is `''`. Before, the prompt got a stray blank line or an empty `<tag>\n\n</tag>`.
  - `asMessages()` no longer returns a message for it. When every component (or, with `messageRoles`, every mapped component) renders empty, it returns `[]`. Before, it returned messages with empty content or only a wrapper.
  - Only the empty string is skipped; content with spaces or line breaks is kept as it is.
  - `metadata.components` still lists every component of the composition, including the skipped ones. Pattern checks are unchanged.

  **Migration:**

  - Update tests and snapshots that expect the blank line or the empty wrapper.
  - Find messages by `role`, not by position: if the system component renders empty, `asMessages()[0]` is now the next message. To make a section mandatory, reject empty values in the component schema (for example with `.trim().min(1)`).
  - If every component that produces a message can render empty, check that `asMessages()` is not empty before calling a model.
  - If you used a component with an empty template to get a blank line or only the wrapper's text, render that text from the template instead.

- fb5f437: Reject compositions that cannot work, when they are created.

  - Two components can define the same field only with the same schema instance. Before, different schemas printed a warning, and `build()` could reject every input.
  - `augmentSchema` can add fields and rules between fields, but not redefine or remove a component field. Before, a redefined field changed `metadata.inputData` but never the prompt.
  - `messageRoles` rejects keys that are not components and unknown roles. Before, a typo left the component out of the messages.
  - Compositions reject unknown options and invalid `componentWrapper` values.
  - Components receive only their own fields, so `z.strictObject()` works in a composition with other components, and `z.looseObject()` no longer receives their fields.
  - Patterns are frozen, and reject invalid component keys.

  **Migration:**

  - Declare a shared field once (`const locale = z.enum(['en', 'es'])`) and use that constant in every component, or rename one of the fields.
  - Move defaults, limits and transforms that `augmentSchema` applied to component fields into the component schema.
  - Remove `messageRoles` keys that do not match a component.

- 75f849d: Type the input of `composition.build()`.

  - `createPromptComposition` infers the input type of `build()` from the component schemas, in order, and from `augmentSchema` when present. Missing or mistyped fields are compile errors, and editors autocomplete the input. Runtime validation is unchanged.
  - `PromptComposition` takes the input type as a parameter: `PromptComposition<TInput = unknown>`. Plain `PromptComposition` (in arrays and the registry) still accepts any composition and `unknown` data.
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

- 37c10d7: Update the requirements and `@toon-format/toon`.

  - Requires Node.js 22.12 or later. The declared minimum was 22.0.
  - Requires Zod 4.6.6 or later. Earlier versions have a known vulnerability (GHSA-mrhx-c7xc-m3w5).
  - `@toon-format/toon` 4.4 writes arrays whose nested objects have the same keys as a table, for example `[2]{id,p{a}}:`. Before, each item took several lines. Other output is unchanged.
  - `OptimizerConfig.toon` accepts TOON 4 `EncodeOptions`: `delimiter`, `indentSize` and `replacer`. The `keyFolding` option no longer exists, and `indent` is deprecated in favor of `indentSize`.
  - Function values in string templates throw instead of printing the function's source code.
  - Removed the `tslib` dependency and the source maps, which pointed to files that were not published. The package includes its license.

  **Migration:** update Node.js and Zod, remove `keyFolding`, and update snapshots of prompts that use TOON with nested objects.

- e84ba5f: Update the built-in patterns.

  - Added `RTF_PATTERN`, `RISEN_PATTERN` and `CRISPE_PATTERN`.
  - `RACE_PATTERN` requires `expectation` instead of `examples`. The E in RACE usually stands for Expectation.
  - Removed `COMPOSITION_REACT_PATTERN` and `PREBUILT_PATTERNS.REACT`. In ReAct, the thought, the action and the observation happen while an agent runs; they are not sections of a prompt.

  **Migration:** rename the `examples` component of a RACE prompt to `expectation` if that is what it describes. To keep a previous structure, define it in your code:

  ```ts
  const racePattern = createCompositionPattern({
    id: 'race',
    components: [{ key: 'role' }, { key: 'action' }, { key: 'context' }, { key: 'examples' }],
  });

  const reactPattern = createCompositionPattern({
    id: 'react',
    components: [{ key: 'thought' }, { key: 'action' }, { key: 'observation' }],
  });
  ```

## [1.0.0] - 2026-02-27

Initial public release of `promptype`.

### Added

#### Components

- `createPromptComponent` — atomic, reusable prompt building blocks
- String template interpolation with `{{variable}}` syntax
- Function templates for dynamic logic with typed `input` and `context`
- Static components (no input schema required)
- Zod-powered schema validation with detailed, actionable error messages
- Intrinsic content validation: required, optional, forbidden keywords (opt-in)
- Native estimated token metadata per component

#### Compositions

- `createPromptComposition` — orchestrate multiple components into complete prompts
- Automatic schema inference and merging from all components
- Schema augmentation (extend inferred types with additional fields)
- Context propagation across all components at build time
- Multiple output formats: `asString()` and `asMessages()`
- Component wrappers: XML (`<tag>`), Markdown (` ```block ``` `), Brackets (`[tag]`)
- Multi-turn message roles mapping (`messageRoles` per component key)
- Built-in estimated token metadata with per-component breakdown
- Token optimization with TOON (30–60% reduction for arrays of objects)

#### Patterns

- `createCompositionPattern` — enforce prompt engineering structure with validation
- Prebuilt patterns: `RACE_PATTERN`, `COSTAR_PATTERN`, `CHAIN_OF_THOUGHT_PATTERN`, `FEW_SHOT_PATTERN`, `COMPOSITION_REACT_PATTERN`
- Component-level validation: required, optional, forbidden keywords; per-component token limits
- Global pattern-level token limits
- Cascade validation (Component → Pattern, AND logic)
- Case-insensitive keyword matching
- Custom validators with structured error reporting

#### Chains

- `createPromptChain` — multi-turn prompt chaining with state management
- Stateful step navigation (prevents out-of-order execution)
- Execution history with timestamps via `getHistory()`
- Progress monitoring: `chain.progress` (`current`, `total`, `percentage`)
- Reset and restart capabilities
- `createChainPattern` — enforce workflow structure across chain steps
- Prebuilt chain patterns: `DRAFT_CRITIQUE_REFINE_PATTERN`, `CHAIN_REACT_PATTERN`, `CHAIN_OF_DENSITY_PATTERN`, `RESEARCH_OUTLINE_WRITE_EDIT_PATTERN`, `ANALYSIS_HYPOTHESIS_TEST_PATTERN`

#### Registry

- `Promptype` class — central registry for all compositions and fixtures
- `getCompositions()` — returns all registered composition entries
- `getComposition(id)` — retrieves a specific composition entry by ID
- Fixture data storage for CLI preview generation (dev tooling only)
- Optional default cost config (`defaultCost`) for token cost estimation
- Per-entry cost override (`CompositionEntry.cost`)
- Duplicate composition ID validation on construction
- Mixed format support: direct `PromptComposition` or `CompositionEntry` with fixtures

#### Token Optimization (TOON)

- Native integration with `@toon-format/toon`
- 30–60% token reduction for arrays of objects
- Per-component opt-in via `optimizer: { toon: true }`
- Automatic detection of optimizable data structures

#### Utilities

- `formatValidationError()` — format Zod validation errors with helpful suggestions
- `countTokens()` — count tokens for any text using tiktoken

#### Framework Integrations

- Framework-agnostic: OpenAI, Anthropic, Mastra AI, LangChain, or any LLM provider
- `asMessages()` output compatible with all chat completion APIs
