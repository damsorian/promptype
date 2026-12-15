import { encode, type EncodeOptions } from '@toon-format/toon';
import { assertKnownOptions } from '../../utils/errors/index.js';
import { serializeToJson } from '../component.serializer.js';
import type { OptimizerConfig, OptimizationResult } from './types.js';

/**
 * Options accepted by `optimizer` and by `optimizer.toon`.
 * `satisfies` keeps these lists in sync with their types.
 * @internal
 */
const OPTIMIZER_OPTIONS = {
  toon: true,
} as const satisfies Record<keyof OptimizerConfig, true>;

const TOON_OPTIONS = {
  indentSize: true,
  indent: true,
  delimiter: true,
  replacer: true,
} as const satisfies Record<keyof EncodeOptions, true>;

/**
 * TOON indents every level, so its size grows with the square of the depth:
 * deeply nested input would multiply the size of the prompt.
 * @internal
 */
const MAX_TOON_DEPTH = 20;

/**
 * Whether a JSON value has more than `levels` levels of nesting.
 * @internal
 */
function _isDeeperThan(value: unknown, levels: number): boolean {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  return levels === 0 || Object.values(value).some((item) => _isDeeperThan(item, levels - 1));
}

/**
 * Determines if a JSON value should be TOON-optimized
 * Only non-empty objects and arrays of objects have a TOON form worth using
 *
 * @param value - Value to check
 * @returns true if value should be optimized
 */
export function shouldOptimize(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || Object.keys(value).length === 0) {
    return false;
  }

  if (Array.isArray(value) && !value.every((item) => typeof item === 'object' && item !== null)) {
    return false;
  }

  return !_isDeeperThan(value, MAX_TOON_DEPTH);
}

/**
 * Checks an optimizer configuration when the component is created.
 *
 * @param config - Optimizer configuration
 * @param contextLabel - What is being configured, e.g. `component "users"`
 * @throws {Error} When an option is unknown or has a value TOON does not accept
 */
export function validateOptimizerConfig(config: OptimizerConfig, contextLabel: string): void {
  assertKnownOptions(config, OPTIMIZER_OPTIONS, `optimizer of ${contextLabel}`);

  const { toon } = config;
  if (toon === undefined || typeof toon === 'boolean') {
    return;
  }

  if (typeof toon !== 'object' || (toon as unknown) === null) {
    throw new Error(
      `[Promptype] Invalid "toon" option in optimizer of ${contextLabel}.\n` +
        `> Use true, false or an object with TOON options.`,
    );
  }

  assertKnownOptions(toon, TOON_OPTIONS, `"toon" in optimizer of ${contextLabel}`);

  try {
    // TOON checks its options while encoding; leave out the user's replacer
    encode([{ a: { b: 1 } }], { ...toon, replacer: undefined });
  } catch (error) {
    throw new Error(
      `[Promptype] Invalid TOON options in optimizer of ${contextLabel}.\n` +
        `> ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}

/**
 * Applies TOON optimization to the keys of an input object that have a TOON form
 *
 * @param input - Input data to optimize
 * @param config - Optimizer configuration
 * @returns Optimization result with the optimized keys and metadata
 */
export function optimizeInput(
  input: Record<string, unknown>,
  config: OptimizerConfig,
): OptimizationResult {
  // No prototype, so a field such as `constructor` is undefined when it was not optimized
  const optimized = Object.create(null) as Record<string, string>;

  if (config.toon) {
    // Use custom config if provided, otherwise use TOON defaults
    const toonConfig = typeof config.toon === 'boolean' ? undefined : config.toon;

    for (const [key, value] of Object.entries(input)) {
      if (typeof value !== 'object' || value === null) {
        continue;
      }

      // Encode the JSON form: TOON writes class instances as null
      const json = serializeToJson(value);
      const jsonValue: unknown = json === undefined ? undefined : JSON.parse(json);
      if (shouldOptimize(jsonValue)) {
        optimized[key] = encode(jsonValue, toonConfig);
      }
    }
  }

  return {
    optimized,
    metadata: { keysOptimized: Object.keys(optimized) },
  };
}
