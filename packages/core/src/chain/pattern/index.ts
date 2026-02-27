/**
 * Chain Pattern module - Structural validation for chains
 */

export { createChainPattern } from './chain-pattern.factory.js';
export type { ChainPattern, ChainPatternStep, ChainPatternConfig } from './chain-pattern.types.js';
export {
  PREBUILT_CHAIN_PATTERNS,
  DRAFT_CRITIQUE_REFINE_PATTERN,
  REACT_PATTERN,
  CHAIN_OF_DENSITY_PATTERN,
  RESEARCH_OUTLINE_WRITE_EDIT_PATTERN,
  ANALYSIS_HYPOTHESIS_TEST_PATTERN,
} from './chain-pattern.prebuilt.js';
export type { PrebuiltChainPatternName } from './chain-pattern.prebuilt.js';
