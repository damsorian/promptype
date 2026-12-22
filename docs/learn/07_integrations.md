# 🔌 Integrations

Promptype returns strings and `{ role, content }` messages, so it needs no adapter. The examples use this composition:

```ts
import { createPromptComponent, createPromptComposition } from 'promptype';
import { z } from 'zod';

const assistant = createPromptComposition({
  id: 'assistant',
  components: [
    createPromptComponent({
      key: 'role',
      schema: z.object({ role: z.string() }),
      template: 'You are a {{role}}.',
    }),
    createPromptComponent({
      key: 'task',
      schema: z.object({ task: z.string().max(2000) }),
      template: '{{task}}',
    }),
  ],
  messageRoles: { role: 'system', task: 'user' },
});

const prompt = assistant.build({ role: 'data analyst', task: 'Explain the trend' });
```

Promptype inserts values without escaping, so keep user text in `user` messages, not in `system`.

---

## OpenAI

```ts
import OpenAI from 'openai';

const openai = new OpenAI();

await openai.chat.completions.create({
  model: 'gpt-4o',
  messages: prompt.asMessages(),
});
```

---

## Anthropic

The Messages API takes the system prompt apart from the messages:

```ts
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic();
const messages = prompt.asMessages();

await anthropic.messages.create({
  model: 'claude-opus-5-5',
  max_tokens: 16000,
  system: messages
    .filter((message) => message.role === 'system')
    .map((message) => message.content)
    .join('\n'),
  messages: messages.flatMap(({ role, content }) => (role === 'system' ? [] : [{ role, content }])),
});
```

---

## LangChain

```ts
import { ChatOpenAI } from '@langchain/openai';

const model = new ChatOpenAI({ model: 'gpt-4o' });

await model.invoke(prompt.asMessages().map(({ role, content }) => ({ type: role, content })));
```

---

## Mastra

Pass a function to `instructions`, so the prompt is built for each request:

```ts
import { Agent } from '@mastra/core/agent';
import { RequestContext } from '@mastra/core/request-context';

const instructions = createPromptComposition({
  id: 'instructions',
  components: [
    createPromptComponent({
      key: 'role',
      schema: z.object({ role: z.string() }),
      template: 'You are a {{role}}.',
    }),
  ],
});

const agent = new Agent({
  id: 'assistant',
  name: 'Assistant',
  model: 'anthropic/claude-opus-5-5',
  instructions: ({ requestContext }) =>
    instructions.build({ role: requestContext.get('role') }).asString(),
});

const requestContext = new RequestContext();
requestContext.set('role', 'data analyst');

await agent.generate('Explain the trend', { requestContext });
```

Set the request context from your own code. These values become system instructions.

---

## 📊 Tokens and Cost

Promptype does not measure tokens or cost. Read the usage in the response of your provider, or in the observability of your framework.
