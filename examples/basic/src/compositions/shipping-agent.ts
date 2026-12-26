/**
 * Shipping agent - reuses the components of the refunds agent.
 */

import { createPromptComponent, createPromptComposition } from 'promptype';
import { customerComponent } from '../components/customer.ts';
import { policiesComponent } from '../components/policies.ts';
import { supportAgentPattern } from '../patterns/support-agent.ts';

const role = createPromptComponent({
  key: 'role',
  template: 'You are the shipping agent of an online store.',
});

export const shippingAgent = createPromptComposition({
  id: 'shipping-agent',
  description: 'System prompt of the agent that tracks deliveries',
  components: [role, customerComponent, policiesComponent],
  pattern: supportAgentPattern,
  componentWrapper: 'xml',
});
