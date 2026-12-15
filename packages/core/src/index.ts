/**
 * Promptype - A powerful and type-safe prompt engineering framework.
 *
 * This file serves as the main entry point to the library, exporting
 * all the public-facing APIs for creating and managing prompts.
 */

// --- Export Core Types ---
export type {
  ChatMessage,
  UniversalPromptInstance,
  BuildOptions,
  ComponentMetadata,
} from './utils/index.js';

// --- Export Component Feature ---
export { createPromptComponent } from './component/index.js';
export type {
  ComponentRenderResult,
  EmptyShape,
  PromptComponent,
  PromptComponentConfig,
  TemplateFunction,
  TemplateFunctionParams,
} from './component/index.js';

// --- Export Composition Feature ---
export { createPromptComposition } from './composition/index.js';
export type {
  ComposableComponent,
  InferredSchema,
  InferredShape,
  MessageRole,
  PromptComposition,
  PromptCompositionConfig,
  WrapperStyle,
} from './composition/index.js';

// --- Export Composition Pattern Feature ---
export { createCompositionPattern } from './composition/pattern/index.js';
export type {
  CompositionPattern,
  CompositionPatternComponent,
} from './composition/pattern/index.js';
export {
  PREBUILT_PATTERNS,
  RACE_PATTERN,
  COSTAR_PATTERN,
  CHAIN_OF_THOUGHT_PATTERN,
  FEW_SHOT_PATTERN,
  REACT_PATTERN as COMPOSITION_REACT_PATTERN,
} from './composition/pattern/index.js';
export type { PrebuiltPatternName } from './composition/pattern/index.js';

// --- Export Chain Feature ---
export { createPromptChain } from './chain/index.js';
export type { PromptChain, PromptChainConfig, ChainHistory, ChainProgress } from './chain/index.js';

// --- Export Chain Pattern Feature ---
export { createChainPattern } from './chain/pattern/index.js';
export type { ChainPattern, ChainPatternConfig, ChainPatternStep } from './chain/pattern/index.js';
export {
  PREBUILT_CHAIN_PATTERNS,
  DRAFT_CRITIQUE_REFINE_PATTERN,
  REACT_PATTERN as CHAIN_REACT_PATTERN,
  CHAIN_OF_DENSITY_PATTERN,
  RESEARCH_OUTLINE_WRITE_EDIT_PATTERN,
  ANALYSIS_HYPOTHESIS_TEST_PATTERN,
} from './chain/pattern/index.js';
export type { PrebuiltChainPatternName } from './chain/pattern/index.js';

// --- Export Optimizer Feature ---
export type { OptimizerConfig, OptimizationMetadata } from './component/optimizer/types.js';

// --- Export Registry Feature ---
export { Promptype } from './registry/index.js';
export type { PromptypeConfig, CompositionEntry, CompositionInput } from './registry/index.js';

// --- Export Core Utilities ---
export { formatValidationError } from './utils/index.js';
