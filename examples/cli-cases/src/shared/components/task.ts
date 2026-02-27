import { createPromptComponent } from 'promptype';
import { z } from 'zod';

export const taskComponent = createPromptComponent({
  key: 'task',
  schema: z.object({
    task: z.string().describe('Requested task'),
  }),
  template: 'Task: {{task}}',
});
