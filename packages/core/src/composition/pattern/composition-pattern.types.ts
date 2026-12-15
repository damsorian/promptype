/**
 * Represents a single semantic component required by a structure pattern.
 *
 * @remarks
 * Patterns are optional and structural. When provided to a composition, they are
 * checked when the composition is created, to ensure the expected components are
 * present and in the expected order.
 *
 * @property key - Semantic identifier matching component key (e.g., 'role', 'task')
 * @property description - Optional human-readable explanation of component purpose
 */
export interface CompositionPatternComponent {
  /**
   * The semantic key that must be present in the composition's structure.
   * This should match the component's purpose (e.g., 'role', 'action', 'context').
   */
  readonly key: string;

  /**
   * An optional description of what this component represents. Useful for documentation.
   */
  readonly description?: string;
}

/**
 * Defines the structural pattern for a prompt composition (e.g., 'RACE', 'COSTAR').
 * Enforces which components must be present and in what order.
 *
 * @remarks
 * Patterns are optional configuration passed to `createPromptComposition()`.
 * When provided, the pattern is checked when the composition is created.
 * Use prebuilt patterns (RACE_PATTERN, COSTAR_PATTERN) or create custom patterns
 * with `createCompositionPattern()`.
 *
 * @property id - Unique pattern identifier (e.g., 'race', 'costar', 'chain-of-thought')
 * @property description - Optional explanation of pattern's purpose and use cases
 * @property components - Ordered array of required components
 */
export interface CompositionPattern {
  /**
   * Unique identifier for the pattern.
   * @example 'race' | 'costar' | 'chain-of-thought'
   */
  readonly id: string;

  /**
   * An optional description of the pattern and its intended use case.
   */
  readonly description?: string;

  /**
   * An ordered array of semantic components required by this pattern.
   * The composition must include every component, in the same order as defined here.
   * Extra components not listed in the pattern are allowed.
   */
  readonly components: readonly CompositionPatternComponent[];
}
