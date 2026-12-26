import { createPromptComposition } from 'promptype';
import { roleComponent } from '../components/role.ts';
import { taskComponent } from '../components/task.ts';
import { rulesComponent } from '../components/rules.ts';

export const refundRequest = createPromptComposition({
  id: 'refund-request',
  description: 'Refund request prompt with markdown wrappers',
  components: [roleComponent, taskComponent, rulesComponent],
  componentWrapper: 'markdown',
});
