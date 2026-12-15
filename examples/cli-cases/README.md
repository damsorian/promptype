# Promptype CLI Cases Example

This workspace is focused on validating CLI log output across standalone scenarios.

## Structure

```
cli-cases/
├── cases/                  # One promptype.config.ts per scenario
├── src/shared/             # Reusable components and compositions
└── .promptype/builds/      # Generated previews per case
```

Each case is isolated through:

- dedicated config file: `cases/<id>/promptype.config.ts`
- dedicated output folder: `.promptype/builds/<id>`
- dedicated npm script for reproducible CLI output

## Run Commands

From repo root:

```bash
npm run case:complete -w promptype-example-cli-cases
npm run case:partial -w promptype-example-cli-cases
npm run case:placeholder -w promptype-example-cli-cases
npm run case:mixed -w promptype-example-cli-cases
npm run case:fallback -w promptype-example-cli-cases
```

Run all non-failing scenarios:

```bash
npm run cases:all -w promptype-example-cli-cases
```

Intentional error-path scenarios:

```bash
npm run case:no-results:composition -w promptype-example-cli-cases
npm run case:no-results:fixture -w promptype-example-cli-cases
npm run case:config-error -w promptype-example-cli-cases
```

These commands are expected to exit with code `1`. `npm run cases:errors -w promptype-example-cli-cases` runs the three and checks it.

## Scenario Matrix

- `01-complete`: complete fixture only (no warnings in summary)
- `02-partial`: partial fixture warning
- `03-placeholder`: auto-generated placeholder warning (`no required inputs provided`)
- `04-mixed`: complete + partial + placeholder in one run
- `05-fallback`: placeholder fixture that triggers fallback preview warning
- `06-no-results-composition`: unknown composition (fatal error path)
- `07-no-results-fixture`: unknown fixture (fatal error path)
- `08-invalid-config`: invalid config default export (fatal error path)

## Why this setup

- Keeps CLI output deterministic and easy to compare.
- Avoids cross-case stale-file side effects with isolated `--outdir`.
- Makes each behavior reproducible with a single command.
