Promptype builds a prompt from typed parts that plug into each other. The design shows that: flat squares, one color for each part, and a tab or a line that joins each piece to the next.

## Content

- Write short sentences in the present tense, in plain English. Speak to the reader as "you": "Edit it once, and every prompt changes."
- Say what the library does before why it is good: "Compose prompts from typed parts".
- Use sentence case in titles and buttons: "Message roles", "Copy".
- Show real code and real output. An error is the message that Promptype prints, word for word.
- No emoji and no exclamation marks.

## Color

There is one theme, and it is dark.

- The page is `umber`. A surface on it is `loam`: a card, a brick, the install command, the code of an article.
- Main text is `bone`. Secondary text is `dust`.
- Parts take `clay`, `moss`, `ochre` and `terracotta`, in that order. A part keeps its color everywhere: its block, its name in the code, its line, its text in the prompt.
- On a colored ground, text is `umber`. Never put `bone` or `dust` on `clay`, `moss`, `ochre` or `terracotta`.
- `ochre` is also the color of action: the button, the focus ring, the current page.
- `paper` is only for the final text of a prompt. It is the brightest surface, so the result is what people see first.
- `flaw` on `flaw-ground` is only for errors and removed lines. `moss` on `moss-ground` is for added lines.
- In code, `ochre` is for strings, `call` for function calls and `dust` for comments. `free` and `pro` follow a sample value from the schema to the call.
- `line` is for hairlines. It is too soft to be the only edge of a control.
- `logo-prompt`, `logo-type` and `logo-shared` belong to the logo. Do not use them for anything else.

## Type

- `font-display` (Handjet) is for titles and numbers. Set it large, from 1.375rem up, with a tight line height. Never use it for body copy.
- `font-sans` (Familjen Grotesk) is for text, navigation and buttons.
- `font-mono` (Sometype Mono) is for code, file names and the text of a prompt.
- The large styles are fluid: `size-hero`, `size-title`, `size-block` and `size-lead` grow with the window up to the size of `display-hero`, `display-title`, `display-block` and `text-lead`.

## Shape and space

- Every corner is square: `radius-none`. The logo is made of squares, and so is everything else.
- Pixel shapes sit on the `cell` grid, 12px.
- Pieces that belong together are `space-1` apart, or touch. A tab or a line in the color of the piece joins it to the next one.
- Surfaces are flat. They stand out by their color, not by a border or a shadow. `shadow-lift` is only for the piece that is being dragged.
- A page has `gutter` on both sides. Two columns are `split-gap` apart, and become one below 60rem.

## Motion

- Everything moves with `ease-out`: `duration-press` for a press, `duration-move` for a row or an icon, `duration-draw` for a line.
- Motion explains a change: a row goes to its new place, a line goes from a part to the prompt. Nothing moves only to decorate for more than five seconds.
- With `prefers-reduced-motion`, everything appears where it ends.

## Accessibility

- Text has a contrast of at least 4.5:1 on the grounds that its token names.
- The focus ring is 3px of `ochre`. On a colored block it is `umber`, and on `bark` it is `bone`.
- A state never depends on color alone: an unused brick loses its ground, a diff keeps its signs.

## Icons and images

- Icons are simple inline SVG shapes in `currentColor`, with a 2px or 3px stroke and square ends. There is no icon set.
- `assets/Patterns/corner.svg` is the only pattern. There are no photos and no illustrations.
- Use the files in `assets/Logos`. Do not draw the logo again or change its colors.
