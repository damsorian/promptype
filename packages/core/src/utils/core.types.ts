import type { OptimizationMetadata } from '../component/optimizer/types.js';

// Re-export for convenience
export type { OptimizationMetadata };

/**
 * @typedef MessageRole
 * Valid message roles for chat-based LLM APIs.
 */
export type MessageRole = 'system' | 'user' | 'assistant';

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
  role: MessageRole;
  content: string;
}

/**
 * Build options for prompt composition rendering.
 *
 * @property context - Runtime context for all components. Each `contextSchema` validates the
 *   fields that it declares; a component without one gets the whole object, not validated.
 *
 * @example
 * ```typescript
 * const prompt = composition.build(data, {
 *   context: { locale: "es", environment: "production" }
 * });
 * ```
 */
export interface BuildOptions<TContext = Record<string, unknown>> {
  context?: TContext;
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
export interface UniversalPromptInstance<
  TAsStringArgs extends [role?: MessageRole] = [role?: MessageRole],
> {
  /**
   * Returns the prompt as a single string.
   *
   * A composition with role groups needs a role, and returns only the text of that role, so
   * instructions and user text are never joined by accident.
   *
   * @returns The fully rendered prompt text, or the text of the role
   * @throws Error when the composition has role groups and `role` is missing, or has no such role
   *
   * @example
   * prompt.asString(); // Without role groups
   * prompt.asString('system'); // With role groups
   *
   * @remarks
   * Ideal for completion models or frameworks that expect single text input.
   * Components that render an empty string are left out, without separator or wrapper.
   */
  asString(...args: TAsStringArgs): string;

  /**
   * Returns the prompt as an array of structured chat messages.
   *
   * @returns Array of chat messages with role and content
   *
   * @remarks
   * Standard format for chat models (OpenAI, Anthropic, Google, etc.).
   * Each role group is one message, and so are the components between groups (`system`).
   * A message without text is left out, so the array can be empty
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
