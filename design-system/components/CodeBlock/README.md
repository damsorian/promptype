# CodeBlock

Code, its output, an error or a diff.

- Plain `pre`: code. Color it with `s` (strings), `f` (function calls) and `c` (comments), and nothing else.
- `new` on the lines that a step adds. `mark` on the piece that a paragraph talks about.
- `pre class="out"`: the final text of a prompt. `pre class="error"`: an error, with its real message.
- `pre class="diff"` with `del` and `add` on whole lines. Keep the `-` and `+` signs, so the change does not depend on color.
- Add `tabindex="0"` when the code can scroll sideways.
