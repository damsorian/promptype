/**
 * Core module - Central types and utilities
 */

export type {
  ChatMessage,
  UniversalPromptInstance,
  BuildOptions,
  ComponentMetadata,
} from './core.types.js';
export { formatValidationError } from './errors/index.js';
export type { OptimizerConfig, OptimizationMetadata } from '../component/optimizer/index.js';
