/**
 * Preview generator type definitions.
 */

import type { analyzeFixtureStatus } from '../fixture-analyzer/index.js';

/**
 * The members of a Zod schema that placeholder generation reads.
 * All are optional: each schema type has only some of them.
 */
export interface ZodFieldLike {
  safeParse?: (value: unknown) => { success: boolean };
  isOptional?: () => boolean;
  shape?: Readonly<Record<string, unknown>>;
  options?: unknown[];
  value?: unknown;
}

export interface ZodObjectLike {
  shape: Readonly<Record<string, unknown>>;
}

export interface BuildTarget {
  composition: {
    id: string;
    schema: Parameters<typeof analyzeFixtureStatus>[0];
    build: (data: Record<string, unknown>) => {
      asString: () => string;
    };
  };
  name: string;
  data: Record<string, unknown>;
}
