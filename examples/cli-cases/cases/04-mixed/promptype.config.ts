import { Promptype } from 'promptype';
import { supportFull } from '../../src/shared/compositions/support-full.ts';
import { refundRequest } from '../../src/shared/compositions/refund-request.ts';
import { quickPrompt } from '../../src/shared/compositions/quick-prompt.ts';

export default new Promptype({
  compositions: [
    {
      composition: supportFull,
      fixtures: {
        complete: {
          role: 'support lead',
          context: 'Production rollout caused timeout spikes',
          task: 'Create incident response checklist',
          rules: [
            'Acknowledge severity and impact',
            'Prioritize safe rollback options',
            'List follow-up actions with owners',
          ],
        },
      },
    },
    {
      composition: refundRequest,
      fixtures: {
        partial: {
          role: 'refunds agent',
          task: 'Explain the refund status to the customer',
        },
      },
    },
    quickPrompt,
  ],
});
