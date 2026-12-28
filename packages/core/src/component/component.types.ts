import { z, ZodObject, ZodRawShape } from 'zod';
import type { OptimizerConfig, OptimizationMetadata } from './optimizer/types.js';

/**
 * The shape of a component without a schema: it takes no input.
 */
// eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type -- an empty Zod shape is intended
export type EmptyShape = Record<never, never>;

/**
 * Whether an input can be left out: every field of `TInput` is optional, or the fields are
 * not known, in which case the schema decides when it runs.
 * @internal
 */
export type IsOptionalInput<TInput> = unknown extends TInput
  ? false
  : EmptyShape extends TInput
    ? true
    : false;

/**
 * The context that a component receives: typed with a `contextSchema`, any record without it.
 * @internal
 */
export type ContextInput<TContext extends ZodRawShape> = string extends keyof TContext
  ? Record<string, unknown>
  : z.input<ZodObject<TContext>>;

/**
 * The arguments of `render()`. Each one is optional when it has no required field.
 */
export type RenderArgs<TInput, TContextInput> = EmptyShape extends TContextInput
  ? IsOptionalInput<TInput> extends true
    ? [data?: TInput, context?: TContextInput]
    : [data: TInput, context?: TContextInput]
  : [data: TInput, context: TContextInput];

/**
 * Result returned by component.render()
 * Contains the rendered content and metadata about optimization.
 */
export interface ComponentRenderResult {
  /**
   * The rendered string content of the component.
   */
  content: string;

  /**
   * Metadata about the render operation.
   */
  metadata: {
    /**
     * Optimization statistics (only present if optimizer is configured).
     * Lists which keys were optimized.
     */
    optimization?: OptimizationMetadata;
  };
}

/**
 * Parameters passed to template functions when rendering a component.
 *
 * @template TSchema - The Zod shape defining the component's input structure
 * @template TContext - The Zod shape of `contextSchema`
 */
export type TemplateFunctionParams<
  TSchema extends ZodRawShape,
  TContext extends ZodRawShape = ZodRawShape,
> = TemplateInputParams<TSchema> & TemplateContextParams<TContext>;

/**
 * The context of a template: validated with a `contextSchema`, any record without it.
 *
 * @example
 * // contextSchema: z.object({ language: z.enum(['English', 'Spanish']) })
 * template: ({ context }) => `Answer in ${context.language}.`
 */
export type TemplateContextParams<TContext extends ZodRawShape> = string extends keyof TContext
  ? { context?: Record<string, unknown> }
  : { context: z.infer<ZodObject<TContext>> };

/**
 * The input of a template.
 */
export interface TemplateInputParams<TSchema extends ZodRawShape> {
  /**
   * Validated input data matching the component's schema.
   * Type is inferred from the schema definition.
   *
   * @example
   * // Schema: z.object({ role: z.string(), expertise: z.array(z.string()) })
   * // input: { role: 'doctor', expertise: ['cardiology'] }
   */
  input: z.infer<ZodObject<TSchema>>;

  /**
   * TOON-optimized strings for array/object fields (when optimizer enabled).
   * Keys match input field names that were optimized.
   * A field is undefined when it was not optimized: the optimizer is not configured, or the
   * value has nothing to optimize (an empty array, for example). Fall back to `input`.
   *
   * @example
   * // Input: { users: [{ id: 1, name: 'Alice' }] }
   * // Optimized: { users: '[1]{id,name}:\n  1,Alice' }
   */
  optimized: { readonly [K in keyof TSchema]?: string };
}

/**
 * Function template signature for dynamic prompt rendering.
 * Receives validated input, optimized data, and optional context.
 *
 * @template TSchema - The Zod shape defining the component's input structure
 * @returns The rendered string content
 *
 * @example
 * const template: TemplateFunction<{ name: z.string() }> = ({ input }) => {
 *   return `Hello, ${input.name}!`;
 * };
 */
export type TemplateFunction<
  TSchema extends ZodRawShape,
  TContext extends ZodRawShape = ZodRawShape,
> = (params: TemplateFunctionParams<TSchema, TContext>) => string;

/**
 * @interface PromptComponentConfig
 * Defines the configuration object required to create a new PromptComponent.
 */
export interface PromptComponentConfig<
  TSchema extends ZodRawShape = ZodRawShape,
  TContext extends ZodRawShape = ZodRawShape,
> {
  /**
   * A unique semantic key for the component (e.g., 'role', 'task', 'rules').
   * This key is used for component identification and pattern validation.
   * @required
   */
  key: string;

  /**
   * A Zod schema that defines and validates the input variables needed by the template.
   * Optional - if not provided, defaults to an empty object schema.
   */
  schema?: ZodObject<TSchema>;

  /**
   * A Zod schema for the `context` fields that the template uses.
   * With it, the template gets a typed and validated context with only these fields.
   * Without it, the template gets the whole context as it is, not validated.
   *
   * @example
   * contextSchema: z.object({ language: z.enum(['English', 'Spanish']) })
   */
  contextSchema?: ZodObject<TContext>;

  /**
   * The prompt's template. Can be:
   * - String: Simple `{{variable}}` interpolation
   * - Function: Dynamic logic with access to input, optimized data, and context
   *
   * @example
   * // String template
   * template: 'You are a {{role}}'
   *
   * // Function template
   * template: ({ input, optimized, context }) => {
   *   return `Role: ${input.role}`;
   * }
   */
  template: string | TemplateFunction<TSchema, TContext>;

  /**
   * Optional optimizer configuration for compact serialization
   * @see OptimizerConfig
   */
  optimizer?: OptimizerConfig;

  /**
   * A brief description of the component's purpose. Useful for documentation.
   * @optional
   */
  description?: string;
}

/**
 * @interface PromptComponent
 * Represents a reusable, atomic piece of a prompt.
 * This is the object returned by the `createPromptComponent` factory function.
 * Extends the configuration with readonly properties and adds validation/rendering methods.
 */
export interface PromptComponent<
  TSchema extends ZodRawShape = ZodRawShape,
  TContext extends ZodRawShape = ZodRawShape,
> extends Readonly<PromptComponentConfig<TSchema, TContext>> {
  /**
   * The Zod schema that defines the component's input variables.
   * Always defined (defaults to empty object schema if not provided in config).
   * @override Makes schema required (vs optional in config)
   */
  readonly schema: ZodObject<TSchema>;

  /**
   * Renders the component with validated data and returns result with metadata.
   *
   * **Called internally by `composition.build()`**
   *
   * You typically don't need to call this directly in production code.
   * The recommended workflow is:
   * 1. Create components with `createPromptComponent()`
   * 2. Compose them with `createPromptComposition()`
   * 3. Build with `composition.build()` ← **Use this in production**
   *
   * **When to use `render()` directly:**
   * - Unit testing individual component output and optimization
   * - Debugging component rendering logic and optimization
   * - A/B testing different optimizer configurations
   * - Using a standalone component without composition (rare)
   *
   * @param data - Input data matching the component's schema. Fields with a default are optional,
   *   and so is `data` when it has no required field.
   * @param context - Context for cross-component data. Required when `contextSchema` has a required field
   * @returns Object with rendered content and metadata (optimization stats if optimizer configured)
   * @throws Error with formatted validation message if data is invalid
   *
   * @example
   * // ✅ Testing/Debugging
   * const result = component.render({ role: 'doctor' });
   * console.log(result.content); // "You are a doctor."
   * console.log(result.metadata.optimization); // undefined (no optimizer)
   *
   * // ✅ Testing optimization
   * const result = componentWithOptimizer.render({ users: [...] });
   * console.log(result.metadata.optimization?.keysOptimized); // ['users']
   *
   * // ✅ Error handling in tests
   * expect(() => component.render(invalidData)).toThrow();
   *
   * // ✅ Production (recommended)
   * const composition = createPromptComposition({
   *   components: [roleComp, taskComp, rulesComp]
   * });
   * const prompt = composition.build(data);
   */
  render(
    ...args: RenderArgs<z.input<ZodObject<TSchema>>, ContextInput<TContext>>
  ): ComponentRenderResult;
}
