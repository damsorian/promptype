# 👀 Previews

`promptype-cli` writes the final text of each prompt to a file. Commit the files to see in a pull request how a change affects your prompts.

```bash
npm install -D promptype-cli
```

Requires Node.js 22.18+ (or 23.6+).

---

## ⚙️ Configure

List your compositions in `promptype.config.ts`. Fixtures are example inputs, and each one produces a file.

```ts
import { createPromptComponent, createPromptComposition, Promptype } from 'promptype';
import { z } from 'zod';

const greeting = createPromptComposition({
  id: 'greeting',
  components: [
    createPromptComponent({
      key: 'greeting',
      schema: z.object({ name: z.string(), plan: z.string() }),
      template: 'Greet {{name}}, who has the {{plan}} plan.',
    }),
  ],
});

export default new Promptype({
  compositions: [
    {
      composition: greeting,
      fixtures: {
        free: { name: 'Alice', plan: 'free' },
        incomplete: { name: 'Alice' },
      },
    },
  ],
});
```

Node.js loads the file directly: import your own files with their extension (`./prompts.ts`), import types with `import type`, and avoid `enum`. If `tsc` checks this file, set `allowImportingTsExtensions`.

---

## 🛠️ Build

```bash
npx promptype build
```

`.promptype/builds/greeting_incomplete.txt`:

```text
---
Composition ID: greeting
Fixture: incomplete (partial - 1/2)
Schema Fields:
  ✓ name (required)
  ✗ plan (required) → placeholder
---
Greet Alice, who has the {{plan}} plan.
```

Missing fields get a placeholder: `{{field}}` for text, or a sample value for other types. A composition without fixtures gets one preview with only placeholders, `<id>_placeholder.txt`.

When a component declares a `contextSchema`, add an example `context` to the entry. Every fixture uses it:

```ts
{
  composition: greeting,
  fixtures: { free: { name: 'Alice', plan: 'free' } },
  context: { language: 'Spanish' },
}
```

Its fields appear in the header under `Context Fields`, and the missing ones get a placeholder too.

A prompt with roles shows each message under its role:

```text
--- system ---
You are a data analyst.

--- user ---
{{task}}
```

| Option                 | Effect                                           |
| ---------------------- | ------------------------------------------------ |
| `promptype build <id>` | Builds one composition                           |
| `-f, --fixture <name>` | Builds one fixture                               |
| `-o, --outdir <path>`  | Output directory. Default: `.promptype/builds`   |
| `-c, --config <path>`  | Config file. Default: `promptype.config.ts`      |
| `--no-metadata`        | Writes only the prompt, without the header       |
| `--no-clean`           | Keeps previews that no fixture generates anymore |

**Use a directory only for previews.** The build deletes any `<composition id>_*.txt` in it that no fixture generates, except with `--fixture` or `--no-clean`.

---

## ✅ In CI

Fail the build when the committed previews are out of date:

```bash
npx promptype build && test -z "$(git status --porcelain .promptype/builds)"
```

The command exits with code `1` when the config, an option or a fixture value is invalid, or when a prompt with complete data does not build. A fixture with missing fields only prints a warning.

The command runs your config file and its imports. Don't run it on code you don't trust.
