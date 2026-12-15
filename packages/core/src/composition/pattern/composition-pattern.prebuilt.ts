import { createCompositionPattern } from './composition-pattern.factory.js';

/**
 * RACE pattern: Role, Action, Context, Expectation.
 * For a task with background information and a clear expected result.
 *
 * @example
 * ```typescript
 * import { createPromptComposition, RACE_PATTERN } from 'promptype';
 *
 * const composition = createPromptComposition({
 *   id: 'customer-support',
 *   components: [roleComp, actionComp, contextComp, expectationComp],
 *   pattern: RACE_PATTERN // Validates structure and order
 * });
 * ```
 */
export const RACE_PATTERN = createCompositionPattern({
  id: 'race',
  description:
    'Role, Action, Context, Expectation - A task with background and a clear expected result',
  components: [
    {
      key: 'role',
      description: 'Define the AI assistant role (e.g., "You are a helpful medical assistant")',
    },
    {
      key: 'action',
      description: 'Specify the task to perform (e.g., "Analyze this patient data")',
    },
    {
      key: 'context',
      description: 'Provide relevant background information',
    },
    {
      key: 'expectation',
      description: 'What a good result looks like',
    },
  ],
});

/**
 * COSTAR pattern: Context, Objective, Style, Tone, Audience, Response.
 * A comprehensive pattern for detailed prompt specifications.
 *
 * @example
 * ```typescript
 * import { createPromptComposition, COSTAR_PATTERN } from 'promptype';
 *
 * const composition = createPromptComposition({
 *   id: 'content-generation',
 *   components: [contextComp, objectiveComp, styleComp, toneComp, audienceComp, responseComp],
 *   pattern: COSTAR_PATTERN
 * });
 * ```
 */
export const COSTAR_PATTERN = createCompositionPattern({
  id: 'costar',
  description:
    'Context, Objective, Style, Tone, Audience, Response - Comprehensive prompt specification',
  components: [
    {
      key: 'context',
      description: 'Background and situational information',
    },
    {
      key: 'objective',
      description: 'The goal or purpose of the task',
    },
    {
      key: 'style',
      description: 'Writing or communication style (e.g., formal, casual, technical)',
    },
    {
      key: 'tone',
      description: 'Emotional tone (e.g., professional, empathetic, authoritative)',
    },
    {
      key: 'audience',
      description: 'Target audience for the response',
    },
    {
      key: 'response',
      description: 'Expected response format (e.g., JSON, bullet points, paragraph)',
    },
  ],
});

/**
 * Chain-of-Thought pattern for step-by-step reasoning.
 * For models without built-in reasoning. Reasoning models already think step by step on their own.
 *
 * @example
 * ```typescript
 * import { createPromptComposition, CHAIN_OF_THOUGHT_PATTERN } from 'promptype';
 *
 * const composition = createPromptComposition({
 *   id: 'math-problem-solver',
 *   components: [taskComp, reasoningComp, constraintsComp],
 *   pattern: CHAIN_OF_THOUGHT_PATTERN
 * });
 * ```
 */
export const CHAIN_OF_THOUGHT_PATTERN = createCompositionPattern({
  id: 'chain-of-thought',
  description: 'Step-by-step reasoning pattern for complex problem-solving',
  components: [
    {
      key: 'task',
      description: 'The problem or question to solve',
    },
    {
      key: 'reasoning',
      description: 'Instructions for step-by-step reasoning approach',
    },
    {
      key: 'constraints',
      description: 'Rules, limitations, or requirements to follow',
    },
  ],
});

/**
 * Few-Shot pattern for learning from examples.
 * Demonstrates desired behavior through multiple input/output pairs.
 *
 * @example
 * ```typescript
 * import { createPromptComposition, FEW_SHOT_PATTERN } from 'promptype';
 *
 * const composition = createPromptComposition({
 *   id: 'sentiment-classifier',
 *   components: [instructionComp, examplesComp, taskComp],
 *   pattern: FEW_SHOT_PATTERN
 * });
 * ```
 */
export const FEW_SHOT_PATTERN = createCompositionPattern({
  id: 'few-shot',
  description: 'Examples-based learning pattern for consistent outputs',
  components: [
    {
      key: 'instruction',
      description: 'Clear instruction of what to do',
    },
    {
      key: 'examples',
      description: 'Multiple input/output example pairs',
    },
    {
      key: 'task',
      description: 'The actual task to perform using the learned pattern',
    },
  ],
});

/**
 * RTF pattern: Role, Task, Format.
 * The shortest structure, for everyday and well-defined tasks.
 *
 * @example
 * ```typescript
 * import { createPromptComposition, RTF_PATTERN } from 'promptype';
 *
 * const composition = createPromptComposition({
 *   id: 'release-summary',
 *   components: [roleComp, taskComp, formatComp],
 *   pattern: RTF_PATTERN
 * });
 * ```
 */
export const RTF_PATTERN = createCompositionPattern({
  id: 'rtf',
  description: 'Role, Task, Format - Everyday and well-defined tasks',
  components: [
    {
      key: 'role',
      description: 'Who the model acts as',
    },
    {
      key: 'task',
      description: 'What to do',
    },
    {
      key: 'format',
      description: 'Shape of the response (e.g., JSON, table, three bullet points)',
    },
  ],
});

/**
 * RISEN pattern: Role, Instructions, Steps, End goal, Narrowing.
 * For tasks with a known procedure and limits. The steps are text inside the prompt: Promptype does not run them.
 *
 * @example
 * ```typescript
 * import { createPromptComposition, RISEN_PATTERN } from 'promptype';
 *
 * const composition = createPromptComposition({
 *   id: 'contract-review',
 *   components: [roleComp, instructionsComp, stepsComp, endGoalComp, narrowingComp],
 *   pattern: RISEN_PATTERN
 * });
 * ```
 */
export const RISEN_PATTERN = createCompositionPattern({
  id: 'risen',
  description: 'Role, Instructions, Steps, End goal, Narrowing - Tasks with a procedure and limits',
  components: [
    {
      key: 'role',
      description: 'Who the model acts as',
    },
    {
      key: 'instructions',
      description: 'What to do',
    },
    {
      key: 'steps',
      description: 'Steps to follow, in order',
    },
    {
      key: 'endGoal',
      description: 'What the result is for',
    },
    {
      key: 'narrowing',
      description: 'Limits, such as scope, length or what to leave out',
    },
  ],
});

/**
 * CRISPE pattern: Capacity and role, Insight, Statement, Personality, Experiment.
 * For exploring several options in one response.
 *
 * @example
 * ```typescript
 * import { createPromptComposition, CRISPE_PATTERN } from 'promptype';
 *
 * const composition = createPromptComposition({
 *   id: 'product-names',
 *   components: [capacityComp, insightComp, statementComp, personalityComp, experimentComp],
 *   pattern: CRISPE_PATTERN
 * });
 * ```
 */
export const CRISPE_PATTERN = createCompositionPattern({
  id: 'crispe',
  description:
    'Capacity and role, Insight, Statement, Personality, Experiment - Exploring several options',
  components: [
    {
      key: 'capacity',
      description: 'Who the model acts as and what it knows',
    },
    {
      key: 'insight',
      description: 'Background information',
    },
    {
      key: 'statement',
      description: 'What to do',
    },
    {
      key: 'personality',
      description: 'Voice of the response',
    },
    {
      key: 'experiment',
      description: 'How many options to give and how they differ',
    },
  ],
});

/**
 * Collection of all prebuilt composition patterns.
 *
 * @property RACE - Role, Action, Context, Expectation pattern
 * @property COSTAR - Context, Objective, Style, Tone, Audience, Response pattern
 * @property CHAIN_OF_THOUGHT - Step-by-step reasoning pattern
 * @property FEW_SHOT - Examples-based learning pattern
 * @property RTF - Role, Task, Format pattern
 * @property RISEN - Role, Instructions, Steps, End goal, Narrowing pattern
 * @property CRISPE - Capacity and role, Insight, Statement, Personality, Experiment pattern
 *
 * @example
 * ```typescript
 * import { PREBUILT_PATTERNS } from 'promptype';
 *
 * const pattern = PREBUILT_PATTERNS.RACE;
 * const allPatternNames = Object.keys(PREBUILT_PATTERNS);
 * ```
 */
export const PREBUILT_PATTERNS = Object.freeze({
  RACE: RACE_PATTERN,
  COSTAR: COSTAR_PATTERN,
  CHAIN_OF_THOUGHT: CHAIN_OF_THOUGHT_PATTERN,
  FEW_SHOT: FEW_SHOT_PATTERN,
  RTF: RTF_PATTERN,
  RISEN: RISEN_PATTERN,
  CRISPE: CRISPE_PATTERN,
});

/**
 * Type helper for prebuilt pattern names.
 * Use this type to ensure type-safe access to PREBUILT_PATTERNS.
 *
 * @example
 * ```typescript
 * import { PrebuiltPatternName, PREBUILT_PATTERNS } from 'promptype';
 *
 * function getPattern(name: PrebuiltPatternName) {
 *   return PREBUILT_PATTERNS[name];
 * }
 *
 * const pattern = getPattern('RACE'); // ✓ Type-safe
 * const invalid = getPattern('InvalidName'); // ✗ TypeScript error
 * ```
 */
export type PrebuiltPatternName = keyof typeof PREBUILT_PATTERNS;
