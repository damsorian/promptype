import { assertKnownOptions } from '../../utils/errors/index.js';
import { ChainPattern, ChainPatternConfig, ChainPatternStep } from './chain-pattern.types.js';

/**
 * Options accepted by {@link createChainPattern} and by each of its steps.
 * `satisfies` keeps these lists in sync with the pattern types.
 * @internal
 */
const CHAIN_PATTERN_OPTIONS = {
  id: true,
  description: true,
  steps: true,
} as const satisfies Record<keyof ChainPatternConfig, true>;

const CHAIN_PATTERN_STEP_OPTIONS = {
  id: true,
  description: true,
} as const satisfies Record<keyof ChainPatternStep, true>;

/**
 * Creates a ChainPattern object.
 * Used to define structural patterns for multi-turn prompt chains.
 *
 * Chain patterns validate:
 * - Presence of required composition IDs
 * - Order of compositions
 *
 * Like composition patterns, chain patterns check structure only, never content.
 *
 * @param config - The chain pattern configuration
 * @returns A frozen ChainPattern instance
 * @throws {Error} If pattern ID is invalid (must start with letter, contain only alphanumeric/-/_)
 * @throws {Error} If steps array is empty
 * @throws {Error} If steps contain duplicate IDs
 * @throws {Error} If the pattern or one of its steps has an unknown option
 *
 * @example
 * const pattern = createChainPattern({
 *   id: 'draft-critique-refine',
 *   description: 'Iterative content refinement',
 *   steps: [
 *     { id: 'draft', description: 'Initial draft' },
 *     { id: 'critique', description: 'Critical review' },
 *     { id: 'refine', description: 'Final polish' }
 *   ]
 * });
 */
export function createChainPattern(config: ChainPatternConfig): ChainPattern {
  const { id, description, steps } = config;

  // Validate pattern ID - empty or whitespace
  const trimmedId = id.trim();
  if (trimmedId === '') {
    throw new Error(
      `[Promptype] Invalid chain pattern ID: "${id}".\n` +
        `> Pattern ID cannot be empty or whitespace only.`,
    );
  }

  // Validate pattern ID - length limit
  if (trimmedId.length > 255) {
    throw new Error(
      `[Promptype] Invalid chain pattern ID: "${id}".\n` +
        `> Pattern ID must be 255 characters or less. Current length: ${trimmedId.length}`,
    );
  }

  // Validate pattern ID format - must start with letter, alphanumeric/-/_ only
  const idPattern = /^[a-z][a-z0-9-_]*$/i;
  if (!idPattern.test(trimmedId)) {
    throw new Error(
      `[Promptype] Invalid chain pattern ID: "${id}".\n` +
        `> IDs must start with a letter and contain only letters, numbers, hyphens, or underscores.`,
    );
  }

  assertKnownOptions(config, CHAIN_PATTERN_OPTIONS, `chain pattern "${trimmedId}"`);

  // Validate steps array is not empty
  if (steps.length === 0) {
    throw new Error(`[Promptype] Chain pattern "${id}" must have at least one step.`);
  }

  // Validate and normalize step IDs
  const normalizedSteps = steps.map((step) => {
    const trimmedStepId = step.id.trim();

    // Check for empty step IDs
    if (trimmedStepId === '') {
      throw new Error(
        `[Promptype] Chain pattern "${id}" has invalid step.\n` +
          `> Step ID cannot be empty or whitespace only.`,
      );
    }

    // Check step ID length
    if (trimmedStepId.length > 255) {
      throw new Error(
        `[Promptype] Chain pattern "${id}" has invalid step.\n` +
          `> Step ID must be 255 characters or less. Current length: ${trimmedStepId.length}`,
      );
    }

    // Normalize Unicode to NFC (composed form)
    const normalizedId = trimmedStepId.normalize('NFC');

    assertKnownOptions(
      step,
      CHAIN_PATTERN_STEP_OPTIONS,
      `step "${normalizedId}" of chain pattern "${trimmedId}"`,
    );

    return Object.freeze({ ...step, id: normalizedId });
  });

  // Validate step IDs are unique (case-sensitive, after normalization)
  const ids = normalizedSteps.map((s) => s.id);
  const uniqueIds = new Set(ids);
  if (ids.length !== uniqueIds.size) {
    const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
    throw new Error(
      `[Promptype] Chain pattern "${id}" has duplicate step IDs.\n` +
        `> Duplicate IDs: ${[...new Set(duplicates)].join(', ')}`,
    );
  }

  // Frozen: prebuilt patterns are shared by every chain of the process
  return Object.freeze({
    id: trimmedId,
    description,
    steps: Object.freeze(normalizedSteps),
  });
}
