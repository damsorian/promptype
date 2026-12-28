// Turns docs/learn/*.md into the pages of /guide/, with the head, header and footer of index.html
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { marked } from 'marked';

const SITE_URL = 'https://promptype.ai';
const SOURCE_URL = 'https://github.com/damsorian/promptype/blob/main/docs/learn';
const docsDir = join(import.meta.dirname, '../docs/learn');
const publicDir = join(import.meta.dirname, 'public');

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
const header = partOf(landing, '<a class="skip"', '<main').replace(
  'href="/guide/"',
  'href="/guide/" aria-current="true"',
);
const footer = partOf(landing, '<footer>', '</body>');

function readPage(file, index) {
  const text = readFileSync(join(docsDir, file), 'utf8');
  const title = escapeHtml(withoutEmoji(text.match(/^# (.*)$/m)[1]));
  return {
    file,
    text,
    title,
    number: String(index + 1).padStart(2, '0'),
    path: index === 0 ? '/guide/' : `/guide/${slugOf(title)}/`,
    description: text.split('\n\n')[1].replace(/[`*]/g, ''),
    sections: [...text.matchAll(/^## (.*)$/gm)].map(([, heading]) => heading),
  };
}

function renderPage(page, index, pages) {
  const chapters = pages.map(
    ({ path, number, title }) =>
      `<li><a href="${path}"${path === page.path ? ' aria-current="page"' : ''}><span>${number}</span>${title}</a></li>`,
  );
  const sections = page.sections.map(
    (heading) => `<li><a href="#${slugOf(heading)}">${escapeHtml(withoutEmoji(heading))}</a></li>`,
  );
  const turn = (target, label, rel) =>
    target
      ? `<a href="${target.path}" rel="${rel}">${label}<strong>${target.title}</strong></a>`
      : '';
  const body = marked
    .parse(page.text)
    .replace(/<table>/g, '<div class="table" tabindex="0"><table>')
    .replace(/<\/table>/g, '</table></div>');

  return `<!doctype html>
<html lang="en">
<head>
${head}<title>${page.title} | Promptype guide</title>
<meta name="description" content="${escapeHtml(page.description)}" />
<link rel="canonical" href="${SITE_URL}${page.path}" />
</head>
<body>
${header}
<div class="guide">
<aside><nav aria-label="Guide"><ol class="chapters">${chapters.join('')}</ol></nav></aside>
<main id="main" class="article">
${body}
<nav class="turn" aria-label="Previous and next">${turn(pages[index - 1], 'Previous', 'prev')}${turn(pages[index + 1], 'Next', 'next')}</nav>
<p class="source"><a href="${SOURCE_URL}/${page.file}">See this page on GitHub</a></p>
</main>
<aside class="contents">${sections.length > 0 ? `<p>On this page</p><ul>${sections.join('')}</ul>` : ''}</aside>
</div>
${footer}</body>
</html>
`;
}

const files = readdirSync(docsDir).filter((file) => file.endsWith('.md'));
const pages = files.sort().map(readPage);

rmSync(join(publicDir, 'guide'), { recursive: true, force: true });
for (const [index, page] of pages.entries()) {
  const dir = join(publicDir, page.path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), renderPage(page, index, pages));
}
console.log(`Built ${pages.length} guide pages`);
