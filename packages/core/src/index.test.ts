/**
 * Tests for index.ts exports
 * Ensures all public APIs are properly exported
 */

import * as Promptype from './index';

// Mock TOON library
vi.mock('@toon-format/toon', () => ({
  encode: (value: unknown) => {
    if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'object') {
      const keys = Object.keys(value[0] as Record<string, unknown>);
      const rows = value
        .map((item) => keys.map((k) => String((item as Record<string, unknown>)[k])).join(','))
        .join('\n  ');
      return `[${String(value.length)}]{${keys.join(',')}}:\n  ${rows}`;
    }
    return JSON.stringify(value);
  },
}));

describe('Promptype Index Exports', () => {
  describe('Core Types', () => {
    it('should export CostConfig type', () => {
      // Type-only test, will be checked at compile time
      const config: Promptype.CostConfig = {
        inputTokenPrice: 0.00001,
        outputTokenPrice: 0.00003,
        currency: 'USD',
      };
      expect(config).toBeDefined();
    });
  });

  describe('Component Feature', () => {
    it('should export createPromptComponent', () => {
      expect(typeof Promptype.createPromptComponent).toBe('function');
    });
  });

  describe('Composition Feature', () => {
    it('should export createPromptComposition', () => {
      expect(typeof Promptype.createPromptComposition).toBe('function');
    });
  });

  describe('Pattern Feature', () => {
    it('should export createCompositionPattern', () => {
      expect(typeof Promptype.createCompositionPattern).toBe('function');
    });

    it('should export prebuilt patterns', () => {
      expect(Promptype.PREBUILT_PATTERNS).toBeDefined();
      expect(Promptype.RACE_PATTERN).toBeDefined();
      expect(Promptype.COSTAR_PATTERN).toBeDefined();
      expect(Promptype.CHAIN_OF_THOUGHT_PATTERN).toBeDefined();
      expect(Promptype.FEW_SHOT_PATTERN).toBeDefined();
      expect(Promptype.COMPOSITION_REACT_PATTERN).toBeDefined();
    });
  });

  describe('Chain Pattern Feature', () => {
    it('should export createChainPattern', () => {
      expect(typeof Promptype.createChainPattern).toBe('function');
    });

    it('should export prebuilt chain patterns', () => {
      expect(Promptype.PREBUILT_CHAIN_PATTERNS).toBeDefined();
      expect(Promptype.DRAFT_CRITIQUE_REFINE_PATTERN).toBeDefined();
      expect(Promptype.CHAIN_REACT_PATTERN).toBeDefined();
      expect(Promptype.CHAIN_OF_DENSITY_PATTERN).toBeDefined();
      expect(Promptype.RESEARCH_OUTLINE_WRITE_EDIT_PATTERN).toBeDefined();
      expect(Promptype.ANALYSIS_HYPOTHESIS_TEST_PATTERN).toBeDefined();
    });
  });

  describe('Chain Feature', () => {
    it('should export createPromptChain', () => {
      expect(typeof Promptype.createPromptChain).toBe('function');
    });
  });

  describe('Utilities', () => {
    it('should export formatValidationError', () => {
      expect(typeof Promptype.formatValidationError).toBe('function');
    });

    it('should export countTokens', () => {
      expect(typeof Promptype.countTokens).toBe('function');
    });
  });
});
