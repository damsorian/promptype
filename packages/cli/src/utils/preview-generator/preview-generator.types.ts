/**
 * Preview generator type definitions.
 */

import type { analyzeFixtureStatus } from '../fixture-analyzer/index.js';

export interface ZodObjectLike {
  shape: Readonly<Record<string, unknown>>;
}

export interface BuildTarget {
  composition: {
    id: string;
    components: readonly object[];
    schema: Parameters<typeof analyzeFixtureStatus>[0];
    contextSchema: Parameters<typeof analyzeFixtureStatus>[0];
    build: (
      data: Record<string, unknown>,
      options?: { context?: Record<string, unknown> },
    ) => {
      asMessages: () => { role: string; content: string }[];
    };
  };
  name: string;
  data: Record<string, unknown>;
  context?: Record<string, unknown>;
}
