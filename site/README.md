# Promptype Site

The site of promptype.ai: static files served by Cloudflare Workers.

- `public/`: the landing page. Edit these files directly.
- `build-guide.mjs`: turns `docs/learn/*.md` into the pages of `/guide/`, with the header and footer of the landing page. Git ignores the result.

From the root of the repository:

```bash
npm run site:build    # Build the guide
npm run site:dev      # Build it and preview the site locally
npm run site:deploy   # Build it and publish the site to your Cloudflare account
```

The code and the errors on the landing page are written by hand. When the API or an error message changes, update them too.
