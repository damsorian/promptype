import { z, ZodObject, ZodRawShape, ZodType } from 'zod';
import {
  EmptyShape,
  PromptComponent,
  PromptComponentConfig,
  ComponentRenderResult,
} from './component.types.js';
import { assertKnownOptions, formatValidationError } from '../utils/errors/index.js';
import { serializeToJson } from './component.serializer.js';
import {
  optimizeInput,
  validateOptimizerConfig,
  type OptimizationResult,
} from './optimizer/index.js';

/**
 * Options accepted by {@link createPromptComponent}.
 * `satisfies` keeps this list in sync with {@link PromptComponentConfig}.
 * @internal
 */
const COMPONENT_OPTIONS = {
  key: true,
  schema: true,
  contextSchema: true,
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
function validateComponentKey(key: unknown): void {
  const validKeyPattern = /^[a-z][a-z0-9-_]*$/i;

  if (typeof key !== 'string' || !validKeyPattern.test(key)) {
    throw new Error(
      `[Promptype] Invalid component key "${String(key)}". ` +
        `Keys must start with a letter and contain only letters, numbers, hyphens, or underscores. ` +
        `Examples: "user", "user-profile", "user_settings", "UserInfo"`,
    );
  }
}

/**
 * Rejects a schema field named `__proto__`: JavaScript reads it as the prototype of the
 * object instead of a value, so it would never reach the template.
 * @internal
 */
function _validateFieldNames(componentKey: string, schema: ZodObject<ZodRawShape>): void {
  if (Object.hasOwn(schema.shape, '__proto__')) {
    throw new Error(
      `[Promptype] Component "${componentKey}" has a schema field named "__proto__", which JavaScript reserves.\n` +
        `> Rename the field.`,
    );
  }
}

/**
 * Matches `{{key}}`, `{{input.key}}` and `{{optimized.key}}` placeholders.
 * Group 1 is the optional prefix, group 2 the schema key.
 * @internal
 */
const PLACEHOLDER_PATTERN = /{{\s*(?:(input|optimized)\.)?([^\s{}]+)\s*}}/g;

/** Result of a probe that the schema rejects. */
const INVALID_PROBE = Symbol('invalid');

/**
 * Converts a validated input value to prompt text.
 * Dates use the ISO format and other objects JSON. `null`, `undefined` and functions have no
 * text form, and return `undefined`.
 * @internal
 */
function _formatValue(value: unknown): string | undefined {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'object' && value !== null) {
    return serializeToJson(value);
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
  return undefined;
}

/**
 * Parses a probe value. A transform or preprocessor of the user can throw with a value
 * it does not expect; that field never renders empty, so there is nothing to report.
 * @internal
 */
function _parseProbe(schema: ZodType, value: unknown): unknown {
  try {
    const result = schema.safeParse(value);
    return result.success ? result.data : INVALID_PROBE;
  } catch {
    return INVALID_PROBE;
  }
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
    const absentValue = _parseProbe(
      z.object({ [fieldKey]: field }).transform((data) => data[fieldKey]),
      {},
    );
    if (absentValue === undefined) {
      throw new Error(
        `[Promptype] Placeholder "${placeholder}" in component "${componentKey}" uses an optional field without a default.\n` +
          `> Add a default to the schema, for example: ${fieldKey}: z.string().optional().default('')\n` +
          `> Or use a function template to omit the text when the value is absent.`,
      );
    }

    if (_parseProbe(z.unknown().pipe(field), null) === null) {
      throw new Error(
        `[Promptype] Placeholder "${placeholder}" in component "${componentKey}" uses a field that accepts null, which would render empty.\n` +
          `> A default does not replace null: remove .nullable(), use a type more specific than z.any() or z.unknown(), or map null to text with .transform().\n` +
          `> Or use a function template to omit the text when the value is null.`,
      );
    }
  }
}

/**
 * Renders a string template in a single pass: each placeholder is replaced once,
 * and values are inserted literally (a value containing `{{key}}` or `$&` stays as is).
 * `{{optimized.key}}` falls back to the input value when the optimizer did not optimize `key`.
 *
 * @throws {Error} When a value has no text form, for example a transform that returns `null`
 * @internal
 */
function _renderSimpleTemplate(
  template: string,
  data: Record<string, unknown>,
  optimized: OptimizationResult['optimized'],
): string {
  return template.replace(
    PLACEHOLDER_PATTERN,
    (placeholder: string, prefix: string | undefined, fieldKey: string) => {
      const optimizedValue = prefix === 'optimized' ? optimized[fieldKey] : undefined;
      const text = optimizedValue ?? _formatValue(data[fieldKey]);
      if (text === undefined) {
        throw new Error(
          `The value of "${placeholder}" has no text form (null, undefined or a function, for example) and would render empty.`,
        );
      }
      return text;
    },
  );
}

/**
 * Runs a conversion of input values to text, naming the component if it fails
 * (a circular reference or a `bigint` inside an object, for example).
 * @internal
 */
function _convertToText<T>(componentKey: string, convert: () => T): T {
  try {
    return convert();
  } catch (error) {
    // The next lines of a circular reference error quote keys of the input
    const [reason = ''] = (error instanceof Error ? error.message : String(error)).split('\n');
    throw new Error(
      `[Promptype] Component "${componentKey}" cannot convert its input to text.\n` +
        `> ${reason}\n` +
        `> Use values that JSON supports, or convert them in the schema with .transform().`,
      { cause: error },
    );
  }
}

/**
 * Makes a template that reads `context` without a `contextSchema` throw. TypeScript already
 * rejects it; in JavaScript, the prompt would say `undefined`.
 * @internal
 */
function _withoutContext<T extends object>(
  componentKey: string,
  params: T,
): T & { context: never } {
  return Object.defineProperty(params, 'context', {
    get: () => {
      throw new Error(
        `[Promptype] The template of component "${componentKey}" reads the context without a contextSchema.\n` +
          `> Declare the fields that it uses, for example: contextSchema: z.object({ language: z.string() })`,
      );
    },
  }) as T & { context: never };
}

/**
 * Parses a value with a schema of the component.
 * @throws {Error} With every invalid field, and the Zod error as its cause
 * @internal
 */
function _parse<TShape extends ZodRawShape>(
  schema: ZodObject<TShape>,
  value: unknown,
  label: string,
): z.infer<ZodObject<TShape>> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new Error(formatValidationError(result.error, label), { cause: result.error });
  }
  return result.data;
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
 * @throws {Error} When the schema has a field named `__proto__`
 * @throws {Error} When the template is missing, or a placeholder of a string template is not valid
 * @throws {Error} When the optimizer options are not valid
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
 *   template: ({ input, optimized }) => `Users:\n${optimized.users ?? JSON.stringify(input.users)}`,
 *   optimizer: { toon: true }
 * });
 *
 * @example
 * // With a typed context
 * const languageComp = createPromptComponent({
 *   key: 'language',
 *   contextSchema: z.object({ language: z.enum(['English', 'Spanish']) }),
 *   template: ({ context }) => `Answer in ${context.language}.`
 * });
 */
export function createPromptComponent<
  TSchema extends ZodRawShape = EmptyShape,
  TContext extends ZodRawShape = EmptyShape,
>(config: PromptComponentConfig<TSchema, TContext>): PromptComponent<TSchema, TContext> {
  // Validate component key format
  validateComponentKey(config.key);
  assertKnownOptions(config, COMPONENT_OPTIONS, `component "${config.key}"`);

  // Destructure for easier access and to form the returned object.
  // If no schema provided, default to empty object schema
  const {
    key,
    schema = z.object({}) as ZodObject<TSchema>,
    contextSchema: declaredContextSchema,
    template,
    optimizer,
    description,
  } = config;

  const contextSchema = declaredContextSchema ?? (z.object({}) as ZodObject<TContext>);
  _validateFieldNames(key, schema);
  _validateFieldNames(key, contextSchema);

  if (typeof template === 'string') {
    _validatePlaceholders(key, template, schema);
  } else if (typeof template !== 'function') {
    throw new Error(
      `[Promptype] Component "${key}" needs a template.\n` + `> Use a string or a function.`,
    );
  }

  if (optimizer) {
    validateOptimizerConfig(optimizer, `component "${key}"`);
  }

  return {
    // --- Properties ---
    key,
    schema,
    contextSchema,
    template,
    optimizer,
    description,

    // --- Methods ---
    render(data: unknown = {}, context: unknown = {}): ComponentRenderResult {
      // First, ensure data is valid by parsing. This will throw on failure with enhanced error.
      const label = description ? `Component "${key}" (${description})` : `Component "${key}"`;
      const input = _parse(schema, data, label);
      const validContext = _parse(contextSchema, context, `Context of ${label}`);

      // Apply TOON optimization if configured and capture metadata
      const { optimized, metadata } = _convertToText(key, () =>
        optimizeInput(input, optimizer ?? {}),
      );

      const content =
        typeof template === 'function'
          ? template(
              declaredContextSchema
                ? { input, optimized, context: validContext }
                : _withoutContext(key, { input, optimized }),
            )
          : _convertToText(key, () => _renderSimpleTemplate(template, input, optimized));
      if (typeof (content as unknown) !== 'string') {
        throw new Error(
          `[Promptype] The template of component "${key}" must return a string.\n` +
            `> Async templates are not supported: load the data first and pass it as input or context.`,
        );
      }

      return {
        content,
        metadata: {
          optimization: optimizer ? metadata : undefined,
        },
      };
    },
  };
}
