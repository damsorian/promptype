/**
 * Orders component - a list of objects, inserted in the compact TOON format.
 */

import { createPromptComponent } from 'promptype';
import { z } from 'zod';

export const ordersComponent = createPromptComponent({
  key: 'orders',
  schema: z.object({
    orders: z
      .array(z.object({ id: z.string(), status: z.enum(['paid', 'shipped', 'delivered']) }))
      .max(50)
      .describe('Latest orders of the customer'),
  }),
  optimizer: { toon: true },
  template: 'Latest orders:\n{{optimized.orders}}',
});
