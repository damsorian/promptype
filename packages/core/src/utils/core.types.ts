import type { OptimizationMetadata } from '../component/optimizer/types.js';

// Re-export for convenience
export type { OptimizationMetadata };

/**
 * Standard message format for chat-based LLM APIs.
 * Compatible with OpenAI, Anthropic, Google, and most other providers.
 *
 * @property role - The role of the message sender
 * @property content - The text content of the message
 *
 * @example
 * ```typescript
 * const messages: ChatMessage[] = [
 *   { role: "system", content: "You are a helpful assistant." },
 *   { role: "user", content: "What is TypeScript?" }
 * ];
 * ```
 */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/**
 * Build options for prompt composition rendering.
 *
 * @property context - Optional runtime context propagated to all components
 *
 * @example
 * ```typescript
 * const prompt = composition.build(data, {
 *   context: { locale: "es", environment: "production" }
 * });
 * ```
 */
export interface BuildOptions {
  context?: Record<string, unknown>;
}

/**
 * Metadata about a single component's rendering.
 *
 * @property key - The semantic key of the component
 * @property optimization - Optimization details (if optimizer configured)
 */
export interface ComponentMetadata {
  key: string;
  optimization?: OptimizationMetadata;
}

/**
 * A fully built and validated prompt instance, ready for LLM consumption.
 *
 * @remarks
 * This is the final output of `composition.build()`. It provides:
 * - Multiple output formats (string, messages)
 * - Metadata (composition ID, input data and components)
 *
 * @example
 * ```typescript
 * const prompt = composition.build({ role: "assistant", task: "help users" });
 *
 * // Use with completion APIs
 * const text = prompt.asString();
 *
 * // Use with chat APIs
 * const messages = prompt.asMessages();
 * ```
 */
export interface UniversalPromptInstance {
  /**
   * Returns the complete prompt as a single string.
   *
   * @returns The fully rendered prompt text
   *
   * @remarks
   * Ideal for completion models or frameworks that expect single text input.
   * Components that render an empty string are left out, without separator or wrapper.
   */
  asString(): string;

  /**
   * Returns the prompt as an array of structured chat messages.
   *
   * @returns Array of chat messages with role and content
   *
   * @remarks
   * Standard format for chat models (OpenAI, Anthropic, Google, etc.).
   * Components that render an empty string add no message, so the array can be empty
   * and a message's position can change with the input.
   */
  asMessages(): ChatMessage[];

  /**
   * Metadata about the built prompt instance.
   *
   * @property id - Unique ID of the composition that generated this instance
   * @property inputData - The data used to build this instance
   * @property components - Metadata of every component, in order, including those that render empty
   */
  readonly metadata: {
    id: string;
    inputData: Record<string, unknown>;
    components: ComponentMetadata[];
  };
}
