# CLI Build Previews

Generate preview files from registry fixtures.

## Command

```bash
promptype build [compositionId] [options]
```

## Options

- `-f, --fixture <name>`: build one fixture
- `-o, --outdir <path>`: output directory
- `-c, --config <path>`: config path
- `--no-metadata`: write prompt content without header
- `--no-clean`: keep stale files in output directory

## Default Behavior

- Generates one `.txt` file per composition/fixture pair
- If a composition has no fixtures, generates `placeholder`
- Cleans stale preview files before build (unless `--no-clean`)
- Generates detailed logs

## Output Naming

```txt
{compositionId}_{fixtureName}.txt
```

## Metadata Header

Each preview starts with a header (unless `--no-metadata`):

- Composition ID
- Fixture name and status with required fields provided, for example `complete - 4/4`, `partial - 1/2` or `empty - 0/2` (placeholder fixtures)
- Schema fields: provided, missing (rendered as `{{field}}` placeholders) or optional

## Status Warnings

- `partial`: warns missing required fields
- `placeholder`: warns no fields were provided
