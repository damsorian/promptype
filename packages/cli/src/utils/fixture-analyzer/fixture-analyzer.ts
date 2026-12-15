/**
 * Fixture analysis utility.
 */

import type { PromptComposition } from 'promptype';
import type { FixtureAnalysis, FixtureStatus } from '../../types.js';
import type { ZodField } from './fixture-analyzer.types.js';

function isZodField(field: unknown): field is ZodField {
  return typeof field === 'object' && field !== null;
}

/**
 * Whether an object schema accepts input without this field.
 * `isOptional()` is not enough: it is true for `z.any()` and `z.unknown()`, whose key is required.
 */
export function isOptionalField(field: unknown): boolean {
  return isZodField(field) && field._zod?.optin !== undefined;
}

function isInvalidValue(field: unknown, value: unknown): boolean {
  try {
    return isZodField(field) && field.safeParse?.(value).success === false;
  } catch {
    // A refinement or transform of the user can throw with a value it does not expect
    return true;
  }
}

/**
 * Analyze fixture data against a schema to determine completeness.
 *
 * @param schema - Zod schema to validate against
 * @param fixtureData - Fixture data to analyze
 * @returns Analysis result with status and field information
 *
 * @example
 * const schema = z.object({ role: z.string(), task: z.string() });
 * analyzeFixtureStatus(schema, { role: 'doctor' });
 * // → { status: 'partial', statusLabel: 'partial - 1/2 required', ... }
 */
export function analyzeFixtureStatus(
  schema: PromptComposition['schema'],
  fixtureData: Record<string, unknown>,
): FixtureAnalysis {
  const shape = schema.shape;
  const allFields = Object.keys(shape);

  const requiredFields = allFields.filter((key) => !isOptionalField(shape[key]));
  const optionalFields = allFields.filter((key) => isOptionalField(shape[key]));

  // A field set to `undefined` is missing, as it is for the schema
  const fixtureKeys = Object.keys(fixtureData).filter((key) => fixtureData[key] !== undefined);

  const providedRequired = requiredFields.filter((key) => fixtureKeys.includes(key));
  const missingRequired = requiredFields.filter((key) => !fixtureKeys.includes(key));

  let status: FixtureStatus;
  let statusLabel: string;

  if (missingRequired.length === 0) {
    status = 'complete';
    statusLabel =
      requiredFields.length > 0
        ? `complete - ${requiredFields.length}/${requiredFields.length}`
        : 'complete - no required fields';
  } else if (providedRequired.length > 0) {
    status = 'partial';
    statusLabel = `partial - ${providedRequired.length}/${requiredFields.length}`;
  } else {
    status = 'placeholder';
    statusLabel = `empty - 0/${requiredFields.length}`;
  }

  return {
    status,
    statusLabel,
    provided: providedRequired,
    missing: missingRequired,
    invalid: allFields.filter(
      (key) => fixtureKeys.includes(key) && isInvalidValue(shape[key], fixtureData[key]),
    ),
    unknown: fixtureKeys.filter((key) => !Object.hasOwn(shape, key)),
    requiredFields,
    optionalFields,
  };
}
