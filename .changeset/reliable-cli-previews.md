---
'promptype-cli': major
---

Make preview generation safe and reliable.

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
