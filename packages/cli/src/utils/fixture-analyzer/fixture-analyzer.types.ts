/**
 * Fixture analyzer type definitions.
 */

/**
 * The member of a Zod schema that fixture analysis reads.
 * Optional, because a shape entry is only known to be an object.
 */
export interface ZodField {
  isOptional?: () => boolean;
}
