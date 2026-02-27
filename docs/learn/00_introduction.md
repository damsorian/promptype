# Introduction

Promptype is a TypeScript framework for building reusable, validated prompts.

It has two packages:

- `promptype`: components, compositions, patterns, chains, registry
- `promptype-cli`: preview generation from registry fixtures

## Install

```bash
npm install promptype
npm install -D promptype-cli
```

## Quick Start

```typescript
import { createPromptComponent, createPromptComposition } from 'promptype';
import { z } from 'zod';

const role = createPromptComponent({
  key: 'role',
  schema: z.object({ role: z.string() }),
  template: 'You are a {{role}}.',
});

const task = createPromptComponent({
  key: 'task',
  schema: z.object({ task: z.string() }),
  template: 'Task: {{task}}',
});

const promptDef = createPromptComposition({
  id: 'assistant',
  components: [role, task],
});

const prompt = promptDef.build({ role: 'analyst', task: 'review this report' });

console.log(prompt.asString());
console.log(prompt.metadata.estimatedTokens);
```

## CLI Quick Start

```bash
npx promptype build
```

This generates `.txt` preview files from your registry fixtures.
