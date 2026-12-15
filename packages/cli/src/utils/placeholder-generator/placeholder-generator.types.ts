/**
 * Placeholder generator type definitions.
 */

/**
 * The members of a Zod schema that placeholder generation reads.
 * All are optional: each schema type has only some of them.
 */
export interface ZodFieldLike {
  safeParse?: (value: unknown) => { success: boolean };
  shape?: Readonly<Record<string, unknown>>;
  options?: readonly unknown[];
  values?: unknown;
  element?: unknown;
  minLength?: number | null;
  maxLength?: number | null;
  minValue?: number | bigint | null;
  maxValue?: number | bigint | null;
  def?: {
    items?: readonly unknown[];
    getter?: () => unknown;
    in?: unknown;
    innerType?: unknown;
  };
}

/**
 * A value that stands for a missing fixture field.
 */
export interface Placeholder {
  value: unknown;
  /** Whether the field schema accepts the value. */
  isValid: boolean;
}

/**
 * Schema checks left for a field, shared by its nested fields.
 */
export interface Budget {
  checks: number;
}
