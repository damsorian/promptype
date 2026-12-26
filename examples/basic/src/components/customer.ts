/**
 * Customer component - live data that every support agent needs.
 */

import { createPromptComponent } from 'promptype';
import { z } from 'zod';

export const customerComponent = createPromptComponent({
  key: 'customer',
  schema: z.object({
    plan: z.enum(['free', 'pro']).describe('Subscription plan of the customer'),
    openOrders: z.number().int().min(0).describe('Orders that are not delivered yet'),
  }),
  template: 'Customer plan: {{plan}}. Open orders: {{openOrders}}.',
});
