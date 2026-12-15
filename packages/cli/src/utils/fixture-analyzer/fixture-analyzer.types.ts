/**
 * Fixture analyzer type definitions.
 */

/**
 * The members of a Zod schema that fixture analysis reads.
 * All are optional, because a shape entry is only known to be an object.
 */
export interface ZodField {
  safeParse?: (value: unknown) => { success: boolean };
  _zod?: {
    /** Set when an object accepts input without the key. */
    optin?: string | undefined;
  };
}
