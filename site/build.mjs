// Builds what the site takes from the repository, next to the files edited by hand in public/:
// - /design-system/: the tokens, components, fonts and images of the design system
// - /guide/: a page for each file of docs/learn, with the head, header and footer of index.html
// - index.md of each page, llms.txt and llms-full.txt: the same content for AI agents
// - sitemap.xml and 404.html
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { marked } from 'marked';
import { checkTokensCss } from '../design-system/build.mjs';
import { GUIDE_SUMMARY, PAGES } from './pages.mjs';

const SITE_URL = 'https://promptype.ai';
const REPOSITORY_URL = 'https://github.com/damsorian/promptype';
const SOURCE_URL = `${REPOSITORY_URL}/blob/main/docs/learn`;
const rootDir = join(import.meta.dirname, '..');
const docsDir = join(rootDir, 'docs/learn');
const publicDir = join(import.meta.dirname, 'public');
const designSystemDir = join(rootDir, 'design-system');
const DESIGN_SYSTEM_FILES = ['tokens.css', 'components/bundle.css', 'fonts', 'assets'];

const CODE_TOKENS =
  /\/\/[^\n]*|'[^'\n]*'|`[^`]*`|\b(?:createPromptComponent|createPromptComposition|createCompositionPattern|Promptype)\b(?=\()|(?<=\.)(?:render|build|asString|asMessages|getComposition)\b(?=\()/g;

const escapeHtml = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const withoutEmoji = (text) => text.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim();
const slugOf = (text) =>
  withoutEmoji(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function tokenClass(token) {
  if (token.startsWith('//')) return 'c';
  return /^['`]/.test(token) ? 's' : 'f';
}

function highlight(code) {
  let html = '';
  let end = 0;
  for (const { 0: token, index } of code.matchAll(CODE_TOKENS)) {
    html += escapeHtml(code.slice(end, index));
    html += `<span class="${tokenClass(token)}">${escapeHtml(token)}</span>`;
    end = index + token.length;
  }
  return html + escapeHtml(code.slice(end));
}

marked.use({
  renderer: {
    // The guides are Markdown only: HTML in the text shows as text
    html: ({ text }) => escapeHtml(text),
    hr: () => '',
    heading({ tokens, depth, text }) {
      const content = withoutEmoji(this.parser.parseInline(tokens));
      return `<h${depth} id="${slugOf(text)}">${content}</h${depth}>`;
    },
    code: ({ text, lang }) =>
      `<pre tabindex="0"><code>${lang === 'ts' ? highlight(text) : escapeHtml(text)}</code></pre>`,
  },
});

/** Cuts a part of the landing page that the guide shares. */
function partOf(landing, start, end) {
  const from = landing.indexOf(start);
  const to = landing.indexOf(end, from);
  if (from === -1 || to === -1) {
    throw new Error(`index.html has no part from "${start}" to "${end}"`);
  }
  return landing.slice(from, to);
}

const landing = readFileSync(join(publicDir, 'index.html'), 'utf8');
const head = partOf(landing, '<meta charset', '<title>');
const header = partOf(landing, '<a class="skip"', '<main');
const guideHeader = header.replace('href="/guide/"', 'href="/guide/" aria-current="true"');
const footer = partOf(landing, '<footer>', '</body>');
const socialImage = partOf(landing, '<meta property="og:image"', '<link rel="alternate"');

function git(...args) {
  try {
    const options = { cwd: rootDir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] };
    return execFileSync('git', args, options).trim();
  } catch {
    return '';
  }
}

// Without the full history, every file would get the date of the last commit
const hasHistory = git('rev-parse', '--is-shallow-repository') === 'false';

/** The date of the last commit of a file. Empty when the history is not available. */
const lastChange = (path) => (hasHistory ? git('log', '-1', '--format=%cs', '--', path) : '');

function readPage(file, index) {
  const page = PAGES[file];
  if (!page) {
    throw new Error(`Add the title and the description of ${file} to PAGES in site/pages.mjs`);
  }
  const text = readFileSync(join(docsDir, file), 'utf8');
  const name = withoutEmoji(text.match(/^# (.*)$/m)[1]);
  return {
    ...page,
    file,
    text,
    name: escapeHtml(name),
    number: String(index + 1).padStart(2, '0'),
    path: index === 0 ? '/guide/' : `/guide/${slugOf(name)}/`,
    sections: [...text.matchAll(/^## (.*)$/gm)].map(([, heading]) => heading),
    changed: lastChange(`docs/learn/${file}`),
  };
}

// "<" could close the script element
const jsonLd = (data) =>
  `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c')}</script>`;

function structuredData(page) {
  const url = SITE_URL + page.path;
  const crumbs = [
    { name: 'Promptype', item: `${SITE_URL}/` },
    { name: 'Guide', item: `${SITE_URL}/guide/` },
    ...(page.path === '/guide/' ? [] : [{ name: page.name, item: url }]),
  ];
  return jsonLd({
    '@graph': [
      {
        '@type': 'TechArticle',
        headline: page.title,
        description: page.description,
        url,
        inLanguage: 'en',
        ...(page.changed && { dateModified: page.changed }),
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: { '@id': `${SITE_URL}/#software` },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((crumb, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          ...crumb,
        })),
      },
    ],
  });
}

function pageHead({ title, description, path }) {
  const url = SITE_URL + path;
  return `<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}" />
<link rel="canonical" href="${url}" />
<link rel="alternate" type="text/markdown" href="${path}index.md" />
<link rel="describedby" type="text/markdown" href="/llms.txt" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="Promptype" />
<meta property="og:url" content="${url}" />
<meta property="og:title" content="${escapeHtml(title)}" />
<meta property="og:description" content="${escapeHtml(description)}" />
${socialImage}`;
}

function renderDocument(headContent, main, pageHeader = header) {
  return `<!doctype html>
<html lang="en">
<head>
${head}${headContent}
</head>
<body>
${pageHeader}
${main}
${footer}</body>
</html>
`;
}

function renderPage(page, index, pages) {
  const chapters = pages.map(
    ({ path, number, name }) =>
      `<li><a href="${path}"${path === page.path ? ' aria-current="page"' : ''}><span>${number}</span>${name}</a></li>`,
  );
  const sections = page.sections.map(
    (heading) => `<li><a href="#${slugOf(heading)}">${escapeHtml(withoutEmoji(heading))}</a></li>`,
  );
  const turn = (target, label, rel) =>
    target
      ? `<a href="${target.path}" rel="${rel}">${label}<strong>${target.name}</strong></a>`
      : '';
  const body = marked
    .parse(page.text)
    .replace(/<table>/g, '<div class="table" tabindex="0"><table>')
    .replace(/<\/table>/g, '</table></div>');

  return renderDocument(
    `${pageHead(page)}\n${structuredData(page)}`,
    `<div class="guide">
<aside><nav aria-label="Guide"><ol class="chapters">${chapters.join('')}</ol></nav></aside>
<main id="main" class="article">
${body}
<nav class="turn" aria-label="Previous and next">${turn(pages[index - 1], 'Previous', 'prev')}${turn(pages[index + 1], 'Next', 'next')}</nav>
<p class="source"><a href="${SOURCE_URL}/${page.file}">See this page on GitHub</a> · <a href="${page.path}index.md">Read it as Markdown</a></p>
</main>
<aside class="contents">${sections.length > 0 ? `<p>On this page</p><ul>${sections.join('')}</ul>` : ''}</aside>
</div>`,
    guideHeader,
  );
}

const notFound = () =>
  renderDocument(
    '<title>Page not found | Promptype</title>\n<meta name="robots" content="noindex" />',
    `<main id="main" class="missing title">
<h1>Page not found</h1>
<p>This page does not exist, or it has moved. Go to the <a href="/">home page</a> or read the <a href="/guide/">guide</a>.</p>
</main>`,
  );

/** Markdown without badges, separators and emoji in the headings. Code blocks do not change. */
const toMarkdown = (text) =>
  text
    .split(/^(```[^]*?^```$)/m)
    .map((part) =>
      part.startsWith('```')
        ? part
        : part
            .replace(/^\[!\[.*\n/gm, '')
            .replace(/^---\n/gm, '')
            .replace(/^(#+ )(.*)$/gm, (_, hashes, heading) => hashes + withoutEmoji(heading))
            .replace(/\n{3,}/g, '\n\n'),
    )
    .join('');

function llmsTxt(pages) {
  const list = pages.map(
    ({ path, name, description }) => `- [${name}](${SITE_URL}${path}index.md): ${description}`,
  );
  return `# Promptype

> ${GUIDE_SUMMARY.trim()}

## Guide

${list.join('\n')}
- [All the guides in one file](${SITE_URL}/llms-full.txt)

## Packages

- [promptype](https://www.npmjs.com/package/promptype): the library
- [promptype-cli](https://www.npmjs.com/package/promptype-cli): writes the final text of each prompt to a file

## Source

- [Repository](${REPOSITORY_URL}): code, examples and issues
- [Changelog](${REPOSITORY_URL}/blob/main/packages/core/CHANGELOG.md): breaking changes and how to upgrade
`;
}

function sitemap(pages) {
  const landingPage = { path: '/', changed: lastChange('site/public/index.html') };
  const urls = [landingPage, ...pages].map(
    ({ path, changed }) =>
      `  <url><loc>${SITE_URL}${path}</loc>${changed && `<lastmod>${changed}</lastmod>`}</url>`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

const files = readdirSync(docsDir).filter((file) => file.endsWith('.md'));
const pages = files.sort().map(readPage);
const write = (path, content) => writeFileSync(join(publicDir, path), content);

checkTokensCss();
rmSync(join(publicDir, 'design-system'), { recursive: true, force: true });
for (const path of DESIGN_SYSTEM_FILES) {
  cpSync(join(designSystemDir, path), join(publicDir, 'design-system', path), {
    recursive: true,
    filter: (source) => !source.endsWith('.md'),
  });
}

rmSync(join(publicDir, 'guide'), { recursive: true, force: true });
for (const [index, page] of pages.entries()) {
  mkdirSync(join(publicDir, page.path), { recursive: true });
  write(`${page.path}index.html`, renderPage(page, index, pages));
  write(`${page.path}index.md`, toMarkdown(page.text));
}

const readme = readFileSync(join(rootDir, 'packages/core/README.md'), 'utf8');
write('index.md', toMarkdown(readme));
write('llms.txt', llmsTxt(pages));
write('llms-full.txt', [readme, ...pages.map(({ text }) => text)].map(toMarkdown).join('\n'));
write('sitemap.xml', sitemap(pages));
write('404.html', notFound());
console.log(`Built ${pages.length} guide pages`);
