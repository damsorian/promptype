# ✨ Promptype

[![npm version](https://img.shields.io/npm/v/promptype.svg)](https://www.npmjs.com/package/promptype)
[![CI](https://github.com/mindtone-ai/promptype/actions/workflows/ci.yml/badge.svg)](https://github.com/mindtone-ai/promptype/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](https://github.com/mindtone-ai/promptype/blob/main/LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D22.12.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.4%2B-blue.svg)](https://www.typescriptlang.org/)

> **The prompt engineering framework for developers.**
> Build type-safe, composable, and reusable prompts with full TypeScript support.

Promptype is a **prompt engineering framework** that brings structure and engineering rigor to LLM prompt design. Compose prompts from small, typed, reusable components — validated, testable, and production-ready. Open-source and compatible with any LLM provider.

---

## 🎯 Why Promptype?

### **Component-Based Architecture**

Define prompts as composable, reusable components. Combine them into full compositions with schema validation, structural patterns, and multi-turn chain support — applying the same engineering discipline used in mature software frameworks to your prompt layer.

### **Type-Safe by Design**

Powered by Zod and TypeScript. Catch errors at compile-time, not runtime. Get intelligent IDE autocomplete for your entire prompt structure.

### **Framework Agnostic**

Works with OpenAI, Anthropic, Mastra AI, LangChain, or any LLM provider. Your prompts, your choice.

### **Production Ready**

Structural patterns and multi-turn chains.

---

## 📦 Packages

Promptype is a monorepo with two packages:

### **[promptype](https://www.npmjs.com/package/promptype)**

The main framework for building type-safe, reusable prompts.

```bash
npm install promptype zod
```

Requires Node.js 22.12+, TypeScript 5.4+ and Zod 4.6.6+.

**Use in production:** Components, Compositions, Patterns, Chains, Registry.

### **[promptype-cli](https://www.npmjs.com/package/promptype-cli)**

CLI for generating preview files from your prompts.

```bash
npm install -D promptype-cli
```

Requires Node.js 22.18+ (or 23.6+).

**Developer tool for:** Preview generation, fixture testing, documentation.

---

## 🚀 Quick Start

```typescript
import { createPromptComponent, createPromptComposition } from 'promptype';
import { z } from 'zod';

// 1. Define reusable components
const roleComponent = createPromptComponent({
  key: 'role',
  schema: z.object({ role: z.string() }),
  template: 'You are a {{role}}.',
});

const taskComponent = createPromptComponent({
  key: 'task',
  schema: z.object({ task: z.string() }),
  template: 'Your task: {{task}}',
});

// 2. Compose them together
const myPrompt = createPromptComposition({
  id: 'assistant-prompt',
  components: [roleComponent, taskComponent], // Reusable building blocks
});

// 3. Build with type-safe inputs, inferred from the component schemas
const prompt = myPrompt.build({
  role: 'helpful assistant',
  task: 'Analyze this dataset',
});
// myPrompt.build({ role: 'helpful assistant' }); // ❌ Type error: task is missing

console.log(prompt.asString());
// Output:
// You are a helpful assistant.
// Your task: Analyze this dataset
```

```typescript
// Use with any LLM
const messages = prompt.asMessages(); // For chat models
await openai.chat.completions.create({ model: 'gpt-4', messages });
```

How it works: The composition automatically merges schemas from all components. Components can share a field through the same schema constant. Each field in your input object is validated against its component's schema and passed to the corresponding template.

---

## 🧩 Core Primitives

### 1. Components

**The atomic building blocks of your prompts.**

```typescript
const component = createPromptComponent({
  key: 'greeting', // Semantic identifier
  schema: z.object({
    // Type-safe input validation
    name: z.string(),
    time: z.enum(['morning', 'evening']),
  }),
  template: ({ input }) => {
    // String or function template
    return `Good ${input.time}, ${input.name}!`;
  },
  description: 'Personalized greeting', // Optional documentation
});

// Validate and render
const result = component.render({ name: 'Alice', time: 'morning' });
console.log(result.content); // "Good morning, Alice!"
```

**Features:**

- ✅ String templates with `{{variable}}` interpolation
- ✅ Function templates for dynamic logic
- ✅ Static components (no input schema)
- ✅ Zod validation with detailed errors

Note: Function templates receive a context object with `input` (your validated data), `context` (optional runtime context), and `optimized` (when optimizer is enabled).

---

### 2. Compositions

**Orchestrate multiple components into complete prompts.**

```typescript
const composition = createPromptComposition({
  id: 'medical-analysis',
  components: [roleComponent, rulesComponent, taskComponent],
  pattern: analysisPattern, // Optional: enforce structure (see Patterns below)
  componentWrapper: 'xml', // Optional: wrap with <tags>
  messageRoles: {
    // Optional: multi-message chat
    role: 'system',
    task: 'user',
  },
});

const prompt = composition.build(data);

console.log(prompt.asString());
// Output with XML wrapper:
// <role>
// You are a helpful assistant.
// </role>
// <rules>
// Follow medical guidelines
// </rules>
// <task>
// Analyze this patient data
// </task>

console.log(prompt.metadata.components); // Per-component metadata

// messageRoles maps component keys to chat message roles
const messages = prompt.asMessages();
// [
//   { role: 'system', content: '<role>\nYou are a helpful assistant.\n</role>' },
//   { role: 'user', content: '<task>\nAnalyze this patient data\n</task>' }
// ]
// Note: unmapped component keys are omitted from asMessages().
```

**Features:**

- ✅ Schema inference from components
- ✅ Schema augmentation (extra fields and rules between fields)
- ✅ Context propagation
- ✅ Multiple output formats (string, messages)
- ✅ Component wrappers (XML, Markdown, Brackets)
- ✅ Compact serialization of structured data with TOON

---

### 3. Patterns

**Enforce a prompt structure: required components, in order.**

```typescript
import { createCompositionPattern, RACE_PATTERN } from 'promptype';

// Use prebuilt patterns
const composition = createPromptComposition({
  id: 'my-prompt',
  components: [roleComp, actionComp, contextComp, examplesComp],
  pattern: RACE_PATTERN, // Enforces: Role → Action → Context → Examples
});

// Or create custom patterns
const analysisPattern = createCompositionPattern({
  id: 'clinical-analysis',
  description: 'Role, rules, then task',
  components: [
    { key: 'role', description: 'Who the model acts as' },
    { key: 'rules', description: 'Constraints to follow' },
    { key: 'task', description: 'What to do' },
  ],
});
```

**Prebuilt Composition Patterns:**

- `RACE_PATTERN` - Role, Action, Context, Examples
- `COSTAR_PATTERN` - Context, Objective, Style, Tone, Audience, Response
- `CHAIN_OF_THOUGHT_PATTERN` - Task, Reasoning, Constraints
- `FEW_SHOT_PATTERN` - Instruction, Examples, Task
- `COMPOSITION_REACT_PATTERN` - Thought, Action, Observation (ReAct agent pattern)

**Pattern Features:**

- ✅ Required components must be present
- ✅ Required components must appear in the pattern's order
- ✅ Extra components are allowed
- ✅ Checked when the composition is created, with clear error messages

---

### 4. Chains

**Multi-turn prompt chaining with state management.**

```typescript
import { createPromptChain } from 'promptype';

// A chain holds the state of one run: create one per request or conversation
const chain = createPromptChain({
  id: 'draft-critique-refine',
  description: 'Iterative content refinement',
  steps: [draftComposition, critiqueComposition, refineComposition],
});

// Execute sequentially: next() takes the input of the step it moves to.
// Both methods return null when there is no step left
const draft = chain.current({ topic: 'AI Ethics' });
const draftResponse = await llm.invoke(draft!.asString());

const critique = chain.next({ draft: draftResponse });
const critiqueResponse = await llm.invoke(critique!.asString());

const final = chain.next({
  draft: draftResponse,
  critique: critiqueResponse,
});

// Track progress
console.log(chain.progress);
// { current: 2, total: 3, percentage: 66.66666666666666 }

console.log(chain.getHistory());
// Full execution trace with timestamps
```

**Features:**

- ✅ Stateful navigation (prevents step skipping)
- ✅ Execution history with timestamps
- ✅ Progress monitoring
- ✅ Reset and restart capabilities
- ✅ Perfect for ReAct, Chain-of-Density, Draft-Critique-Refine

---

### 5. Registry

**Centralize and organize all your prompts in one place.**

```typescript
import { Promptype } from 'promptype';

// Simple format - pass compositions directly
export default new Promptype({
  compositions: [medicalDiagnosis, codeReview, legalReview],
});

// Or with fixtures for CLI preview generation
export default new Promptype({
  compositions: [
    {
      composition: medicalDiagnosis,
      fixtures: {
        // Test data for CLI preview generation
        complete: { role: 'doctor', task: 'diagnose symptoms' },
      },
    },
    {
      composition: codeReview,
      fixtures: {
        partial: { role: 'senior reviewer' },
      },
    },
    simplePrompt, // Mix formats as needed
  ],
});

// Access in your code (production)
const allCompositions = registry.getCompositions();
const entry = registry.getComposition('medical-diagnosis');
const prompt = entry?.composition.build(data);

// CLI uses same registry for preview generation
// npx promptype build
```

**Features:**

- ✅ Central catalog for all compositions
- ✅ Runtime access to compositions by ID
- ✅ Fixture data for CLI tooling
- ✅ Single source of truth for your prompt library

**Note:** The registry serves both production (composition access) and CLI tooling (preview generation). Fixtures are only used by the CLI, not in production code.

---

### 6. Compact Serialization

**Serialize structured data with TOON, a more compact format than JSON for arrays of objects.**

```typescript
const component = createPromptComponent({
  key: 'users',
  schema: z.object({
    users: z.array(
      z.object({
        id: z.number(),
        name: z.string(),
        role: z.string(),
      }),
    ),
  }),
  optimizer: {
    toon: true, // ✅ Enable TOON optimization
  },
  // Uses the input value when there is nothing to optimize, like an empty array
  template: `
Analyze these users:
{{optimized.users}}
  `,
});

// TOON avoids repeating keys for every item, unlike JSON
```

**TOON Output:**

```
[3]{id,name,role}:
  1,Alice,admin
  2,Bob,user
  3,Charlie,user
```

**Features:**

- ✅ Compact output for arrays of objects and nested objects
- ✅ Automatic detection of optimizable data
- ✅ Partnership with [TOON Format](https://github.com/toon-format/toon)

---

## 🔌 Framework Integrations

### Mastra AI

```typescript
import { Agent } from '@mastra/core/agent';
import { RequestContext } from '@mastra/core/request-context';

const agent = new Agent({
  id: 'assistant',
  name: 'Assistant',
  model: 'anthropic/claude-sonnet-5-5',
  // Built on every request, with the values of that request
  instructions: ({ requestContext }) => myPrompt.build(requestContext.all).asString(),
});

const requestContext = new RequestContext();
requestContext.set('role', 'data analyst');
requestContext.set('task', 'Explain the dataset in the user message');

await agent.generate('Here is my dataset: ...', { requestContext });
```

These values become part of the system instructions, and Promptype inserts them without escaping. Set them from trusted code, and keep user text in the messages.

### LangChain

```typescript
import { ChatOpenAI } from '@langchain/openai';

const llm = new ChatOpenAI();
const result = await llm.invoke(myPrompt.build(data).asMessages());
```

### OpenAI

```typescript
import OpenAI from 'openai';

const openai = new OpenAI();
const completion = await openai.chat.completions.create({
  model: 'gpt-4o',
  messages: myPrompt.build(data).asMessages(),
});
```

---

## 🛠️ CLI Development Tools

### Preview Generation

Generate text previews of your prompts for testing and documentation:

```bash
# Install CLI (dev dependency)
npm install -D promptype-cli
```

**Create config file** (`promptype.config.ts`):

```typescript
import { Promptype } from 'promptype';
import { medicalDiagnosis, codeReview, simplePrompt } from './prompts.ts';

export default new Promptype({
  compositions: [
    {
      composition: medicalDiagnosis,
      fixtures: {
        complete: { role: 'doctor', task: 'diagnose symptoms' },
      },
    },
    {
      composition: codeReview,
      fixtures: {
        partial: { role: 'senior reviewer' },
      },
    },
    simplePrompt,
  ],
});
```

**Generate previews:**

```bash
npx promptype build
# ✓ Generated 3 previews in .promptype/builds
```

**Output files:**

```
.promptype/builds/
  medical-diagnosis_complete.txt
  code-review_partial.txt
  simple-prompt_placeholder.txt
```

**CLI Features:**

- ✅ Preview generation from fixtures
- ✅ Fixture completeness analysis (complete/partial/placeholder)
- ✅ Automatic stale file cleanup (disable with `--no-clean`)
- ✅ Clean output mode for copy-paste
- ✅ Monorepo support with smart path resolution
- ✅ Custom output directories

**Use cases:**

- Test prompt variations without LLM calls
- Generate documentation examples
- Share prompts with stakeholders
- Validate fixture completeness
- Quick prototyping

See the CLI README for complete documentation.

---

## 🛡️ Type Safety & Validation

All validation powered by Zod with enhanced error messages:

```typescript
try {
  component.render({ time: 'morning' }); // name is missing
} catch (error) {
  console.error(error.message);
  // [Promptype] Validation failed for Component "greeting" (Personalized greeting)
  //
  //   Issue 1:
  //     Path: name
  //     Problem: Invalid input: expected string, received undefined
  //     Code: invalid_type
}
```

---

## 🤝 Contributing

Contributions are welcome! Whether it's bug reports, new features, or integration guides.

---

## 📄 License

Apache-2.0 © 2026 Promptype
