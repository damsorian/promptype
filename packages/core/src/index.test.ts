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
  });

  it('should export exactly the public API', () => {
    expect(Object.keys(Promptype).sort()).toEqual([
      'ANALYSIS_HYPOTHESIS_TEST_PATTERN',
      'CHAIN_OF_DENSITY_PATTERN',
      'CHAIN_OF_THOUGHT_PATTERN',
      'CHAIN_REACT_PATTERN',
      'COMPOSITION_REACT_PATTERN',
      'COSTAR_PATTERN',
      'DRAFT_CRITIQUE_REFINE_PATTERN',
      'FEW_SHOT_PATTERN',
      'PREBUILT_CHAIN_PATTERNS',
      'PREBUILT_PATTERNS',
      'Promptype',
      'RACE_PATTERN',
      'RESEARCH_OUTLINE_WRITE_EDIT_PATTERN',
      'createChainPattern',
      'createCompositionPattern',
      'createPromptChain',
      'createPromptComponent',
      'createPromptComposition',
      'formatValidationError',
    ]);
  });
});
