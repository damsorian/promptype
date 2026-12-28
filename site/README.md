# Promptype Site

The site of promptype.ai: static files served by Cloudflare Workers.

- `public/`: the landing page, `robots.txt` and the response headers. Edit these files directly.
- `../design-system/`: the colors, fonts, logos and components. `public/styles.css` has only the layout of the pages. See [design-system.md](../docs/conventions/design-system.md).
- `build.mjs`: writes the rest of the files in `public/`. Git ignores them.
  - `/design-system/`: a copy of the design system files that the pages load
  - `/guide/`: a page for each file of `docs/learn`, with the header and footer of the landing page
  - `llms.txt`, `llms-full.txt` and an `index.md` next to each page: the same content for AI agents
  - `sitemap.xml` and `404.html`
- `pages.mjs`: the title and description of each guide in search results, and the summary in `llms.txt`. Add an entry for each new guide.

From the root of the repository:

```bash
npm run site:build    # Build the generated files
npm run site:dev      # Build them and preview the site locally
npm run site:deploy   # Build them and publish the site to your Cloudflare account
```

The site describes the API of this repository. Publish the packages to npm before the site, from a full clone, so the examples work and the sitemap has the right dates.

The code and the errors on the landing page are written by hand. When the API or an error message changes, update them, and the summary in `pages.mjs`.
