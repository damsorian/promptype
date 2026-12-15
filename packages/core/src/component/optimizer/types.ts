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
   * @throws {TypeError} If EncodeOptions contains invalid configuration values
   * @throws {RangeError} If indentSize is negative or delimiter is empty string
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
 * @template T - Type of the input object being optimized
 *
 * @example
 * // Optimization with TOON encoding
 * const input = { users: [{ id: 1, name: "Alice" }] };
 * const result: OptimizationResult<typeof input> = {
 *   original: input,
 *   optimized: { users: "[1]{id,name}:\n  1,Alice" },
 *   metadata: { keysOptimized: ['users'] }
 * }
 */
export interface OptimizationResult<T extends Record<string, unknown>> {
  /**
   * Original input (unchanged)
   * Preserved for reference or fallback
   */
  original: T;

  /**
   * TOON-encoded strings for optimized keys
   * Keys are a subset of keys in `original`
   * Only contains keys where optimization provides benefit
   */
  optimized: Partial<Record<keyof T, string>>;

  /**
   * Optimization metadata
   * Lists which keys were optimized
   */
  metadata: OptimizationMetadata;
}
