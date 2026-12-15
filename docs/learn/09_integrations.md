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

## Generic SDK Pattern

```typescript
const instance = composition.build(data);

await llmClient.generate({
  prompt: instance.asString(),
});
```

## Usage and Cost

Promptype does not measure tokens or cost. Use the usage your provider returns (for example `response.usage`) or the observability of your framework (Mastra, Langfuse, LangSmith) to measure real token usage and cost.
