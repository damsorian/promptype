## Project Context

**Promptype**: Build LLM prompts from typed, reusable components. It builds the prompt; the user's code or framework calls the model.

## Tech Stack

- **Monorepo**: npm workspaces (`packages/*`, `examples/*`)
- **Runtime**: Node 22.12+ (`engines`); development version pinned in `.nvmrc`
- **Package Manager**: npm 11+
- **Language**: TypeScript (strict mode)
- **Quality**: ESLint 10+ & Prettier 3+
- **Testing**: Vitest 5+

```
packages/
├── core/ # promptype
└── cli/ # promptype-cli

examples/ # Example projects, also used as CLI test cases

design-system/ # Brand guide, tokens and components
site/ # promptype.ai, uses design-system

docs/
├── conventions/ # Commits, branches, file naming, releases, design system
└── learn/ # Tutorials and guides
```

## Commands

```bash
npm run build # tsc
npm run typecheck # tsc over sources, tests and examples
npm run lint # eslint
npm run test # vitest
npm run validate # build + typecheck + lint + test
npm run validate:ci # validate with strict lint and CLI cases (what CI runs)
npm run test -w packages/core # run tests for a specific package
npm run design:build # write design-system/tokens.css from tokens.json
npm run changeset # add a changeset when a published package changes
```

## Conventions

- Commits, branches and pull requests: `docs/conventions/commits-and-branches.md`
- File naming: `docs/conventions/file-naming.md`
- Changesets and releases: `docs/conventions/release-process.md`
- Design system and site styles: `docs/conventions/design-system.md`
- Pull request template: `.github/pull_request_template.md`

## Core Principles

- **Clarity & Minimalism:**
  - Write self-evident code through clear naming and strict typing
  - Implement only what the current requirement needs, no premature abstractions
  - Use early returns and guard clauses to reduce nesting

- **Strict Type Safety:**
  - Use strict TypeScript throughout; never use `any` — use `unknown` with proper type narrowing when the type is truly dynamic
  - Use enums or string literals instead of generic strings
  - Always use Interfaces/Types in `*.types.ts` files

- **Code Consistency:**
  - Review similar features before proposing, to maintain project patterns
  - Code, comments, and docs in English

## Workflow

- Study the problem thoroughly and propose a plan; explain the "why": problem solved, benefit, or risk avoided
- Execute the plan only after explicit user approval
- After applying: state exactly what changed, in which file, and why (no vague "Done")
- Suggest next steps and guiding questions proactively
- Run `npm run validate` when modifying functional code or tests
