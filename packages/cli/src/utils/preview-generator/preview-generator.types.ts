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
    schema: Parameters<typeof analyzeFixtureStatus>[0];
    contextSchema?: Parameters<typeof analyzeFixtureStatus>[0];
    build: (
      data: Record<string, unknown>,
      options?: { context?: Record<string, unknown> },
    ) => {
      asString: () => string;
      asMessages: () => { role: string; content: string }[];
    };
    messageRoles?: Readonly<Record<string, string>>;
  };
  name: string;
  data: Record<string, unknown>;
  context?: Record<string, unknown>;
}
