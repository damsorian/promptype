import * as Promptype from './index';

describe('public API', () => {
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
