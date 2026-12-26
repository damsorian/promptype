/**
 * Refunds agent - system prompt built from shared components.
 */

import { createPromptComponent, createPromptComposition } from 'promptype';
import { customerComponent } from '../components/customer.ts';
import { ordersComponent } from '../components/orders.ts';
import { policiesComponent } from '../components/policies.ts';
import { supportAgentPattern } from '../patterns/support-agent.ts';

const role = createPromptComponent({
  key: 'role',
  template: 'You are the refunds agent of an online store.',
});

export const refundsAgent = createPromptComposition({
  id: 'refunds-agent',
  description: 'System prompt of the agent that handles refunds',
  components: [role, customerComponent, ordersComponent, policiesComponent],
  pattern: supportAgentPattern,
  componentWrapper: 'xml',
});
