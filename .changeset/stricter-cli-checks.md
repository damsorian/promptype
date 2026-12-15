---
'promptype-cli': major
---

Report fixture and option mistakes instead of hiding them.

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
