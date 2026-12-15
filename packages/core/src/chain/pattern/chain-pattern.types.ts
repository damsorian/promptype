/**
 * Represents a required step (composition) in a chain pattern.
 * Like composition patterns, chain patterns check structure only, never content.
 *
 * @property id - The composition ID that must be present in the chain
 * @property description - Optional description of what this step represents
 */
export interface ChainPatternStep {
  /**
   * The composition ID that must be present in the chain.
   * This should match the composition.id of a step.
   *
   * @example 'draft' | 'critique' | 'refine'
   */
  readonly id: string;

  /**
   * An optional description of what this step represents.
   * Useful for documentation.
   *
   * @example 'Initial content generation step'
   */
  readonly description?: string;
}

/**
 * Configuration for creating a chain pattern.
 *
 * @property id - Unique identifier for this chain pattern
 * @property description - Optional description of the pattern's purpose
 * @property steps - Ordered array of composition steps required by this pattern
 */
export interface ChainPatternConfig {
  /**
   * Unique identifier for this chain pattern.
   * @example 'draft-critique-refine' | 'react' | 'chain-of-density'
   */
  readonly id: string;

  /**
   * Optional description of the pattern's purpose.
   */
  readonly description?: string;

  /**
   * Ordered array of composition steps required by this pattern.
   */
  readonly steps: readonly ChainPatternStep[];
}

/**
 * Defines the structural pattern for a multi-turn prompt chain.
 * Enforces which compositions must be present and in what order.
 *
 * Chain patterns focus on **structure** only (presence and order of steps).
 * Each composition checks its own structure with its composition pattern; neither pattern checks content.
 *
 * @property id - Unique identifier for the chain pattern
 * @property description - Optional description of the pattern and its intended use case
 * @property steps - Ordered array of composition steps required by this pattern
 *
 * @remarks
 * Pattern validation runs during createPromptChain() to ensure all required steps are present
 * and appear in the correct order.
 *
 * @example
 * const DRAFT_CRITIQUE_REFINE = createChainPattern({
 *   id: 'draft-critique-refine',
 *   description: 'Iterative refinement workflow',
 *   steps: [
 *     { id: 'draft', description: 'Initial draft' },
 *     { id: 'critique', description: 'Critical review' },
 *     { id: 'refine', description: 'Final polish' }
 *   ]
 * });
 */
export interface ChainPattern {
  /**
   * Unique identifier for the chain pattern.
   * @example 'draft-critique-refine' | 'react'
   */
  readonly id: string;

  /**
   * An optional description of the pattern and its intended use case.
   */
  readonly description?: string;

  /**
   * Ordered array of composition steps required by this pattern.
   * The validator enforces that compositions in the chain's steps
   * appear in the same order as defined here.
   */
  readonly steps: readonly ChainPatternStep[];
}
