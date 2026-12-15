# CLI Build Previews

Generate preview files from registry fixtures.

## Command

```bash
promptype build [compositionId] [options]
```

Requires Node.js 22.18+ (or 23.6+) to load `promptype.config.ts` natively.

The command runs the config file and everything it imports, so don't use it in a repository you don't trust.

## Options

- `-f, --fixture <name>`: build one fixture
- `-o, --outdir <path>`: output directory
- `-c, --config <path>`: config path
- `--no-metadata`: write prompt content without header
- `--no-clean`: keep stale files in output directory

## Default Behavior

- Generates one `.txt` file per composition/fixture pair
- If a composition has no fixtures, generates `placeholder`
- Cleans stale preview files before build (unless `--no-clean`): any `{compositionId}_*.txt` in the output directory that no fixture generates, so keep your own files elsewhere
- Generates detailed logs

## Output Naming

```txt
{compositionId}_{fixtureName}.txt
```

Fixture names cannot be blank or contain `< > : " / \ | ? *` or invisible characters. The build stops before writing if two fixtures would write the same file, ignoring case (for example `a` with fixture `b_c`, and `a_b` with fixture `c`).

## Metadata Header

Each preview starts with a header (unless `--no-metadata`):

- Composition ID
- Fixture name and status with required fields provided, for example `complete - 4/4`, `partial - 1/2` or `empty - 0/2` (placeholder fixtures)
- Schema fields: provided, missing (rendered as `{{field}}` placeholders) or optional

Missing text fields show `{{field}}`. Fields of another type, or with a format such as an email, show a sample value that their schema accepts.

Previews contain the exact text of the prompt, control characters included.

## Status Warnings

- `partial`: warns missing required fields
- `placeholder`: warns no required fields were provided
- Any status: warns about fixture fields that are not in the schema

## Errors and Exit Code

The command exits with code `1` when:

- The config cannot be loaded, or its registry is empty.
- An option or the composition id is empty, for example `--outdir ""`.
- The composition or fixture you ask for does not exist. The error lists the available ones.
- A fixture name is invalid, or two fixtures would write the same file.
- A `complete` fixture fails to build, or any fixture has a value its schema rejects. The preview file contains the reason.
- A preview file cannot be written.

A `partial` or `placeholder` fixture that fails because of its placeholders only warns, and names the fields to add to the fixture.
