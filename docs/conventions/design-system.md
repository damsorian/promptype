# Design System Convention

The design of Promptype lives in `design-system/`. The site uses it, and so should anything else that carries the brand: an example with an interface, a slide deck, a video.

## Files

| File                    | Content                                                           |
| ----------------------- | ----------------------------------------------------------------- |
| `README.md`             | How to use the brand: content, color, type, shape and motion      |
| `tokens.json`           | Every value, with its use. Edit this file to change a value       |
| `tokens.css`            | The same values as CSS. `npm run design:build` writes it          |
| `components/bundle.css` | The CSS of the components. No JavaScript                          |
| `components/<Name>/`    | How to use a component, and a `preview.html` to open in a browser |
| `fonts/`, `assets/`     | Font files, logos and patterns                                    |
| `design-system.json`    | The index that a Claude Design System artifact reads              |

## Use It

Load `tokens.css`, then `components/bundle.css`, and keep `fonts/` and `assets/` next to them. The site gets these files from `npm run site:build`, which copies them to `site/public/design-system/`.

## Change It

1. Edit `tokens.json` or `components/bundle.css`. A color, size or time that has a token never appears as a number in CSS.
2. Run `npm run design:build`. The site build, and so CI, fails when `tokens.css` is out of date.
3. When a value changes, correct the `README.md` files that describe it.
4. Run `npm run site:dev` and look at the site.

Layout that only one page needs stays in `site/public/styles.css`.

## Claude Artifact

The folder has the layout of the `project/` folder of a Claude Design System artifact, so it can become one without changes to its files. Nothing publishes it today. `build.mjs` is a tool of this repository: leave it out.
