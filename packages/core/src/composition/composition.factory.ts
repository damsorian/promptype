import { z, ZodObject, ZodRawShape } from 'zod';
import {
  AsStringArgs,
  ComposableComponent,
  CompositionItem,
  InferredContext,
  InferredSchema,
  MessageRole,
  PromptComposition,
  PromptCompositionConfig,
  RoleGroup,
  WrapperStyle,
} from './composition.types.js';
import { UniversalPromptInstance, ComponentMetadata, BuildOptions } from '../utils/core.types.js';
import { CompositionPattern } from './pattern/composition-pattern.types.js';
import { assertKnownOptions, formatValidationError } from '../utils/errors/index.js';

/**
 * Options accepted by {@link createPromptComposition}.
 * `satisfies` keeps this list in sync with {@link PromptCompositionConfig}.
 * @internal
 */
const COMPOSITION_OPTIONS = {
  id: true,
  components: true,
  pattern: true,
  augmentSchema: true,
  description: true,
  componentWrapper: true,
  messageRoles: true,
} as const satisfies Record<keyof PromptCompositionConfig, true>;

/** Options of `build()`. */
const BUILD_OPTIONS = {
  context: true,
} as const satisfies Record<keyof BuildOptions, true>;

/** Options of each `{ role, components }` group. */
const ROLE_GROUP_OPTIONS = {
  role: true,
  components: true,
} as const satisfies Record<keyof RoleGroup, true>;

const MESSAGE_ROLES: readonly string[] = ['system', 'user', 'assistant'] satisfies MessageRole[];

const WRAPPER_NAMES: readonly unknown[] = ['none', 'xml', 'markdown', 'brackets'];

/**
 * Validates that a composition ID follows the required format.
 * IDs must start with a letter and contain only alphanumeric characters, hyphens, or underscores.
 *
 * @param id - The composition ID to validate
 * @throws {Error} When ID format is invalid (doesn't match /^[a-z][a-z0-9-_]*$/i)
 *
 * @example
 * validateCompositionId('medical-diagnosis'); // ✓ Valid
 * validateCompositionId('chat_agent'); // ✓ Valid
 * validateCompositionId('123-invalid'); // ✗ Throws - starts with number
 * validateCompositionId('user@composition'); // ✗ Throws - contains @
 *
 * @internal
 */
function validateCompositionId(id: unknown): void {
  const validIdPattern = /^[a-z][a-z0-9-_]*$/i;

  if (typeof id !== 'string' || !validIdPattern.test(id)) {
    throw new Error(
      `[Promptype] Invalid composition ID: "${String(id)}".\n` +
        `> IDs must start with a letter and contain only alphanumeric characters, hyphens, or underscores.\n` +
        `> Examples: "medical-diagnosis", "chat_agent", "codeReview"`,
    );
  }
}

/**
 * Validates the wrapper style when the composition is created.
 *
 * @throws {Error} When the style is not a known name or an object with a `before` function
 * @internal
 */
function _validateWrapper(compositionId: string, wrapperStyle: WrapperStyle): void {
  if (WRAPPER_NAMES.includes(wrapperStyle)) {
    return;
  }

  const custom: unknown = wrapperStyle;
  const isCustomWrapper =
    typeof custom === 'object' &&
    custom !== null &&
    'before' in custom &&
    typeof custom.before === 'function' &&
    (!('after' in custom) || custom.after === undefined || typeof custom.after === 'function');
  if (!isCustomWrapper) {
    throw new Error(
      `[Promptype] Invalid componentWrapper in composition "${compositionId}".\n` +
        `> Use ${WRAPPER_NAMES.map((name) => `"${String(name)}"`).join(', ')}, or an object with a "before" function and an optional "after" function.`,
    );
  }
}

function _isRoleGroup(item: CompositionItem): item is RoleGroup {
  return 'components' in item;
}

/**
 * Validates that `components` has only components and role groups.
 *
 * @throws {Error} When an item is not a component (`undefined` in a circular import, for
 *   example), a role is not supported, or a group is inside another group
 * @internal
 */
function _validateItems(compositionId: string, items: unknown, path = 'components'): void {
  if (!Array.isArray(items)) {
    throw new Error(
      `[Promptype] Composition "${compositionId}" needs an array of components in ${path}.`,
    );
  }

  for (const [index, item] of (items as unknown[]).entries()) {
    const itemPath = `${path}[${String(index)}]`;

    if (typeof item === 'object' && item !== null && 'components' in item) {
      if (path !== 'components') {
        throw new Error(
          `[Promptype] ${itemPath} of composition "${compositionId}" is a role group inside another group.\n` +
            `> Put every group in the components of the composition.`,
        );
      }
      assertKnownOptions(item, ROLE_GROUP_OPTIONS, `${itemPath} of composition "${compositionId}"`);
      const role = 'role' in item ? item.role : undefined;
      if (typeof role !== 'string' || !MESSAGE_ROLES.includes(role)) {
        throw new Error(
          `[Promptype] Invalid role "${String(role)}" in ${itemPath} of composition "${compositionId}".\n` +
            `> Valid roles: ${MESSAGE_ROLES.join(', ')}`,
        );
      }
      _validateItems(compositionId, item.components, `${itemPath}.components`);
      continue;
    }

    const isComponent =
      typeof item === 'object' &&
      item !== null &&
      'render' in item &&
      typeof item.render === 'function';
    if (!isComponent) {
      throw new Error(
        `[Promptype] ${itemPath} of composition "${compositionId}" is not a component.\n` +
          (item === undefined
            ? `> It is undefined. Check its import: a circular import can leave it without a value.`
            : `> Use a component made by createPromptComponent(), or a { role, components } group.`),
      );
    }
  }
}

/** Joins texts with a line break. Those that render empty add nothing to the prompt. */
function _joinTexts(texts: readonly string[]): string {
  return texts.filter((text) => text !== '').join('\n');
}

/** The components of one message. Without a role, they appear only in `asString()`. */
interface MessageGroup {
  role: MessageRole | undefined;
  components: ComposableComponent[];
}

/**
 * Splits the components into messages: one per role group, and one `system` message for
 * each run of components outside a group.
 * @internal
 */
function _groupByMessage(items: readonly CompositionItem[]): MessageGroup[] {
  const groups: MessageGroup[] = [];
  let looseGroup: MessageGroup | undefined;

  for (const item of items) {
    if (_isRoleGroup(item)) {
      groups.push({ role: item.role, components: [...item.components] });
      looseGroup = undefined;
      continue;
    }
    if (!looseGroup) {
      looseGroup = { role: 'system', components: [] };
      groups.push(looseGroup);
    }
    looseGroup.components.push(item);
  }

  return groups;
}

/**
 * Validates that every entry of `messageRoles` names a component and a known role,
 * so a typo cannot leave a component out of the messages.
 *
 * @throws {Error} When a key matches no component or a role is not supported
 * @internal
 */
function _validateMessageRoles(
  compositionId: string,
  messageRoles: Record<string, MessageRole>,
  componentKeys: ReadonlySet<string>,
): void {
  for (const [key, role] of Object.entries(messageRoles)) {
    if (!componentKeys.has(key)) {
      throw new Error(
        `[Promptype] messageRoles of composition "${compositionId}" has "${key}", which is not a component.\n` +
          `> Component keys: ${[...componentKeys].join(', ')}`,
      );
    }
    if (!MESSAGE_ROLES.includes(role)) {
      throw new Error(
        `[Promptype] Invalid role "${role}" for component "${key}" in composition "${compositionId}".\n` +
          `> Valid roles: ${MESSAGE_ROLES.join(', ')}`,
      );
    }
  }
}

/**
 * Applies a wrapper style to component content. Empty content stays empty.
 * @param content The rendered component content
 * @param key The component key (used in wrapper formatting)
 * @param wrapperStyle The wrapper style to apply
 * @returns The wrapped content
 * @internal
 */
function _applyWrapper(content: string, key: string, wrapperStyle: WrapperStyle): string {
  if (content === '' || wrapperStyle === 'none') {
    return content;
  }

  if (wrapperStyle === 'xml') {
    return `<${key}>\n${content}\n</${key}>`;
  }

  if (wrapperStyle === 'markdown') {
    // Capitalize first letter of key for markdown header
    const capitalizedKey = key.charAt(0).toUpperCase() + key.slice(1);
    return `## ${capitalizedKey}\n${content}`;
  }

  if (wrapperStyle === 'brackets') {
    const upperKey = key.toUpperCase();
    return `[${upperKey}]\n${content}\n[/${upperKey}]`;
  }

  // Custom wrapper
  const before = wrapperStyle.before(key);
  const after = wrapperStyle.after?.(key) ?? '';
  return `${before}${content}${after}`;
}

/**
 * Validates that the composition's components match a pattern's rules.
 * Checks that all required components are present and in the correct order.
 *
 * @param compositionId The ID of the composition being validated, for error messages.
 * @param compositionComponents The array of components from the composition.
 * @param pattern The pattern object to validate against.
 * @throws {Error} If the components do not comply with the pattern's rules.
 * @internal
 */
function _validatePattern(
  compositionId: string,
  compositionComponents: readonly { key: string }[],
  pattern: CompositionPattern,
): void {
  const requiredKeys = pattern.components.map((c) => c.key);
  const actualKeys = compositionComponents.map((c) => c.key);

  // 1. Presence Check
  const missingKeys = requiredKeys.filter((key) => !actualKeys.includes(key));
  if (missingKeys.length > 0) {
    throw new Error(
      `[Promptype] Composition "${compositionId}" does not match pattern "${
        pattern.id
      }".\n> Missing required components: ${missingKeys.join(', ')}`,
    );
  }

  // 2. Order Check (always enforced)
  // We only care about the order of the required keys, ignoring extra keys.
  const actualFilteredOrder = actualKeys.filter((key) => requiredKeys.includes(key));

  // Naive array comparison is fine here as we're dealing with primitive strings.
  if (JSON.stringify(actualFilteredOrder) !== JSON.stringify(requiredKeys)) {
    throw new Error(
      `[Promptype] Composition "${compositionId}" does not match pattern "${
        pattern.id
      }" required order.\n> Expected order: ${requiredKeys.join(
        ', ',
      )}\n>  Received order: ${actualFilteredOrder.join(', ')}`,
    );
  }
}

/**
 * Merges Zod schemas from multiple components into a single schema.
 *
 * Each component validates its fields with its own schema, so two different schemas
 * for one field could reject every input. A field can repeat only with the same schema.
 *
 * @param compositionId - The ID of the composition, for error messages
 * @param sources - Key and schema of each component
 * @param fieldLabel - What the fields are, for error messages
 * @returns Combined Zod schema object containing all the fields
 * @throws {Error} When two components define a field with different schemas
 * @internal
 */
function _mergeSchemas(
  compositionId: string,
  sources: readonly { key: string; schema: ZodObject<ZodRawShape> }[],
  fieldLabel = 'Field',
): ZodObject<ZodRawShape> {
  const shape: Record<string, ZodRawShape[string]> = {};
  const fieldOwners = new Map<string, string>(); // field -> component.key

  for (const { key, schema } of sources) {
    for (const [field, fieldSchema] of Object.entries(schema.shape)) {
      const owner = fieldOwners.get(field);
      if (owner !== undefined && shape[field] !== fieldSchema) {
        throw new Error(
          `[Promptype] ${fieldLabel} "${field}" has different schemas in components "${owner}" and "${key}" of composition "${compositionId}".\n` +
            `> To share the field, declare its schema once and use that constant in both components.\n` +
            `> Otherwise, rename one of the fields.`,
        );
      }

      fieldOwners.set(field, owner ?? key);
      shape[field] = fieldSchema;
    }
  }

  return z.object(shape);
}

/**
 * Validates that `augmentSchema` kept every component field as it was.
 *
 * Components render their fields with their own schema. A redefined field (a sanitizing
 * transform, for example) would change the metadata but never the prompt.
 *
 * @throws {Error} When the result is not an object schema, or a component field was redefined or removed
 * @internal
 */
function _validateAugmentedSchema(
  compositionId: string,
  inferredSchema: ZodObject<ZodRawShape>,
  augmentedSchema: unknown,
): void {
  if (!(augmentedSchema instanceof ZodObject)) {
    throw new Error(
      `[Promptype] augmentSchema of composition "${compositionId}" must return a Zod object schema.`,
    );
  }

  const { shape } = augmentedSchema;
  const changedField = Object.entries(inferredSchema.shape).find(
    ([field, fieldSchema]) => shape[field] !== fieldSchema,
  );
  if (changedField) {
    throw new Error(
      `[Promptype] augmentSchema of composition "${compositionId}" redefines or removes the component field "${changedField[0]}".\n` +
        `> Components render their fields with their own schema, so the change would not reach the prompt.\n` +
        `> Change the field in the component schema. Use augmentSchema to add fields or rules between fields.`,
    );
  }
}

/**
 * Merges the context schemas of the components that declare one.
 *
 * @returns The merged schema, or `undefined` when no component declares one
 * @throws {Error} When two components define a context field with different schemas
 * @internal
 */
function _inferContextSchema(
  compositionId: string,
  components: readonly ComposableComponent[],
): ZodObject<ZodRawShape> | undefined {
  const sources = components.flatMap(({ key, contextSchema }) =>
    contextSchema ? [{ key, schema: contextSchema }] : [],
  );
  return sources.length > 0 ? _mergeSchemas(compositionId, sources, 'Context field') : undefined;
}

/**
 * Picks the fields of one component from the composition input or context, so a strict schema does
 * not reject the fields of other components and a loose one does not receive them.
 * @internal
 */
function _pickFields(
  input: Readonly<Record<string, unknown>>,
  schema: ZodObject<ZodRawShape>,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.keys(schema.shape)
      .filter((field) => field in input) // Like Zod, which also reads inherited getters
      .map((field) => [field, input[field]]),
  );
}

/**
 * Creates a composition that combines multiple prompt components into a cohesive prompt structure.
 *
 * This is the main factory function for assembling structured prompts with validation,
 * schema inference, metadata, and pattern enforcement capabilities.
 *
 * @param config - Configuration object for the composition
 * @param config.id - Unique identifier for the composition (alphanumeric, underscores, hyphens; must start with a letter)
 * @param config.components - Array of prompt components, or `{ role, components }` groups, to compose
 * @param config.pattern - Optional pattern that enforces component presence and order
 * @param config.augmentSchema - Optional function that adds fields or refinements to the inferred schema
 * @param config.description - Optional description of the composition's purpose
 * @param config.componentWrapper - Wrapping style for components: "xml", "markdown", "brackets", "none", or custom function (default: "none")
 * @param config.messageRoles - Deprecated: use role groups in `components`
 *
 * @returns A PromptComposition object with schema, build method, and metadata access
 * @throws {Error} When an option is unknown or invalid, the components do not match the pattern, or their schemas conflict
 *
 * @example
 * ```typescript
 * const composition = createPromptComposition({
 *   id: "support_email",
 *   components: [systemComponent, contextComponent, instructionComponent],
 *   componentWrapper: "xml",
 * });
 *
 * const prompt = composition.build({
 *   context: "User reported bug #123",
 *   instruction: "Draft empathetic response"
 * });
 * console.log(prompt.asString());
 * ```
 */
export function createPromptComposition<
  const TComponents extends readonly CompositionItem[],
  TSchema extends ZodObject<ZodRawShape> = InferredSchema<TComponents>,
>(
  config: PromptCompositionConfig<TComponents, TSchema>,
): PromptComposition<z.input<TSchema>, AsStringArgs<TComponents>, InferredContext<TComponents>> {
  // --- Initial Validation and Schema Inference ---
  const {
    id,
    components: items,
    pattern,
    augmentSchema,
    description,
    componentWrapper = 'none',
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- supported until the next major
    messageRoles,
  } = config;

  // Validate composition ID format
  validateCompositionId(id);
  assertKnownOptions(config, COMPOSITION_OPTIONS, `composition "${id}"`);
  _validateWrapper(id, componentWrapper);
  _validateItems(id, items);

  const hasRoleGroups = items.some(_isRoleGroup);
  const itemGroups = _groupByMessage(items);
  const components = itemGroups.flatMap((group) => group.components);

  // Validate no duplicate component keys
  const seenComponentKeys = new Set<string>();
  for (const component of components) {
    if (seenComponentKeys.has(component.key)) {
      throw new Error(
        `[Promptype] Duplicate component key "${component.key}" in composition "${id}".\n` +
          `> Each component must have a unique key.\n` +
          `> Consider using descriptive, semantic keys like "context", "instructions", "examples".`,
      );
    }
    seenComponentKeys.add(component.key);
  }

  if (messageRoles) {
    if (hasRoleGroups) {
      throw new Error(
        `[Promptype] Composition "${id}" has role groups and messageRoles.\n` +
          `> Remove messageRoles: the groups already set the role of each message.`,
      );
    }
    _validateMessageRoles(id, messageRoles, seenComponentKeys);
  }

  // With messageRoles, each component is its own message
  const messageGroups: MessageGroup[] = messageRoles
    ? components.map((component) => ({
        role: Object.hasOwn(messageRoles, component.key) ? messageRoles[component.key] : undefined,
        components: [component],
      }))
    : itemGroups;
  const roles = new Set(messageGroups.map((group) => group.role));

  // Validate pattern structure (presence and order) if provided
  if (pattern) {
    _validatePattern(id, components, pattern);
  }

  const inferredSchema = _mergeSchemas(id, components);
  // _mergeSchemas builds at runtime the schema that InferredSchema<TComponents> describes
  const finalSchema: ZodObject<ZodRawShape> = augmentSchema
    ? augmentSchema(inferredSchema)
    : inferredSchema;
  _validateAugmentedSchema(id, inferredSchema, finalSchema);
  const contextSchema = _inferContextSchema(id, components);

  // Private helper function for rendering components, grouped by message
  const renderGroups = (
    data: unknown,
    context: Readonly<Record<string, unknown>> | undefined,
  ): {
    validatedData: Record<string, unknown>;
    groups: { role: MessageRole | undefined; text: string }[];
    componentsMetadata: ComponentMetadata[];
  } => {
    const validation = finalSchema.safeParse(data);
    if (!validation.success) {
      throw new Error(formatValidationError(validation.error, `Composition "${id}"`), {
        cause: validation.error,
      });
    }

    // Each component parses its own fields from the original input with its own schema,
    // so transforms are not applied on top of the result of the composition schema
    const input = data as Readonly<Record<string, unknown>>; // finalSchema accepts only objects

    const contextValidation = contextSchema?.safeParse(context ?? {});
    if (contextValidation && !contextValidation.success) {
      throw new Error(
        formatValidationError(contextValidation.error, `Context of composition "${id}"`),
        { cause: contextValidation.error },
      );
    }

    const componentsMetadata: ComponentMetadata[] = [];
    const groups = messageGroups.map(({ role, components: groupComponents }) => {
      const texts = groupComponents.map((component) => {
        const { content, metadata } = component.render(
          _pickFields(input, component.schema),
          component.contextSchema ? _pickFields(context ?? {}, component.contextSchema) : context,
        );
        componentsMetadata.push({
          key: component.key,
          ...(metadata.optimization && { optimization: metadata.optimization }),
        });
        return _applyWrapper(content, component.key, componentWrapper);
      });
      return { role, text: _joinTexts(texts) };
    });

    return { validatedData: validation.data, groups, componentsMetadata };
  };

  // --- Returned Object Implementation ---
  const composition: PromptComposition<
    z.input<TSchema>,
    AsStringArgs<TComponents>,
    InferredContext<TComponents>
  > = {
    id,
    components,
    pattern,
    description,
    componentWrapper,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- supported until the next major
    messageRoles,

    schema: finalSchema,
    contextSchema,

    build(
      data: unknown = {},
      options?: BuildOptions,
    ): UniversalPromptInstance<AsStringArgs<TComponents>> {
      if (options) {
        assertKnownOptions(options, BUILD_OPTIONS, `build() of composition "${id}"`);
      }
      const { validatedData, groups, componentsMetadata } = renderGroups(data, options?.context);

      return {
        asString: (role?: MessageRole) => {
          if (role === undefined) {
            if (hasRoleGroups) {
              throw new Error(
                `[Promptype] Composition "${id}" has role groups, so asString() needs a role.\n` +
                  `> Use asString("system"), for example, or asMessages() for the whole prompt.`,
              );
            }
            return _joinTexts(groups.map((group) => group.text));
          }

          if (!roles.has(role)) {
            throw new Error(
              `[Promptype] Composition "${id}" has no "${role}" components.\n` +
                `> Roles: ${[...roles].filter((name) => name !== undefined).join(', ') || '(none)'}`,
            );
          }
          return _joinTexts(
            groups.filter((group) => group.role === role).map((group) => group.text),
          );
        },

        asMessages: () =>
          groups.flatMap(({ role, text }) =>
            role === undefined || text === '' ? [] : [{ role, content: text }],
          ),

        metadata: {
          id: id,
          inputData: validatedData,
          components: componentsMetadata,
        },
      };
    },
  };

  return composition;
}
