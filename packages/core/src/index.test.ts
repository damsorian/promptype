/**
 * Tests for index.ts exports
 * Ensures all public APIs are properly exported
 */

import * as Promptype from './index';

describe('Promptype Index Exports', () => {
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
      expect(Promptype.RTF_PATTERN).toBeDefined();
      expect(Promptype.RISEN_PATTERN).toBeDefined();
      expect(Promptype.CRISPE_PATTERN).toBeDefined();
    });
  });

  describe('Utilities', () => {
    it('should export formatValidationError', () => {
      expect(typeof Promptype.formatValidationError).toBe('function');
    });
  });

  it('should export exactly the public API', () => {
    expect(Object.keys(Promptype).sort()).toEqual([
      'CHAIN_OF_THOUGHT_PATTERN',
      'COSTAR_PATTERN',
      'CRISPE_PATTERN',
      'FEW_SHOT_PATTERN',
      'PREBUILT_PATTERNS',
      'Promptype',
      'RACE_PATTERN',
      'RISEN_PATTERN',
      'RTF_PATTERN',
      'createCompositionPattern',
      'createPromptComponent',
      'createPromptComposition',
      'formatValidationError',
    ]);
  });
});
