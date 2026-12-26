/**
 * Policies component - the rules that every support agent follows.
 *
 * It takes no input. Edit it here, and every agent that imports it changes.
 */

import { createPromptComponent } from 'promptype';

export const policiesComponent = createPromptComponent({
  key: 'policies',
  template: `Policies:
- Never promise a refund date.
- Hand over to a person when the customer asks for one.`,
});
