import { Promptype } from 'promptype';
import { quickPrompt } from '../../src/shared/compositions/quick-prompt.ts';

export default new Promptype({
  compositions: [quickPrompt],
});
