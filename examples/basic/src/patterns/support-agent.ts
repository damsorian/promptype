/**
 * Support agent pattern - the components an agent must have.
 *
 * A composition that declares this pattern is not created without them.
 */

import { createCompositionPattern } from 'promptype';

export const supportAgentPattern = createCompositionPattern({
  id: 'support-agent',
  components: [
    { key: 'role', description: 'What the agent does' },
    { key: 'customer', description: 'Who the agent is talking to' },
    { key: 'policies', description: 'What the agent must not do' },
  ],
});
