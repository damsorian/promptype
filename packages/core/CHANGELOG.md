# Changelog — promptype

All notable changes to this package will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
