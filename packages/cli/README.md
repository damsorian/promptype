# 👀 promptype-cli

[![npm version](https://img.shields.io/npm/v/promptype-cli.svg)](https://www.npmjs.com/package/promptype-cli)
[![CI](https://github.com/damsorian/promptype/actions/workflows/ci.yml/badge.svg)](https://github.com/damsorian/promptype/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/damsorian/promptype/blob/main/LICENSE)
[![Node.js](https://img.shields.io/badge/node-%5E22.18.0%20%7C%7C%20%3E%3D23.6.0-brightgreen.svg)](https://nodejs.org/)

> **See what the model will read, before it reads it.**
> Writes the final text of your [Promptype](https://www.npmjs.com/package/promptype) prompts to files, to review them in pull requests.

![Three agents share one policy component. Its text changes once, npx promptype build writes the three prompts again, and the pull request shows the old and the new line in each one.](https://raw.githubusercontent.com/damsorian/promptype/main/docs/assets/demo.gif)

---

## 📦 Install

```bash
npm install -D promptype-cli
```

Requires Node.js 22.18+ (or 23.6+).

---

## 🚀 Quick Start

List your compositions, with example data, in `promptype.config.ts`:

```ts
import { Promptype } from 'promptype';
import { refundsAgent } from './prompts.ts';

export default new Promptype({
  compositions: [
    {
      composition: refundsAgent,
      fixtures: {
        pro: { plan: 'pro', openOrders: 2 },
      },
    },
  ],
});
```

```bash
npx promptype build
# writes .promptype/builds/refunds-agent_pro.txt
```

Commit the previews. When someone edits a component, the pull request shows the change in every prompt that uses it:

```diff
 You are the refunds agent of an online store.
 Customer plan: pro. Open orders: 2.
-Never promise a refund date.
+Never promise a refund date. Offer store credit first.
```

---

## ⚙️ Options

| Option                 | Effect                                           |
| ---------------------- | ------------------------------------------------ |
| `promptype build <id>` | Builds one composition                           |
| `-f, --fixture <name>` | Builds one fixture                               |
| `-o, --outdir <path>`  | Output directory. Default: `.promptype/builds`   |
| `-c, --config <path>`  | Config file. Default: `promptype.config.ts`      |
| `--no-metadata`        | Writes only the prompt, without the header       |
| `--no-clean`           | Keeps previews that no fixture generates anymore |

The command runs your config file and its imports. Don't run it on code you don't trust.

For incomplete data, CI and exit codes, see the [guides](https://github.com/damsorian/promptype/tree/main/docs/learn).

---

## 📄 License

Apache-2.0
