/**
 * Promptype - Build LLM prompts from reusable components.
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
  RenderArgs,
  TemplateFunction,
  TemplateFunctionParams,
} from './component/index.js';

// --- Export Composition Feature ---
export { createPromptComposition } from './composition/index.js';
export type {
  AsStringArgs,
  BuildArgs,
  ComposableComponent,
  CompositionItem,
  InferredContext,
  InferredSchema,
  InferredShape,
  MessageRole,
  PromptComposition,
  PromptCompositionConfig,
  RoleGroup,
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
  RTF_PATTERN,
  RISEN_PATTERN,
  CRISPE_PATTERN,
} from './composition/pattern/index.js';
export type { PrebuiltPatternName } from './composition/pattern/index.js';

// --- Export Optimizer Feature ---
export type { OptimizerConfig, OptimizationMetadata } from './component/optimizer/types.js';

// --- Export Registry Feature ---
export { Promptype } from './registry/index.js';
export type { PromptypeConfig, CompositionEntry, CompositionInput } from './registry/index.js';

// --- Export Core Utilities ---
export { formatValidationError } from './utils/index.js';
