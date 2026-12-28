# 🔌 Integrations

Promptype returns strings and `{ role, content }` messages, so it needs no adapter. The examples use this composition:

```ts
import { createPromptComponent, createPromptComposition } from 'promptype';
import { z } from 'zod';

const role = createPromptComponent({
  key: 'role',
  schema: z.object({ role: z.string() }),
  template: 'You are a {{role}}.',
});

const task = createPromptComponent({
  key: 'task',
  schema: z.object({ task: z.string().max(2000) }),
  template: '{{task}}',
});

const assistant = createPromptComposition({
  id: 'assistant',
  components: [
    { role: 'system', components: [role] },
    { role: 'user', components: [task] },
  ],
});

const prompt = assistant.build({ role: 'data analyst', task: 'Explain the trend' });
```

Promptype inserts values without escaping, so keep user text in `user` messages, not in `system`.

---

## OpenAI

```ts
import OpenAI from 'openai';

const openai = new OpenAI();

await openai.responses.create({
  model: 'gpt-6.2-sol',
  instructions: prompt.asString('system'),
  input: prompt.asString('user'),
});
```

---

## Gemini

```ts
import { GoogleGenAI } from '@google/genai';

const gemini = new GoogleGenAI({});

await gemini.interactions.create({
  model: 'gemini-4-hydrogen',
  system_instruction: prompt.asString('system'),
  input: prompt.asString('user'),
});
```

---

## Claude

```ts
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic();

await anthropic.messages.create({
  model: 'claude-opus-5-6',
  max_tokens: 16000,
  system: prompt.asString('system'),
  messages: [{ role: 'user', content: prompt.asString('user') }],
});
```

---

## LangChain

```ts
import { ChatOpenAI } from '@langchain/openai';

const model = new ChatOpenAI({ model: 'gpt-6.2-sol' });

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
  components: [role],
});

const agent = new Agent({
  id: 'assistant',
  name: 'Assistant',
  model: 'anthropic/claude-opus-5-6',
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
