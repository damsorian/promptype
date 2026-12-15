# Integrations

Promptype can be used with any provider that accepts string prompts or chat messages.

## OpenAI

```typescript
import OpenAI from 'openai';

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const instance = composition.build(data);

const response = await client.chat.completions.create({
  model: 'gpt-4o',
  messages: instance.asMessages(),
});
```

Without `messageRoles`, `asMessages()` returns a single `system` message. Promptype inserts values without escaping, so map the components with user text to the `user` role, and set the values of `system` components from trusted code.

## Mastra

```typescript
import { Agent } from '@mastra/core/agent';
import { RequestContext } from '@mastra/core/request-context';

const agent = new Agent({
  id: 'assistant',
  name: 'Assistant',
  model: 'anthropic/claude-sonnet-5-5',
  // Built on every request, with the values of that request
  instructions: ({ requestContext }) => composition.build(requestContext.all).asString(),
});

const requestContext = new RequestContext();
requestContext.set('role', 'data analyst');
requestContext.set('task', 'Explain the dataset in the user message');

await agent.generate('Here is my dataset: ...', { requestContext });
```

Pass a function to `instructions`. With `instructions: composition.build(data).asString()` the prompt is built once, when the agent is created, and every request gets the same values.

`build()` validates the request context, so a missing or invalid value fails before the model is called.

These values become part of the system instructions, and Promptype inserts them without escaping. Set them from trusted code, and keep user text in the messages.

## Generic SDK Pattern

```typescript
const instance = composition.build(data);

await llmClient.generate({
  prompt: instance.asString(),
});
```

## Usage and Cost

Promptype does not measure tokens or cost. Use the usage your provider returns (for example `response.usage`) or the observability of your framework (Mastra, Langfuse, LangSmith) to measure real token usage and cost.
