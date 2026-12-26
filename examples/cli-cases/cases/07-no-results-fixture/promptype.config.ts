import { Promptype } from 'promptype';
import { refundRequest } from '../../src/shared/compositions/refund-request.ts';

export default new Promptype({
  compositions: [
    {
      composition: refundRequest,
      fixtures: {
        known: {
          role: 'refunds agent',
          task: 'Answer a request for a late refund',
          rules: ['Check the order status first', 'Never promise a refund date'],
        },
      },
    },
  ],
});
