import { ZodError, ZodObject, ZodRawShape, ZodType, z } from 'zod';

type ZodIssue = ZodError['issues'][number];

/**
 * Limits for the error message. Input from end users can have any number of issues,
 * and the complete list is in the `ZodError`.
 */
const MAX_ISSUES = 20;
const MAX_UNION_OPTIONS = 10;
const MAX_ISSUES_PER_OPTION = 5;
const MAX_TEXT_LENGTH = 500;

/**
 * Makes control and invisible characters visible, and shortens long text. Paths and messages can quote keys of the input,
 * which could otherwise forge lines or send escape sequences to a terminal.
 * @internal
 */
function _toSafeText(text: string): string {
  // The cut can split a character in two (an emoji, for example): drop the first half
  const shortText =
    text.length > MAX_TEXT_LENGTH
      ? `${text.slice(0, MAX_TEXT_LENGTH).replace(/\p{Cs}$/u, '')}…`
      : text;
  return shortText.replace(
    /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/gu,
    (character) => `\\u{${Number(character.codePointAt(0)).toString(16)}}`,
  );
}

/** @internal */
function _formatPath(path: ZodIssue['path']): string {
  return path.length > 0 ? _toSafeText(path.map(String).join('.')) : '<root>';
}

/**
 * Formats a Zod validation error into a human-readable message with detailed information.
 *
 * Transforms Zod's technical error structure into user-friendly output with:
 * - Clear header indicating what failed
 * - Detailed breakdown of each validation issue
 * - Path to the problematic field
 * - Error code for programmatic handling
 *
 * @param error - The Zod error to format
 * @param contextLabel - Optional label to identify what was being validated (e.g., `Component "role"`)
 * @returns A formatted multi-line error message string
 *
 * @see {@link createPromptComponent} Uses this for component validation errors
 * @see {@link createPromptComposition} Uses this for composition validation errors
 *
 * @example
 * // Simple validation error
 * const schema = z.object({ name: z.string() });
 * const result = schema.safeParse({ name: 123 });
 * if (!result.success) {
 *   console.error(formatValidationError(result.error));
 * }
 * // Output:
 * // [Promptype] Validation failed
 * //   Issue 1:
 * //     Path: name
 * //     Problem: Invalid input: expected string, received number
 * //     Code: invalid_type
 *
 * @example
 * // With context label
 * const error = componentSchema.safeParse(invalid).error;
 * formatValidationError(error, 'Component "role"');
 * // First line: [Promptype] Validation failed for Component "role"
 *
 * @example
 * // Multiple nested errors
 * const schema = z.object({
 *   user: z.object({
 *     email: z.string().email(),
 *     age: z.number().min(18)
 *   })
 * });
 * const result = schema.safeParse({ user: { email: "bad", age: 10 } });
 * // Shows path as "user.email" and "user.age"
 */
export function formatValidationError(error: ZodError, contextLabel?: string): string {
  const header = contextLabel
    ? `[Promptype] Validation failed for ${contextLabel}`
    : '[Promptype] Validation failed';

  const issues = error.issues.slice(0, MAX_ISSUES).map((issue, index) => {
    let details = `\n  Issue ${String(index + 1)}:`;
    details += `\n    Path: ${_formatPath(issue.path)}`;
    details += `\n    Problem: ${_toSafeText(issue.message)}`;
    details += `\n    Code: ${issue.code}`;

    if (issue.code === 'invalid_union') {
      issue.errors.slice(0, MAX_UNION_OPTIONS).forEach((optionIssues, optionIndex) => {
        const problems = optionIssues
          .slice(0, MAX_ISSUES_PER_OPTION)
          .map(({ path, message }) => `${_formatPath(path)}: ${_toSafeText(message)}`);
        details += `\n    Option ${String(optionIndex + 1)}: ${problems.join('; ')}`;
      });
    }

    return details;
  });

  const hiddenIssues = error.issues.length - issues.length;
  if (hiddenIssues > 0) {
    issues.push(`\n  … and ${String(hiddenIssues)} more issues`);
  }

  return `${header}\n${issues.join('\n')}`;
}

/** @internal */
function _throwsWhenParsing(schema: ZodType, value: unknown): boolean {
  try {
    schema.safeParse(value);
    return false;
  } catch {
    return true;
  }
}

/**
 * Parses a value with an object schema, and names what was being validated in every error.
 *
 * `safeParse` still throws when a check or transform of the user throws or is async. Zod does not
 * say which field it was, and reports some async transforms as an unrelated `TypeError`.
 *
 * @param schema - The object schema
 * @param value - The value to parse
 * @param contextLabel - What is being validated, e.g. `Component "role"`
 * @returns The parsed data
 * @throws {Error} With every invalid field, or the field whose schema threw. The original error is its cause
 *
 * @internal
 */
export function parseWithSchema<TShape extends ZodRawShape>(
  schema: ZodObject<TShape>,
  value: unknown,
  contextLabel: string,
): z.infer<ZodObject<TShape>> {
  let result;
  try {
    result = schema.safeParse(value);
  } catch (error) {
    const data = Object(value) as Readonly<Record<string, unknown>>;
    const field = Object.entries<unknown>(schema.shape).find(([name, fieldSchema]) =>
      _throwsWhenParsing(fieldSchema as ZodType, data[name]),
    );
    const location = field ? `, in the field "${_toSafeText(field[0])}"` : '';
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(
      `[Promptype] Validation could not run for ${contextLabel}${location}.\n` +
        `> ${_toSafeText(reason)}\n` +
        `> Async checks and transforms are not supported: run them first and pass the result.`,
      { cause: error },
    );
  }

  if (!result.success) {
    throw new Error(formatValidationError(result.error, contextLabel), { cause: result.error });
  }
  return result.data;
}

/**
 * Throws when a configuration object has options the factory does not support.
 *
 * Guards JavaScript callers and TypeScript callers whose config skips
 * excess-property checks (variables, spreads, `as` casts, loaded JSON),
 * so removed or misspelled options fail loudly instead of being ignored.
 *
 * @param config - The configuration object received by the factory
 * @param knownOptions - The supported option names, kept in sync with the config type
 * @param contextLabel - What is being configured, e.g. `component "rules"`
 * @throws {Error} When `config` has an option not listed in `knownOptions`
 *
 * @example
 * assertKnownOptions({ key: 'rules', validation: {} }, { key: true }, 'component "rules"');
 * // Error: [Promptype] Unknown option "validation" in component "rules".
 * //        > Valid options: key.
 *
 * @internal
 */
export function assertKnownOptions(
  config: object,
  knownOptions: Readonly<Record<string, true>>,
  contextLabel: string,
): void {
  const unknownOption = Object.keys(config).find((option) => !Object.hasOwn(knownOptions, option));

  if (unknownOption === undefined) {
    return;
  }

  throw new Error(
    `[Promptype] Unknown option "${_toSafeText(unknownOption)}" in ${contextLabel}.\n` +
      `> Valid options: ${Object.keys(knownOptions).join(', ')}.`,
  );
}
