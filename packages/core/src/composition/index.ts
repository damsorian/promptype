/**
 * Composition module - Factory and types for prompt compositions
 */

export { createPromptComposition } from './composition.factory.js';
export type {
  AsStringArgs,
  BuildArgs,
  CompositionItem,
  RoleGroup,
  ComposableComponent,
  InferredContext,
  InferredSchema,
  InferredShape,
  PromptComposition,
  PromptCompositionConfig,
  WrapperStyle,
  MessageRole,
} from './composition.types.js';
