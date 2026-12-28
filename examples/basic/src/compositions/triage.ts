/**
 * Triage step - sends each ticket to an agent.
 *
 * Demonstrates role groups: the text of the customer goes in a user message.
 */

import { createPromptComponent, createPromptComposition } from 'promptype';
import { ticketComponent } from '../components/ticket.ts';

const instructions = createPromptComponent({
  key: 'instructions',
  template: 'Classify the ticket. Answer only "refunds" or "shipping".',
});

export const triage = createPromptComposition({
  id: 'triage',
  description: 'Chooses the agent that answers a ticket',
  components: [
    { role: 'system', components: [instructions] },
    { role: 'user', components: [ticketComponent] },
  ],
});
