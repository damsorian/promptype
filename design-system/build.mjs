// Writes tokens.css from tokens.json, in the layout that Claude's Design System artifacts use
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const tokensPath = join(import.meta.dirname, 'tokens.json');
const cssPath = join(import.meta.dirname, 'tokens.css');

const rule = (selector, lines) => `${selector} {\n${lines.map((line) => `  ${line}\n`).join('')}}\n`;
const declare = ({ name, value }) => `--${name}: ${value};`;

/** The CSS of the tokens: a custom property for each token and a class for each text style. */
export function tokensCss() {
  const { name, color, shadow, type, ...rest } = JSON.parse(readFileSync(tokensPath, 'utf8'));
  const themed = [...color.tokens, ...shadow.tokens];
  const plain = Object.values(rest).flatMap(({ tokens }) => tokens ?? []);
  const names = [...themed, ...plain].map((token) => token.name);
  const repeated = names.find((token, index) => names.indexOf(token) !== index);
  if (repeated) throw new Error(`tokens.json has two tokens with the name "${repeated}"`);

  const themes = color.themes.map(({ id }, index) =>
    rule(
      index === 0 ? `:root,\n[data-theme='${id}']` : `[data-theme='${id}']`,
      themed
        .filter(({ value }) => value[id])
        .map((token) => declare({ name: token.name, value: token.value[id] })),
    ),
  );
  const families = Object.entries(type.families).map(([key, stack]) =>
    declare({ name: `font-${key}`, value: stack }),
  );
  const styles = type.groups.flatMap(({ family, styles }) =>
    styles.map((style) =>
      rule(`.${style.name}`, [
        `font-family: var(--font-${family});`,
        `font-size: ${style.fontSize};`,
        `font-weight: ${style.fontWeight};`,
        `line-height: ${style.lineHeight};`,
      ]),
    ),
  );
  const fonts = type.fonts.map(({ family, file, weight, style }) =>
    rule('@font-face', [
      `font-family: '${family}';`,
      `src: url('${file}') format('woff2');`,
      `font-weight: ${weight};`,
      `font-style: ${style};`,
      'font-display: swap;',
    ]),
  );
  return [
    `/* ${name} — generated from tokens.json */\n`,
    ...themes,
    rule(':root', [...plain.map(declare), ...families]),
    ...styles,
    ...fonts,
  ].join('\n');
}

/** Stops when tokens.css does not match tokens.json. */
export function checkTokensCss() {
  if (readFileSync(cssPath, 'utf8') === tokensCss()) return;
  throw new Error('design-system/tokens.css is out of date. Run: npm run design:build');
}

if (process.argv[1] === import.meta.filename) writeFileSync(cssPath, tokensCss());
