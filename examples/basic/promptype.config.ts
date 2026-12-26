/**
 * Promptype configuration for basic example.
 *
 * This file registers compositions for CLI preview generation.
 */

import { Promptype } from 'promptype';
import { refundsAgent } from './src/compositions/refunds-agent.ts';
import { shippingAgent } from './src/compositions/shipping-agent.ts';
import { triage } from './src/compositions/triage.ts';

export default new Promptype({
  compositions: [
    // CASE 1: Complete fixture (all required fields provided)
    {
      composition: refundsAgent,
      fixtures: {
        complete: {
          plan: 'pro',
          openOrders: 1,
          orders: [
            { id: 'A-1001', status: 'delivered' },
            { id: 'A-1002', status: 'shipped' },
          ],
        },
      },
    },
    // CASE 2: Partial fixture (some required fields missing)
    {
      composition: shippingAgent,
      fixtures: {
        partial: {
          plan: 'free',
          // Missing `openOrders` on purpose to demonstrate partial fixtures.
        },
      },
    },
    // CASE 3: Placeholder (no fixtures - CLI generates placeholder fixture automatically)
    triage,
  ],
});
