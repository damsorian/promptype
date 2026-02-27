# Changelog — promptype-cli

All notable changes to this package will be documented in this file.
The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
