/**
 * Preview generator type definitions.
 */

import type { CostConfig } from 'promptype';
import type { analyzeFixtureStatus } from '../fixture-analyzer/index.js';

export interface ZodFieldLike {
  safeParse?: (value: unknown) => { success: boolean };
  isOptional?: () => boolean;
  shape?: Record<string, ZodFieldLike>;
  options?: unknown[];
  value?: unknown;
}

export interface ZodObjectLike {
  shape: Record<string, ZodFieldLike>;
}

export interface BuildTarget {
  composition: {
    id: string;
    schema: Parameters<typeof analyzeFixtureStatus>[0];
    build: (data: Record<string, unknown>) => {
      asString: () => string;
      metadata: { estimatedTokens: number };
    };
  };
  name: string;
  data: Record<string, unknown>;
  cost?: CostConfig;
}
