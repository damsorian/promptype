import { z, ZodObject, ZodRawShape } from 'zod';
import {
  EmptyShape,
  PromptComponent,
  PromptComponentConfig,
  ComponentRenderResult,
} from './component.types.js';
import { assertKnownOptions, formatValidationError } from '../utils/errors/index.js';
import { optimizeInput, type OptimizationMetadata } from './optimizer/index.js';

/**
 * Options accepted by {@link createPromptComponent}.
 * `satisfies` keeps this list in sync with {@link PromptComponentConfig}.
 * @internal
 */
const COMPONENT_OPTIONS = {
  key: true,
  schema: true,
  template: true,
  optimizer: true,
  description: true,
} as const satisfies Record<keyof PromptComponentConfig, true>;

/**
 * Validates that a component key follows the required format.
 * Keys must start with a letter and contain only alphanumeric characters, hyphens, or underscores.
 *
 * @param key - The component key to validate
 * @throws {Error} When key format is invalid (doesn't match /^[a-z][a-z0-9-_]*$/i)
 *
 * @example
 * validateComponentKey('user'); // ✓ Valid
 * validateComponentKey('user-profile'); // ✓ Valid
 * validateComponentKey('123-invalid'); // ✗ Throws - starts with number
 * validateComponentKey('user@name'); // ✗ Throws - contains @
 *
 * @internal
 */
function validateComponentKey(key: string): void {
  const validKeyPattern = /^[a-z][a-z0-9-_]*$/i;

  if (!validKeyPattern.test(key)) {
    throw new Error(
      `Invalid component key "${key}". ` +
        `Keys must start with a letter and contain only letters, numbers, hyphens, or underscores. ` +
        `Examples: "user", "user-profile", "user_settings", "UserInfo"`,
    );
  }
}

/**
 * Matches `{{key}}`, `{{input.key}}` and `{{optimized.key}}` placeholders.
 * Group 1 is the optional prefix, group 2 the schema key.
 * @internal
 */
const PLACEHOLDER_PATTERN = /{{\s*(?:(input|optimized)\.)?([^\s{}]+)\s*}}/g;

/**
 * Converts a validated input value to prompt text.
 * Objects are serialized as JSON; functions have no meaningful text form.
 * @internal
 */
function _formatValue(value: unknown): string {
  if (value == null) {
    return '';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    typeof value === 'bigint'
  ) {
    return String(value);
  }
  if (typeof value === 'symbol') {
    return value.toString();
  }
  return '';
}

/**
 * Checks every placeholder of a string template against the component schema,
 * so no `{{placeholder}}` and no unintended blank can reach the model:
 * - the key must be a field of the schema;
 * - the field must always have a value after parsing: an optional or nullable
 *   field needs a default (`.default()`), or a function template.
 *
 * @throws {Error} When a placeholder names an unknown field, or an optional or nullable field without a default
 * @internal
 */
function _validatePlaceholders(
  componentKey: string,
  template: string,
  schema: ZodObject<ZodRawShape>,
): void {
  const leftover = /{{[^]*?}}|{{|}}/.exec(template.replace(PLACEHOLDER_PATTERN, ''));
  if (leftover) {
    throw new Error(
      `[Promptype] Template of component "${componentKey}" has "${leftover[0]}", which is not a valid placeholder.\n` +
        `> Placeholders look like {{key}}, {{input.key}} or {{optimized.key}}, with a schema field as key.\n` +
        `> To show literal braces or conditional text, use a function template.`,
    );
  }

  for (const match of template.matchAll(PLACEHOLDER_PATTERN)) {
    const [placeholder, , fieldKey = ''] = match;
    const field = Object.hasOwn(schema.shape, fieldKey) ? schema.shape[fieldKey] : undefined;

    if (!field) {
      const fields = Object.keys(schema.shape);
      throw new Error(
        `[Promptype] Placeholder "${placeholder}" in component "${componentKey}" does not match any schema field.\n` +
          `> Schema fields: ${fields.length > 0 ? fields.join(', ') : '(none)'}.\n` +
          `> Fix the placeholder name or add the field to the schema.`,
      );
    }

    // Parse an object without the key, as the component does when the field is absent
    const absent = z.object({ [fieldKey]: field }).safeParse({});
    if (absent.success && absent.data[fieldKey] === undefined) {
      throw new Error(
        `[Promptype] Placeholder "${placeholder}" in component "${componentKey}" uses an optional field without a default.\n` +
          `> Add a default to the schema, for example: ${fieldKey}: z.string().optional().default('')\n` +
          `> Or use a function template to omit the text when the value is absent.`,
      );
    }

    const nullResult = z.safeParse(field, null);
    if (nullResult.success && nullResult.data === null) {
      throw new Error(
        `[Promptype] Placeholder "${placeholder}" in component "${componentKey}" uses a field that accepts null, which would render empty.\n` +
          `> A default does not replace null: remove .nullable(), or map null to text with .transform().\n` +
          `> Or use a function template to omit the text when the value is null.`,
      );
    }
  }
}

/**
 * Renders a string template in a single pass: each placeholder is replaced once,
 * and values are inserted literally (a value containing `{{key}}` or `$&` stays as is).
 * `{{optimized.key}}` falls back to the input value when the optimizer did not optimize `key`.
 * @internal
 */
function _renderSimpleTemplate(
  template: string,
  data: Record<string, unknown>,
  optimized: Record<string, string>,
): string {
  return template.replace(
    PLACEHOLDER_PATTERN,
    (_placeholder: string, prefix: string | undefined, fieldKey: string) => {
      const optimizedValue =
        prefix === 'optimized' && Object.hasOwn(optimized, fieldKey)
          ? optimized[fieldKey]
          : undefined;
      return optimizedValue ?? _formatValue(data[fieldKey]);
    },
  );
}

/**
 * Factory function to create a type-safe, reusable prompt component.
 *
 * Components are the atomic building blocks of Promptype. They encapsulate:
 * - Input validation via Zod schemas
 * - Template rendering (string or function-based)
 * - Optional TOON optimization for compact serialization
 * - Metadata tracking for optimization stats
 *
 * @template TSchema - Zod shape defining the component's input structure
 *
 * @param config - Component configuration object
 * @returns A PromptComponent instance with render() method and readonly properties
 *
 * @throws {Error} When component key format is invalid (must match /^[a-z][a-z0-9-_]*$/i)
 * @throws {Error} When the config has an unknown option (e.g. a removed or misspelled one)
 *
 * @example
 * // String template with validation
 * const roleComp = createPromptComponent({
 *   key: 'role',
 *   schema: z.object({ role: z.string() }),
 *   template: 'You are a {{role}}.'
 * });
 *
 * @example
 * // Function template with optimization
 * const usersComp = createPromptComponent({
 *   key: 'users',
 *   schema: z.object({ users: z.array(z.object({ id: z.number(), name: z.string() })) }),
 *   template: ({ input, optimized }) => `Users:\n${optimized.users || JSON.stringify(input.users)}`,
 *   optimizer: { toon: true }
 * });
 *
 * @example
 * // With context propagation
 * const greetComp = createPromptComponent({
 *   key: 'greeting',
 *   schema: z.object({ name: z.string() }),
 *   template: ({ input, context }) => {
 *     const locale = context?.locale ?? 'en';
 *     return locale === 'es' ? `Hola ${input.name}` : `Hello ${input.name}`;
 *   }
 * });
 */
export function createPromptComponent<TSchema extends ZodRawShape = EmptyShape>(
  config: PromptComponentConfig<TSchema>,
): PromptComponent<TSchema> {
  // Validate component key format
  validateComponentKey(config.key);
  assertKnownOptions(config, COMPONENT_OPTIONS, `component "${config.key}"`);

  // Destructure for easier access and to form the returned object.
  // If no schema provided, default to empty object schema
  const {
    key,
    schema = z.object({}) as ZodObject<TSchema>,
    template,
    optimizer,
    description,
  } = config;

  if (typeof template === 'string') {
    _validatePlaceholders(key, template, schema);
  }

  // Renders data already parsed with the component schema
  const renderValidated = (
    validatedData: z.infer<ZodObject<TSchema>>,
    context?: Record<string, unknown>,
  ): ComponentRenderResult => {
    // Apply TOON optimization if configured and capture metadata
    let optimized: Record<string, string> = {};
    let optimizationMetadata: OptimizationMetadata | undefined;
    if (optimizer) {
      const optimizationResult = optimizeInput(validatedData, optimizer);
      optimized = optimizationResult.optimized as Record<string, string>;
      optimizationMetadata = optimizationResult.metadata;
    }

    const content =
      typeof template === 'function'
        ? template({ input: validatedData, optimized, context })
        : _renderSimpleTemplate(template, validatedData, optimized);

    return {
      content,
      metadata: {
        optimization: optimizationMetadata,
      },
    };
  };

  return {
    // --- Properties ---
    key,
    schema,
    template,
    optimizer,
    description,

    // --- Methods ---
    render(
      data: z.infer<ZodObject<TSchema>>,
      context?: Record<string, unknown>,
    ): ComponentRenderResult {
      // First, ensure data is valid by parsing. This will throw on failure with enhanced error.
      const parseResult = schema.safeParse(data);
      if (!parseResult.success) {
        const componentInfo = description
          ? `Component "${key}" (${description})`
          : `Component "${key}"`;
        const errorMessage = formatValidationError(parseResult.error, componentInfo);
        throw new Error(errorMessage);
      }

      return renderValidated(parseResult.data, context);
    },
  };
}
