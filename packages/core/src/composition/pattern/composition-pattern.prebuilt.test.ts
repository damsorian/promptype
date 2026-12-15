import {
  CHAIN_OF_THOUGHT_PATTERN,
  COSTAR_PATTERN,
  CRISPE_PATTERN,
  FEW_SHOT_PATTERN,
  PREBUILT_PATTERNS,
  RACE_PATTERN,
  RISEN_PATTERN,
  RTF_PATTERN,
} from './composition-pattern.prebuilt';

describe('Prebuilt patterns', () => {
  it.each([
    ['race', RACE_PATTERN, ['role', 'action', 'context', 'expectation']],
    ['costar', COSTAR_PATTERN, ['context', 'objective', 'style', 'tone', 'audience', 'response']],
    ['chain-of-thought', CHAIN_OF_THOUGHT_PATTERN, ['task', 'reasoning', 'constraints']],
    ['few-shot', FEW_SHOT_PATTERN, ['instruction', 'examples', 'task']],
    ['rtf', RTF_PATTERN, ['role', 'task', 'format']],
    ['risen', RISEN_PATTERN, ['role', 'instructions', 'steps', 'endGoal', 'narrowing']],
    ['crispe', CRISPE_PATTERN, ['capacity', 'insight', 'statement', 'personality', 'experiment']],
  ])('should require the documented components of %s, in order', (id, pattern, keys) => {
    expect(pattern.id).toBe(id);
    expect(pattern.components.map((component) => component.key)).toEqual(keys);
  });

  it('should group the same pattern objects by name', () => {
    const { RACE, COSTAR, CHAIN_OF_THOUGHT, FEW_SHOT, RTF, RISEN, CRISPE, ...others } =
      PREBUILT_PATTERNS;

    expect(RACE).toBe(RACE_PATTERN);
    expect(COSTAR).toBe(COSTAR_PATTERN);
    expect(CHAIN_OF_THOUGHT).toBe(CHAIN_OF_THOUGHT_PATTERN);
    expect(FEW_SHOT).toBe(FEW_SHOT_PATTERN);
    expect(RTF).toBe(RTF_PATTERN);
    expect(RISEN).toBe(RISEN_PATTERN);
    expect(CRISPE).toBe(CRISPE_PATTERN);
    expect(others).toEqual({});
  });

  it('should describe every pattern and component', () => {
    for (const pattern of Object.values(PREBUILT_PATTERNS)) {
      expect(pattern.description).toMatch(/\S/);
      for (const component of pattern.components) {
        expect(component.description).toMatch(/\S/);
      }
    }
  });

  it('should be frozen, because every composition shares them', () => {
    expect(Object.isFrozen(PREBUILT_PATTERNS)).toBe(true);

    for (const pattern of Object.values(PREBUILT_PATTERNS)) {
      expect(Object.isFrozen(pattern)).toBe(true);
      expect(Object.isFrozen(pattern.components)).toBe(true);
      expect(pattern.components.every((component) => Object.isFrozen(component))).toBe(true);
    }
  });
});
