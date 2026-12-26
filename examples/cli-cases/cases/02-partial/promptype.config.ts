import { Promptype } from 'promptype';
import { refundRequest } from '../../src/shared/compositions/refund-request.ts';

export default new Promptype({
  compositions: [
    {
      composition: refundRequest,
      fixtures: {
        partial: {
          role: 'refunds agent of an online store',
          task: 'Decide if the order qualifies for a refund',
        },
      },
    },
  ],
});
