# Changelog — promptype-cli

## 2.0.2

### Patch Changes

- 67d21b9: Show the Promptype logo in the banner of `promptype build`.
- a5d2602: Update the repository links: the project moved to `damsorian/promptype`.

## 2.0.1

### Patch Changes

- f9131a7: Rewrite the package README with badges, features and links to the numbered guides.

## 2.0.0

### Major Changes

- 739950b: Make preview generation safe and reliable.

  **Breaking**

  - Requires Node.js 22.18+ (or 23.6+), the first versions that load `promptype.config.ts` without flags. The declared minimum was 22.12, where the CLI failed.
  - `promptype build` exits with code 1 when a complete fixture fails to build or a preview cannot be written. Before, it counted the fallback preview as generated and exited with 0.
  - An unknown composition or fixture is an error that lists the available ones. Before, it warned and exited with 0.
  - Fixture names cannot be empty or contain characters that are unsafe in file names, such as `/`, or invisible. Two fixtures that would write the same file are an error; before, one silently replaced the other.

  **Fixes**

  - `promptype build a` no longer deletes the previews of other compositions whose id starts with `a_`.
  - A symlink in the output directory is replaced, not followed, so a build cannot overwrite files outside it.
  - Control characters in error messages no longer reach the terminal or the preview.
  - A prompt that renders empty is a valid preview, not a failure.
  - A fixture field set to `undefined` counts as missing.
  - Previews end with a newline.
  - Errors that are not `Error` objects are printed.
  - `promptype --version` prints the installed version.

  **Migration:** update Node.js, rename fixtures with unsafe or colliding names, and regenerate committed previews once to add the final newline.

- fb5f437: Remove token and cost estimates from previews. Headers no longer show the `Estimated Input Cost` block, the static and dynamic token breakdown, or the `Estimated Tokens` line.

  **Migration:** remove `defaultCost` and `cost` from `promptype.config.ts`; `promptype` 2 rejects them.

- fb5f437: Report fixture and option mistakes instead of hiding them.

  **Breaking**

  - A `partial` fixture with a value its schema rejects counts as failed, and the command exits with code 1. Before, it only warned.
  - An empty registry, and empty values for `--outdir`, `--fixture`, `--config` or the composition id, are errors. Before, `--outdir ""` wrote to the current directory and could delete files there.
  - `z.any()` and `z.unknown()` fields count as required, as they are for the schema.
  - The package has no importable entry point; it only provides the `promptype` command.

  **Improvements**

  - Missing fields get a valid placeholder for more types: formats such as emails, dates and URLs, minimum lengths, unions, tuples and nested objects. Before, the preview was lost.
  - When no placeholder fits, the warning names the fields to add to the fixture.
  - Fixture fields that are not in the schema print a warning.
  - A `z.literal()` with several values no longer stops the build.
  - Errors in the config file show where they happened, and errors that the message explains no longer print a stack.

  **Migration:** fix fixture values that do not match their schema, and add the fields that use `z.any()` or `z.unknown()`.

### Patch Changes

- df7f03f: Explain that the output directory cannot be created, instead of printing a stack. `bigint` fields with an exclusive limit, such as `.gt(5n)`, get a valid placeholder.
- 37c10d7: Update `chalk` to 6.0.1 and `commander` to 15.1.0. `tsx` is no longer installed with the CLI: it moved to `devDependencies`, since the CLI does not use it at runtime.
- Updated dependencies [fb5f437]
- Updated dependencies [df7f03f]
- Updated dependencies [12b2a74]
- Updated dependencies [fe17162]
- Updated dependencies [4a6d56a]
- Updated dependencies [2734721]
- Updated dependencies [10a04fe]
- Updated dependencies [fb5f437]
- Updated dependencies [75f849d]
- Updated dependencies [37c10d7]
- Updated dependencies [e84ba5f]
  - promptype@2.0.0

## [1.0.0] - 2026-02-27

Initial public release of `promptype-cli`.

### Added

#### Build Command (`promptype build`)

- Preview generation from fixture data defined in `promptype.config.ts`
- Output as `.txt` files in configurable directory (default: `.promptype/builds`)
- Metadata header per preview: composition ID, fixture name, status, schema fields with symbols (✓/✗/○)
- Fixture completeness analysis: `complete`, `partial`, `placeholder` status per fixture
- `Estimated Input Cost` block for complete fixtures when pricing config is present
- Token-only metadata fallback when pricing config is not available
- Static vs. dynamic token breakdown for cost estimation
- Automatic stale file cleanup before build (disable with `--no-clean`)
- Clean output mode for copy-paste (disable metadata with `--no-metadata`)
- Filter by composition ID: `promptype build <compositionId>`
- Filter by fixture name: `promptype build --fixture <fixtureName>`
- Custom config path: `promptype build --config <path>`
- Custom output directory: `promptype build --outdir <path>`
- Monorepo support with smart path resolution via `INIT_CWD`

#### Configuration

- `promptype.config.ts` — single config file that exports a `Promptype` registry instance
- Supports all registry formats: direct compositions and fixture entries
- Default cost configuration for cost estimation across all compositions
- Per-entry cost override

#### Developer Experience

- Colored terminal output with build summary (success/warning/error states)
- Per-file success reporting with fixture warning details
- Partial fixture warnings listing missing field names
- Placeholder fallback rendering for incomplete fixtures with field breakdown
- Graceful error handling with `process.exit(1)` on failure
