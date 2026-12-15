import type { EncodeOptions } from '@toon-format/toon';

/**
 * Optimizer configuration for prompt components
 * Enables compact serialization of structured data
 */
export interface OptimizerConfig {
  /**
   * Enable TOON (Token-Oriented Object Notation) encoding
   * A more compact format than JSON for arrays of objects and nested objects
   *
   * - `true`: Uses TOON defaults (comma delimiter, 2-space indent)
   * - `EncodeOptions`: Custom TOON configuration (`delimiter`, `indentSize`, `replacer`)
   *
   * Invalid options throw when the component is created.
   *
   * Values are converted to JSON first, so both formats show the same data. A value stays
   * out of `optimized` when it has nothing to optimize (primitives, arrays of primitives,
   * empty arrays and objects) or is nested more than 20 levels deep, because the
   * indentation of TOON grows with the depth.
   *
   * @see https://github.com/toon-format/toon
   * @see {@link EncodeOptions} TOON configuration options
   *
   * @example
   * // Use defaults
   * optimizer: { toon: true }
   *
   * @example
   * // Custom configuration for tab-delimited output
   * optimizer: {
   *   toon: {
   *     delimiter: '\t',
   *     indentSize: 4
   *   }
   * }
   */
  toon?: boolean | EncodeOptions;
}

/**
 * Optimization metadata tracked per component
 *
 * @example
 * { keysOptimized: ['users', 'products'] }
 */
export interface OptimizationMetadata {
  /**
   * Keys from input object that were optimized
   * Empty array if no optimization occurred
   */
  keysOptimized: string[];
}

/**
 * Result of optimization process
 *
 * @example
 * // Input: { users: [{ id: 1, name: "Alice" }] }
 * const result: OptimizationResult = {
 *   optimized: { users: "[1]{id,name}:\n  1,Alice" },
 *   metadata: { keysOptimized: ['users'] }
 * }
 */
export interface OptimizationResult {
  /**
   * TOON-encoded strings, only for the input keys that were optimized
   */
  optimized: Readonly<Record<string, string | undefined>>;

  /**
   * Optimization metadata
   * Lists which keys were optimized
   */
  metadata: OptimizationMetadata;
}
