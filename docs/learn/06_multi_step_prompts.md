# 🔁 Multi-Step Prompts

When a prompt needs the response of the previous one, write a composition for each step and join them with your own code. Promptype builds the prompts; you call the model.

In this example, `ask` is your function that sends a prompt and returns the text of the response.

```ts
import { createPromptComponent, createPromptComposition } from 'promptype';
import { z } from 'zod';

const draft = createPromptComposition({
  id: 'draft',
  components: [
    createPromptComponent({
      key: 'draft',
      schema: z.object({ topic: z.string() }),
      template: 'Write a paragraph about {{topic}}.',
    }),
  ],
});

const refine = createPromptComposition({
  id: 'refine',
  components: [
    createPromptComponent({
      key: 'refine',
      schema: z.object({ text: z.string().min(1) }),
      template: 'Make this text shorter:\n{{text}}',
    }),
  ],
});

async function writeAbout(topic: string) {
  const text = await ask(draft.build({ topic }).asString());
  return ask(refine.build({ text }).asString());
}
```

- ✅ TypeScript checks the input of each step
- ✅ The schema rejects a response it does not accept, such as an empty one
- ✅ Each step is a normal composition, so you can test and preview it on its own

---

## 🧭 When You Need More

Use your framework when you need to save progress, retry or pause between steps. Build each prompt inside a step of its workflow, for example in Mastra or LangGraph.

---

## 🔒 Untrusted Responses

Responses go into the next prompt without escaping. If one step reads text from users or from the web, treat its response as untrusted too.
