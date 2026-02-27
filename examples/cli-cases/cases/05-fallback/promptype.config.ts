import { Promptype } from 'promptype';
import { fragilePrompt } from '../../src/shared/compositions/fragile-prompt.ts';

export default new Promptype({
  compositions: [
    {
      composition: fragilePrompt,
      fixtures: {
        empty: {},
      },
    },
  ],
});
