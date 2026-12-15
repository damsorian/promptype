import { PromptChain, PromptChainConfig, ChainHistory } from './chain.types.js';
import { PromptComposition } from '../composition/composition.types.js';
import { UniversalPromptInstance } from '../utils/core.types.js';
import { assertKnownOptions } from '../utils/errors/index.js';
import { ChainPattern } from './pattern/chain-pattern.types.js';

/**
 * Options accepted by {@link createPromptChain}.
 * `satisfies` keeps this list in sync with {@link PromptChainConfig}.
 * @internal
 */
const CHAIN_OPTIONS = {
  id: true,
  description: true,
  steps: true,
  pattern: true,
} as const satisfies Record<keyof PromptChainConfig, true>;

/**
 * Validates that a chain ID follows the format of composition IDs.
 *
 * @throws {Error} When the ID does not match /^[a-z][a-z0-9-_]*$/i
 * @internal
 */
function _validateChainId(id: unknown): void {
  if (typeof id !== 'string' || !/^[a-z][a-z0-9-_]*$/i.test(id)) {
    throw new Error(
      `[Promptype] Invalid chain ID: "${String(id)}".\n` +
        `> IDs must start with a letter and contain only letters, numbers, hyphens, or underscores.`,
    );
  }
}

/**
 * Validates that all composition IDs in steps are unique.
 *
 * Ensures no duplicate IDs exist, which would cause ambiguity in step references
 * and history tracking. Uses a Set to detect duplicates efficiently.
 *
 * @param steps - Array of compositions to validate
 * @param chainId - Chain ID for error messages
 * @throws {Error} When duplicate composition IDs are found
 *
 * @example
 * // Valid: all unique IDs
 * _validateUniqueIds([comp1, comp2, comp3], 'my-chain'); // ✓
 *
 * @example
 * // Invalid: duplicate IDs throw error
 * _validateUniqueIds([comp1, comp2, comp1], 'my-chain');
 * // Error: Chain "my-chain" has duplicate composition IDs...
 *
 * @internal
 */
function _validateUniqueIds(steps: readonly PromptComposition[], chainId: string): void {
  const ids = steps.map((comp) => comp.id);
  const uniqueIds = new Set(ids);

  if (ids.length !== uniqueIds.size) {
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    throw new Error(
      `[Promptype] Chain "${chainId}" has duplicate composition IDs.\n` +
        `> Duplicate IDs: ${[...new Set(duplicates)].join(', ')}\n` +
        `> All composition IDs must be unique within a chain.`,
    );
  }
}

/**
 * Validates that the chain steps match the provided chain pattern.
 *
 * Performs structural validation only - checks composition IDs and their order.
 * Does NOT validate content: no pattern in Promptype checks rendered text.
 *
 * Rules enforced:
 * 1. All pattern step IDs must exist in the chain steps
 * 2. Pattern step IDs must appear in the same relative order in chain
 * 3. Chain MAY have additional steps not in the pattern
 *
 * @param steps - Array of compositions in the chain
 * @param pattern - Chain pattern to validate against
 * @param chainId - Chain ID for error messages
 * @throws {Error} When required pattern IDs are missing from steps
 * @throws {Error} When pattern IDs appear out of order in steps
 *
 * @example
 * // Valid: pattern IDs exist and are in order
 * // Pattern: [think, act]
 * // Steps: [think, act, observe] ✓ (observe is extra, OK)
 *
 * @example
 * // Invalid: missing pattern ID
 * // Pattern: [think, act, observe]
 * // Steps: [think, act] ✗ (missing observe)
 *
 * @example
 * // Invalid: wrong order
 * // Pattern: [think, act, observe]
 * // Steps: [think, observe, act] ✗ (act after observe)
 *
 * @internal
 */
function _validateChainPattern(
  steps: readonly PromptComposition[],
  pattern: ChainPattern,
  chainId: string,
): void {
  const stepIds = steps.map((comp) => comp.id);
  const patternIds = pattern.steps.map((step) => step.id);

  // Check if all pattern IDs exist in steps
  const missingIds = patternIds.filter((id) => !stepIds.includes(id));
  if (missingIds.length > 0) {
    throw new Error(
      `[Promptype] Chain "${chainId}" does not match pattern "${pattern.id}".\n` +
        `> Missing composition IDs: ${missingIds.join(', ')}\n` +
        `> Expected IDs from pattern: ${patternIds.join(', ')}\n` +
        `> Actual IDs in chain: ${stepIds.join(', ')}`,
    );
  }

  // Check order - pattern IDs must appear in same order in steps
  let lastFoundIndex = -1;
  for (const patternId of patternIds) {
    const foundIndex = stepIds.indexOf(patternId);
    if (foundIndex <= lastFoundIndex) {
      throw new Error(
        `[Promptype] Chain "${chainId}" violates pattern "${pattern.id}" order.\n` +
          `> Composition "${patternId}" appears out of order.\n` +
          `> Expected order: ${patternIds.join(' → ')}\n` +
          `> Actual order: ${stepIds.join(' → ')}`,
      );
    }
    lastFoundIndex = foundIndex;
  }
}

/**
 * Creates a PromptChain object from a configuration.
 *
 * Chains are stateful multi-turn prompt execution flows designed for sequential AI workflows.
 * Use them when you need:
 * - Sequential prompt chains (draft → critique → refine, or think → act → observe)
 * - Execution history tracking and auditing
 * - Progress monitoring across steps
 * - State management for multi-step reasoning or agent workflows
 *
 * For single prompts or stateless compositions, use {@link createPromptComposition} instead.
 *
 * **A chain holds the state of one run.** Create one per request or conversation, for example
 * with a function that calls `createPromptChain`. Requests that share a chain mix their steps
 * and history.
 *
 * @param config - The chain configuration object
 * @returns A PromptChain instance with stateful navigation methods
 *
 * @throws {Error} When the ID is not valid or an option is unknown
 * @throws {Error} When steps array is empty
 * @throws {Error} When steps contain duplicate composition IDs
 * @throws {Error} When pattern validation fails (missing IDs or wrong order)
 *
 * @see {@link PromptChainConfig} - Configuration interface
 * @see {@link PromptChain} - Return type interface
 * @see {@link createChainPattern} - Create validation patterns
 * @see {@link createPromptComposition} - For single prompts
 *
 * @example
 * // Basic usage - iterative content refinement
 * const createRefinementChain = () =>
 *   createPromptChain({
 *     id: 'draft-critique-refine',
 *     description: 'Iterative content refinement',
 *     steps: [draftComp, critiqueComp, refineComp]
 *   });
 *
 * // Execute sequentially: next() takes the input of the step it advances to
 * const chain = createRefinementChain();
 * const draft = chain.current({ topic: 'AI Ethics' });
 * const critique = chain.next({ draft: draftResponse });
 * const final = chain.next({ draft: draftResponse, critique: critiqueResponse });
 *
 * @example
 * // With pattern validation - ensures correct structure
 * import { CHAIN_REACT_PATTERN } from 'promptype';
 *
 * const chain = createPromptChain({
 *   id: 'react-agent',
 *   steps: [thoughtComp, actionComp, observationComp],
 *   pattern: CHAIN_REACT_PATTERN // Validates step structure
 * });
 *
 * @example
 * // Error handling - duplicate IDs
 * try {
 *   const chain = createPromptChain({
 *     id: 'invalid',
 *     steps: [comp1, comp1] // ❌ Duplicate composition IDs
 *   });
 * } catch (error) {
 *   console.error('Chain creation failed:', error.message);
 *   // Error: Chain "invalid" has duplicate composition IDs...
 * }
 *
 * @example
 * // Edge case - single-step chain (valid but uncommon)
 * const singleStep = createPromptChain({
 *   id: 'simple',
 *   steps: [onlyComposition] // Valid, though composition alone may be simpler
 * });
 */
export function createPromptChain(config: PromptChainConfig): PromptChain {
  const { id, description, pattern } = config;

  _validateChainId(id);
  assertKnownOptions(config, CHAIN_OPTIONS, `chain "${id}"`);

  // Frozen copy: changing the steps later would bypass the checks below
  const steps = Object.freeze([...config.steps]);

  // Validation: steps must not be empty
  if (steps.length === 0) {
    throw new Error(
      `[Promptype] Chain "${id}" must have at least one step.\n` +
        `> Provide a non-empty array of PromptComposition objects in the 'steps' property.`,
    );
  }

  // Validation: all composition IDs must be unique
  _validateUniqueIds(steps, id);

  // Validation: if pattern is provided, validate structure
  if (pattern) {
    _validateChainPattern(steps, pattern, id);
  }

  // Internal state (mutable, encapsulated)
  let currentIndex = 0;
  const history: ChainHistory[] = [];

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // Stateful Navigation Methods
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  function current(
    data: unknown,
    context?: Record<string, unknown>,
  ): UniversalPromptInstance | null {
    return steps[currentIndex]?.build(data, { context }) ?? null;
  }

  function next(data: unknown, context?: Record<string, unknown>): UniversalPromptInstance | null {
    const executedStep = steps[currentIndex];
    if (!executedStep) {
      return null; // Already completed
    }

    // Build before changing the state: invalid data must not skip a step
    const prompt = steps[currentIndex + 1]?.build(data, { context }) ?? null;

    history.push({ index: currentIndex, id: executedStep.id, timestamp: new Date() });
    currentIndex++;

    return prompt;
  }

  function reset(): void {
    currentIndex = 0;
    history.length = 0; // Clear array in-place
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // State Introspection Methods
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  function getCurrentIndex(): number {
    return currentIndex;
  }

  function getNextStep(): PromptComposition | null {
    return steps[currentIndex + 1] ?? null;
  }

  function getHistory(): ChainHistory[] {
    // Copy the records too, so callers cannot change the history
    return history.map((record) => ({ ...record, timestamp: new Date(record.timestamp) }));
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // Helper Methods
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  function getStep(index: number): PromptComposition {
    const step = steps[index];
    if (!step) {
      throw new Error(
        `[Promptype] Chain "${id}" step index out of bounds.\n` +
          `> Requested index: ${String(index)}\n` +
          `> Valid range: 0 to ${String(steps.length - 1)}\n` +
          `> Total steps: ${String(steps.length)}`,
      );
    }
    return step;
  }

  function getStepById(id: string): PromptComposition | undefined {
    return steps.find((comp) => comp.id === id);
  }

  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  // Return Immutable API Object
  // ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  // `completed` and `progress` are getters, so they always reflect the current state
  const chain: PromptChain = {
    // Static configuration
    id,
    description,
    steps,
    pattern,

    // Stateful navigation methods
    current,
    next,
    reset,

    // State introspection
    getCurrentIndex,
    getNextStep,
    getHistory,
    get completed() {
      return currentIndex >= steps.length;
    },
    get progress() {
      const total = steps.length;
      return { current: currentIndex, total, percentage: (currentIndex / total) * 100 };
    },

    // Helper methods
    getStep,
    getStepById,
  };

  return Object.freeze(chain);
}
