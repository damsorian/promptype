# promptype-cli

Generate prompt preview files from your Promptype registry fixtures.

Before you start:

- [Repository README](https://github.com/mindtone-ai/promptype/blob/main/README.md)
- [Learning Docs](https://github.com/mindtone-ai/promptype/tree/main/docs/learn)

## Installation

```bash
npm install -D promptype-cli
```

Requires Node.js 22.18+ (or 23.6+): the CLI loads `promptype.config.ts` with Node's built-in TypeScript support. Imports between your `.ts` files need the file extension (`./prompt.ts`), types need `import type`, and TypeScript-only syntax that emits code, such as `enum`, is not supported.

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
- Metadata header controls (`--no-metadata`)
- Stale preview cleanup by default (`--no-clean` to disable)
- Default output directory: `.promptype/builds`
- Exit code `1` when the config, a filter, a complete fixture or a fixture value fails, so CI can catch it

## License

Apache-2.0
