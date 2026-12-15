# promptype-cli

Writes the final text of your [Promptype](https://www.npmjs.com/package/promptype) prompts to files, so you can read them and review their changes in a pull request.

```bash
npm install -D promptype-cli
```

Requires Node.js 22.18+ (or 23.6+).

List your compositions, with example data, in `promptype.config.ts`:

```ts
import { Promptype } from 'promptype';
import { codeReview } from './prompts.ts';

export default new Promptype({
  compositions: [
    {
      composition: codeReview,
      fixtures: {
        security: { role: 'security engineer', code: 'eval(input)' },
      },
    },
  ],
});
```

```bash
npx promptype build
# writes .promptype/builds/code-review_security.txt
```

See the [previews guide](https://github.com/mindtone-ai/promptype/blob/main/docs/learn/previews.md) for options, incomplete data and exit codes.

## License

Apache-2.0
