/**
 * Ticket component - text written by the customer, limited in size.
 */

import { createPromptComponent } from 'promptype';
import { z } from 'zod';

export const ticketComponent = createPromptComponent({
  key: 'ticket',
  schema: z.object({
    ticket: z.string().min(1).max(5000).describe('Message of the customer'),
  }),
  template: '{{ticket}}',
});
