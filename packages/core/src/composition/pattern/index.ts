/**
 * Composition Pattern module - Structural validation for compositions
 */

export { createCompositionPattern } from './composition-pattern.factory.js';
export type {
  CompositionPattern,
  CompositionPatternComponent,
} from './composition-pattern.types.js';
export {
  PREBUILT_PATTERNS,
  RACE_PATTERN,
  COSTAR_PATTERN,
  CHAIN_OF_THOUGHT_PATTERN,
  FEW_SHOT_PATTERN,
  RTF_PATTERN,
  RISEN_PATTERN,
  CRISPE_PATTERN,
} from './composition-pattern.prebuilt.js';
export type { PrebuiltPatternName } from './composition-pattern.prebuilt.js';
