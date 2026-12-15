/**
 * Placeholder generation for missing fixture fields.
 */

import { isOptionalField } from '../fixture-analyzer/index.js';
import type { Budget, Placeholder, ZodFieldLike } from './placeholder-generator.types.js';

/**
 * Bounds recursive schemas (`z.lazy()`).
 */
const MAX_DEPTH = 5;
const MAX_ARRAY_LENGTH = 10;

/**
 * Bounds recursive unions, where the number of combinations grows with every level.
 */
const MAX_CHECKS = 5000;

/**
 * Samples for schemas that accept neither `{{field}}` nor a value built from their definition.
 */
const SAMPLES: readonly unknown[] = [
  'user@example.com',
  'https://example.com',
  '00000000-0000-4000-8000-000000000000',
  '2000-01-01T00:00:00Z',
  '2000-01-01',
  '00:00:00',
  '127.0.0.1',
  0,
  1,
  false,
  null,
  [],
  {},
  0n,
  1n,
  new Date(0),
  new Map(),
  new Set(),
];

/**
 * Narrows a schema to the members placeholder generation reads.
 * Zod schemas are objects; each member is optional and checked where it is used.
 */
function isFieldLike(value: unknown): value is ZodFieldLike {
  return typeof value === 'object' && value !== null;
}

function accepts(schema: ZodFieldLike, value: unknown): boolean {
  try {
    return schema.safeParse?.(value).success === true;
  } catch {
    // A transform or refinement of the user can throw with a value it does not expect
    return false;
  }
}

function buildObject(
  fieldName: string,
  shape: Readonly<Record<string, unknown>>,
  depth: number,
  budget: Budget,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(shape)
      .filter(([, child]) => !isOptionalField(child))
      .map(([key, child]) => [
        key,
        findPlaceholder(`${fieldName}.${key}`, child, depth + 1, budget).value,
      ]),
  );
}

/**
 * Yields candidate values, the most descriptive first.
 */
function* generateCandidates(
  fieldName: string,
  schema: ZodFieldLike,
  depth: number,
  budget: Budget,
): Generator {
  const { shape, options, values, element, minLength, maxLength, def } = schema;
  const text = `{{${fieldName}}}`;
  const nested = (child: unknown): unknown =>
    findPlaceholder(fieldName, child, depth + 1, budget).value;

  // Enums list values; unions list schemas
  for (const option of options ?? []) {
    yield isFieldLike(option) ? nested(option) : option;
  }

  if (values instanceof Set) {
    yield* values;
  }

  yield text;

  if (typeof minLength === 'number') {
    yield text.padEnd(minLength, '.');
  }
  if (typeof maxLength === 'number') {
    yield text.slice(0, maxLength);
  }

  if (element) {
    const item = nested(element);
    for (let length = 1; length <= MAX_ARRAY_LENGTH; length++) {
      yield Array.from({ length }, () => item);
    }
  }

  if (shape) {
    yield buildObject(fieldName, shape, depth, budget);
  }

  if (def?.items) {
    yield def.items.map(nested);
  }

  // Wrappers: lazy, pipe and transform, readonly and nullable
  for (const inner of [def?.getter?.(), def?.in, def?.innerType]) {
    if (inner) {
      yield nested(inner);
    }
  }

  yield* SAMPLES;

  // Limits such as .min(5) or .gt(5n)
  for (const check of def?.checks ?? []) {
    const limit = check._zod?.def?.value;
    if (typeof limit === 'number') {
      yield limit;
      yield limit + 1;
      yield limit - 1;
    } else if (typeof limit === 'bigint') {
      yield limit;
      yield limit + 1n;
      yield limit - 1n;
    }
  }
}

function findPlaceholder(
  fieldName: string,
  schema: unknown,
  depth: number,
  budget: Budget,
): Placeholder {
  if (isFieldLike(schema) && depth <= MAX_DEPTH && budget.checks > 0) {
    for (const value of generateCandidates(fieldName, schema, depth, budget)) {
      if (budget.checks <= 0) {
        break;
      }
      budget.checks--;
      if (accepts(schema, value)) {
        return { value, isValid: true };
      }
    }
  }

  return { value: `{{${fieldName}}}`, isValid: false };
}

/**
 * Finds a value that a schema accepts, to render a field the fixture does not provide.
 *
 * Text fields show `{{field}}`. Other types, and text with a format or a short maximum
 * length, show a sample value.
 *
 * @param fieldName - The path of the field, shown in the placeholder
 * @param schema - The Zod schema of the field
 * @returns The placeholder, with `isValid: false` when no candidate fits the schema
 *
 * @example
 * generatePlaceholder('task', z.string()); // { value: '{{task}}', isValid: true }
 * generatePlaceholder('mode', z.enum(['safe', 'fast'])); // { value: 'safe', isValid: true }
 */
export function generatePlaceholder(fieldName: string, schema: unknown): Placeholder {
  return findPlaceholder(fieldName, schema, 0, { checks: MAX_CHECKS });
}
