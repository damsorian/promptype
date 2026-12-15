/**
 * Fixture analysis utility.
 */

import type { PromptComposition } from 'promptype';
import type { FixtureAnalysis } from '../../types.js';
import type { ZodField } from './fixture-analyzer.types.js';

/**
 * Whether a schema shape entry is optional. Zod schemas expose `isOptional()`.
 */
function isOptionalField(field: unknown): boolean {
  if (typeof field !== 'object' || field === null) {
    return false;
  }

  const schemaField: ZodField = field;
  return schemaField.isOptional?.() === true;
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

  let status: 'complete' | 'partial' | 'placeholder';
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
    requiredFields,
    optionalFields,
  };
}
