import { Promptype } from 'promptype';
import { supportFull } from '../../src/shared/compositions/support-full.ts';

export default new Promptype({
  compositions: [
    {
      composition: supportFull,
      fixtures: {
        complete: {
          role: 'customer support specialist',
          context: 'Customer cannot reset password after MFA change',
          task: 'Provide a concise troubleshooting plan',
          rules: [
            'Ask for OS and browser before assumptions',
            'Prioritize account recovery safety',
            'End with next steps if issue persists',
          ],
        },
      },
    },
  ],
});
