/** The title and the description of each guide in search results and link previews. */
export const PAGES = {
  '00_introduction.md': {
    title: 'Get started with typed LLM prompts in TypeScript | Promptype',
    description:
      'Install Promptype and build your first LLM prompt from typed components. Learn what a component, composition, pattern, registry and preview are.',
  },
  '01_components.md': {
    title: 'Prompt components with Zod schemas and templates | Promptype',
    description:
      'Write one part of a prompt as a typed component: string and function templates, Zod validation, request context, optional sections and compact TOON data.',
  },
  '02_compositions.md': {
    title: 'Compose system and user messages from components | Promptype',
    description:
      'Join components into one typed prompt. Group them by message role, wrap them in XML or Markdown, share fields and context, and keep user text apart.',
  },
  '03_patterns.md': {
    title: 'Prompt patterns: RTF, RACE, CO-STAR, RISEN and your own | Promptype',
    description:
      'Require the sections that a prompt must have, and their order. Use a built-in prompt pattern or define one for all the agents of your team.',
  },
  '04_registry.md': {
    title: 'A registry for all the prompts of your application | Promptype',
    description:
      'List your prompts in one place, find each one by its id, and give it example data that the CLI uses to write previews.',
  },
  '05_previews.md': {
    title: 'Review prompt changes in pull requests with previews | Promptype',
    description:
      'Write the final text of every prompt to a file with promptype-cli, commit it, and see in each pull request how a change affects your prompts.',
  },
  '06_multi_step_prompts.md': {
    title: 'Multi-step prompts: pass a response to the next one | Promptype',
    description:
      'Write one typed prompt for each step of a workflow, call the model in between, and validate each response before the next prompt uses it.',
  },
  '07_integrations.md': {
    title: 'Use with OpenAI, Claude, Gemini, Mastra and LangChain | Promptype',
    description:
      'Send typed prompts to the OpenAI, Claude and Gemini APIs, or use them as the instructions of Mastra and LangChain agents. No adapter to install.',
  },
};

/** What an AI agent needs to know before it opens a guide. */
export const GUIDE_SUMMARY = `
Promptype is an open-source TypeScript library that builds LLM prompts from typed, reusable components. It returns the prompt as text or chat messages; your code or your agent framework calls the model.

- Install: \`npm install promptype zod\`. It requires Node.js 22.12+, TypeScript 5.4+ and Zod 4.6.6+.
- \`createPromptComponent({ key, schema, template })\` defines one part of a prompt. The schema is a Zod object, and it is optional.
- \`createPromptComposition({ id, components })\` joins components. \`build(data)\` validates the data, and returns \`asString()\` and \`asMessages()\`.
- For chat messages, group components by role: \`components: [{ role: 'system', components: [role] }, { role: 'user', components: [question] }]\`. Then \`asString('system')\` returns one role.
- A template reads \`context\` only when its component declares a \`contextSchema\`. Pass the values as \`build(data, { context })\`.
- Version 3 removed the \`messageRoles\` option. Do not use it.
- Promptype does not call models, count tokens or escape the values that it inserts.
`;
