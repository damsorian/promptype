import { z, ZodObject, ZodRawShape } from 'zod';
import { EmptyShape, IsOptionalInput, PromptComponent } from '../component/component.types.js';
import { UniversalPromptInstance, BuildOptions, MessageRole } from '../utils/core.types.js';
import { CompositionPattern } from './pattern/composition-pattern.types.js';

export type { MessageRole };

/**
 * @typedef WrapperStyle
 * Defines how component content should be wrapped with structural markers.
 * Useful for LLMs that prefer structured input formats.
 *
 * @example
 * // Custom wrapper with decorative separators
 * componentWrapper: {
 *   before: (key) => `--- ${key.toUpperCase()} ---\n`,
 *   after: (key) => `\n--- END ${key.toUpperCase()} ---`
 * }
 */
export type WrapperStyle =
  | 'none' // No wrapper (plain content)
  | 'xml' // XML-style tags: <key>\ncontent\n</key>
  | 'markdown' // Markdown headers: ## Key\ncontent
  | 'brackets' // Square brackets: [KEY]\ncontent\n[/KEY]
  | {
      // Custom wrapper functions
      before: (key: string) => string;
      after?: (key: string) => string;
    };

/**
 * A component as a composition sees it: every member except `template`, whose
 * parameter type depends on the schema. Any `PromptComponent` fits, whatever
 * its schema, so compositions can mix components.
 */
export type ComposableComponent = Pick<
  PromptComponent,
  'key' | 'schema' | 'contextSchema' | 'render' | 'optimizer' | 'description'
>;

/**
 * Components that share a message role. `asMessages()` returns one message per group.
 * A group contains components, not other groups.
 *
 * @example
 * { role: 'user', components: [question] }
 */
export interface RoleGroup<
  TComponents extends readonly ComposableComponent[] = readonly ComposableComponent[],
> {
  readonly role: MessageRole;
  readonly components: TComponents;
}

/**
 * An item of the `components` option: a component, or a group of components with a role.
 */
export type CompositionItem = ComposableComponent | RoleGroup;

/**
 * The components of `TItems` in order, without their groups.
 * @internal
 */
type FlatComponents<
  TItems extends readonly CompositionItem[],
  TFlat extends readonly ComposableComponent[] = [],
> = number extends TItems['length']
  ? readonly ComposableComponent[]
  : TItems extends readonly [infer THead, ...infer TRest extends readonly CompositionItem[]]
    ? FlatComponents<
        TRest,
        THead extends RoleGroup<infer TGroup>
          ? [...TFlat, ...TGroup]
          : THead extends ComposableComponent
            ? [...TFlat, THead]
            : TFlat
      >
    : TFlat;

/**
 * The arguments of `asString()` for a composition with these items: none without role
 * groups, and a role of the composition with them. Optional when the items are not known.
 */
export type AsStringArgs<TItems extends readonly CompositionItem[]> =
  number extends TItems['length']
    ? [role?: MessageRole]
    : Extract<TItems[number], RoleGroup> extends never
      ? []
      : [role: ItemRole<TItems[number]>];

/**
 * The role of an item. A component outside a group is part of a `system` message.
 * @internal
 */
type ItemRole<TItem> = TItem extends RoleGroup ? TItem['role'] : 'system';

/**
 * Merges the schema shapes of `TComponents` in order. A repeated key takes the later
 * schema; at runtime both must be the same schema, so the type is right either way.
 * @internal
 */
type MergeShapes<
  TComponents extends readonly ComposableComponent[],
  TShape extends ZodRawShape = EmptyShape,
> = TComponents extends readonly [
  infer THead extends ComposableComponent,
  ...infer TRest extends readonly ComposableComponent[],
]
  ? MergeShapes<TRest, Omit<TShape, keyof THead['schema']['shape']> & THead['schema']['shape']>
  : TShape;

/**
 * The schema shape inferred from `TComponents`.
 * Falls back to any shape when the components are not a tuple (for example a
 * `ComposableComponent[]` variable), because their schemas are unknown.
 */
export type InferredShape<TComponents extends readonly CompositionItem[]> =
  number extends FlatComponents<TComponents>['length']
    ? ZodRawShape
    : MergeShapes<FlatComponents<TComponents>> extends infer TShape extends ZodRawShape
      ? { [TKey in keyof TShape]: TShape[TKey] }
      : never;

/**
 * The Zod schema a composition infers from its components.
 */
export type InferredSchema<TComponents extends readonly CompositionItem[]> = ZodObject<
  InferredShape<TComponents>
>;

/**
 * Merges the context shapes of `TComponents`, without those that declare no `contextSchema`.
 * @internal
 */
type MergeContextShapes<
  TComponents extends readonly ComposableComponent[],
  TShape extends ZodRawShape = EmptyShape,
> = TComponents extends readonly [
  infer THead extends ComposableComponent,
  ...infer TRest extends readonly ComposableComponent[],
]
  ? MergeContextShapes<TRest, MergeContextShape<TShape, NonNullable<THead['contextSchema']>>>
  : TShape;

/** @internal */
type MergeContextShape<
  TShape extends ZodRawShape,
  TSchema extends ZodObject<ZodRawShape>,
> = string extends keyof TSchema['shape']
  ? TShape
  : Omit<TShape, keyof TSchema['shape']> & TSchema['shape'];

/**
 * The context of a composition: the fields that its components declare in `contextSchema`.
 * Other fields are allowed, so one context object can serve several compositions.
 */
export type InferredContext<TComponents extends readonly CompositionItem[]> =
  number extends FlatComponents<TComponents>['length']
    ? Record<string, unknown>
    : MergeContextShapes<FlatComponents<TComponents>> extends infer TShape extends ZodRawShape
      ? keyof TShape extends never
        ? Record<string, unknown>
        : z.input<ZodObject<{ [TKey in keyof TShape]: TShape[TKey] }>> & Record<string, unknown>
      : never;

/**
 * The arguments of `build()`. The data is optional when it has no required field, and the
 * options are required when the context has one.
 */
export type BuildArgs<TInput, TContext> = EmptyShape extends TContext
  ? IsOptionalInput<TInput> extends true
    ? [data?: TInput, options?: BuildOptions<TContext>]
    : [data: TInput, options?: BuildOptions<TContext>]
  : [data: TInput, options: BuildOptions<TContext> & { context: TContext }];

/**
 * @interface PromptCompositionConfig
 * Defines the configuration object required to create a PromptComposition.
 * This is the blueprint for a complete, structured prompt.
 */
export interface PromptCompositionConfig<
  TComponents extends readonly CompositionItem[] = readonly CompositionItem[],
  TSchema extends ZodObject<ZodRawShape> = InferredSchema<TComponents>,
> {
  /**
   * A unique identifier for the composition.
   * Must start with a letter and contain only alphanumeric characters, hyphens, or underscores.
   * Case-insensitive.
   *
   * @example 'medical-diagnosis' | 'chat-agent' | 'code_review'
   */
  id: string;

  /**
   * The ordered array of components that make up this composition.
   * Each component must have a unique semantic key (e.g., 'role', 'task', 'rules').
   * The framework will use these keys for pattern validation.
   *
   * The composition merges their schemas, in order, into the input type of `build()`.
   * Components can share a field only through the same schema constant.
   *
   * Group components with `{ role, components }` to choose the role of their message.
   * Components outside a group are part of a `system` message.
   *
   * @example
   * components: [
   *   { role: 'system', components: [role, policies] },
   *   { role: 'user', components: [question] },
   * ]
   *
   * Required.
   */
  components: TComponents;

  /**
   * Composition pattern for structural validation.
   * Pass a CompositionPattern object created with createCompositionPattern().
   *
   * When provided, the framework will validate the composition against the pattern's
   * required components and their order.
   *
   * @example
   * // Using a prebuilt pattern
   * import { RACE_PATTERN } from 'promptype';
   * pattern: RACE_PATTERN
   *
   * @example
   * // Using a custom pattern
   * const myPattern = createCompositionPattern({ ... });
   * pattern: myPattern
   *
   * Optional.
   */
  pattern?: CompositionPattern;

  /**
   * A function that receives the automatically inferred Zod schema from the `components`
   * and extends it with composition-level fields or rules between fields.
   *
   * It cannot redefine or remove a component field: components render their fields with
   * their own schema, so such a change would never reach the prompt. Change the component
   * schema instead. The added fields are validated and kept in `metadata.inputData`, but
   * templates do not receive them; use the `context` of `build()` for that.
   *
   * @param inferredSchema - The merged Zod schema automatically inferred from all component schemas
   * @returns The same schema with new fields or refinements
   *
   * @example
   * augmentSchema: (schema) =>
   *   schema
   *     .extend({ requestId: z.string() })
   *     .refine((data) => data.from !== data.to, { path: ['to'], message: 'Must differ from "from"' })
   *
   * Optional.
   */
  augmentSchema?: (inferredSchema: NoInfer<InferredSchema<TComponents>>) => TSchema;

  /**
   * A brief description of the composition's purpose.
   * Optional.
   */
  description?: string;

  /**
   * Wrapper style for component rendering.
   * Wraps each component's content with structural markers for better LLM parsing.
   *
   * - 'none': No wrapper (default, plain content)
   * - 'xml': XML-style tags with multi-line format: <key>\ncontent\n</key>
   * - 'markdown': Markdown headers: ## Key\ncontent
   * - 'brackets': Square brackets: [KEY]\ncontent\n[/KEY]
   * - Custom object: { before: (key) => string, after?: (key) => string }
   *
   * @default 'none'
   */
  componentWrapper?: WrapperStyle;

  /**
   * Component keys mapped to message roles for multi-message output.
   * When provided, asMessages() will generate multiple messages instead of a single system message.
   * Components without a role are left out of asMessages(). A key that matches no component throws.
   * @deprecated Group the components instead: `components: [{ role: 'user', components: [task] }]`.
   * It cannot be combined with role groups, and the next major version removes it.
   * @example { role: 'system', task: 'user', examples: 'assistant' }
   */
  messageRoles?: Record<string, MessageRole>;
}

/**
 * @interface PromptComposition
 * Represents the functional object returned by the `createPromptComposition` factory.
 * It's the primary interface for building and inspecting a complete prompt.
 */
export interface PromptComposition<
  TInput = unknown,
  TAsStringArgs extends [role?: MessageRole] = [role?: MessageRole],
  TContext = Record<string, unknown>,
> extends Readonly<Omit<PromptCompositionConfig, 'components' | 'augmentSchema'>> {
  /**
   * The components of this composition, in order, without their role groups.
   */
  readonly components: readonly ComposableComponent[];

  /**
   * The inferred or augmented input schema.
   *
   * Useful for understanding what data structure the composition expects,
   * or for integrating with form validation libraries.
   * Rules on a whole component schema (an object-level `.refine()`) run only in `build()`.
   *
   * @example
   * const schema = composition.schema;
   * const isValid = schema.safeParse(data).success;
   */
  readonly schema: ZodObject<ZodRawShape>;

  /**
   * The context fields that the components declare in `contextSchema`.
   * `undefined` when no component declares one.
   */
  readonly contextSchema?: ZodObject<ZodRawShape>;

  /**
   * Builds the final prompt instance with rendered content.
   *
   * **This is the main method for production use.**
   *
   * Validates input data, renders all components, applies wrappers,
   * and returns a complete prompt instance.
   *
   * @param data - Input data matching the composition's schema. Typed from the
   *   component schemas (and `augmentSchema`), so TypeScript checks it at compile time.
   *   Optional when it has no required field.
   * @param options - Build options. Required when a `contextSchema` has a required field
   * @returns A UniversalPromptInstance with string and message representations
   * @throws Error with formatted validation message if the data or the context is invalid
   *
   * @example
   * const composition = createPromptComposition({
   *   components: [roleComp, taskComp, rulesComp]
   * });
   *
   * const prompt = composition.build({
   *   role: 'doctor',
   *   task: 'analyze lab results'
   * });
   *
   * console.log(prompt.asString());
   */
  build(...args: BuildArgs<TInput, TContext>): UniversalPromptInstance<TAsStringArgs>;
}
