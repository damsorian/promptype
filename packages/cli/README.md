# promptype-cli

Generate prompt preview files from your Promptype registry fixtures.

Before you start:

- [Repository README](https://github.com/mindtone-ai/promptype/blob/main/README.md)
- [Learning Docs](https://github.com/mindtone-ai/promptype/tree/main/docs/learn)

## Installation

```bash
npm install -D promptype-cli
```

## Quick Usage

```bash
npx promptype build
```

```bash
npx promptype build [compositionId] [options]
```

Options:

- `-f, --fixture <name>`: build a single fixture
- `-o, --outdir <path>`: set output directory
- `-c, --config <path>`: set config file path
- `--no-metadata`: generate previews without header metadata
- `--no-clean`: keep stale preview files

## Features

- Fixture-driven preview generation (`complete`, `partial`, `placeholder`)
- Estimated input cost block when pricing is configured (`defaultCost` or entry `cost`)
- Estimated tokens fallback when pricing is not configured
- Metadata header controls (`--no-metadata`)
- Stale preview cleanup by default (`--no-clean` to disable)
- Default output directory: `.promptype/builds`

## License

Apache-2.0
