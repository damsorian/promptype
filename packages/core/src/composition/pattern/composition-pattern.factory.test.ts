import { createCompositionPattern } from './composition-pattern.factory';

describe('createCompositionPattern', () => {
  it('should create a pattern with the given id, description and components', () => {
    const pattern = createCompositionPattern({
      id: 'TestPattern',
      description: 'A test pattern',
      components: [
        { key: 'role', description: 'Role component' },
        { key: 'task', description: 'Task component' },
      ],
    });

    expect(pattern).toEqual({
      id: 'TestPattern',
      description: 'A test pattern',
      components: [
        { key: 'role', description: 'Role component' },
        { key: 'task', description: 'Task component' },
      ],
    });
  });

  it('should reject duplicate component keys', () => {
    expect(() =>
      createCompositionPattern({
        id: 'DuplicatePattern',
        components: [
          { key: 'duplicate', description: 'First' },
          { key: 'duplicate', description: 'Second' },
        ],
      }),
    ).toThrow(
      'Duplicate component key "duplicate" in pattern "DuplicatePattern".\n' +
        '> Each component in the pattern must have a unique key.\n' +
        '> Consider using descriptive, semantic keys like "context", "instructions", "examples".',
    );
  });

  it('should reject an empty components array', () => {
    expect(() => createCompositionPattern({ id: 'EmptyPattern', components: [] })).toThrow(
      'Pattern "EmptyPattern" must have at least one component.\n' +
        '> Patterns define expected component structure and cannot be empty.\n' +
        '> Add at least one component with a key.',
    );
  });

  describe('unknown options', () => {
    it('should reject a removed pattern-level option', () => {
      const legacyPattern = { id: 'legacy', maxTokens: 500, components: [{ key: 'task' }] };

      expect(() => createCompositionPattern(legacyPattern)).toThrow(
        '[Promptype] Unknown option "maxTokens" in pattern "legacy".\n' +
          '> Valid options: id, description, components.',
      );
    });

    it('should reject a removed option on a pattern component', () => {
      const legacyPattern = {
        id: 'legacy',
        components: [{ key: 'task', validation: { required: ['analyze'] } }],
      };

      expect(() => createCompositionPattern(legacyPattern)).toThrow(
        '[Promptype] Unknown option "validation" in component "task" of pattern "legacy".\n' +
          '> Valid options: key, description.',
      );
    });
  });

  describe('pattern id', () => {
    it.each([
      'valid-pattern_123',
      'valid-pattern-name',
      'valid_pattern_name',
      'a',
      'a'.repeat(255),
    ])('should accept the id %j', (id) => {
      expect(createCompositionPattern({ id, components: [{ key: 'test' }] }).id).toBe(id);
    });

    it('should trim the id', () => {
      expect(createCompositionPattern({ id: ' pp ', components: [{ key: 'a' }] }).id).toBe('pp');
    });

    it.each(['123invalid', 'invalid@pattern', 'invalid pattern', '-a', 'a.b', 'a\nb'])(
      'should reject the id %j',
      (id) => {
        expect(() => createCompositionPattern({ id, components: [{ key: 'test' }] })).toThrow(
          `Invalid pattern ID: "${id.trim()}".\n` +
            '> IDs must start with a letter and contain only alphanumeric characters, hyphens, or underscores.\n' +
            '> Examples: "medical-analysis", "race_pattern", "customValidation"',
        );
      },
    );

    it.each([
      ['', '"".\n> ID must be a non-empty string.\n> Examples: "medical-analysis"'],
      [5, '"5".\n> ID must be a non-empty string.\n> Examples: "medical-analysis"'],
      [
        '   ',
        'ID cannot be empty or whitespace only.\n> Provide a meaningful identifier for your pattern.\n> Examples: "medical-analysis"',
      ],
      [
        '---',
        '"---" contains only separators.\n> IDs must contain at least one alphanumeric character.\n> Examples: "medical-analysis"',
      ],
      ['___', '"___" contains only separators.'],
    ])('should reject the id %j with an explanation', (id, message) => {
      expect(() =>
        createCompositionPattern({ id: id as string, components: [{ key: 'test' }] }),
      ).toThrow(`[Promptype] Invalid pattern ID: ${message}`);
    });

    it('should reject an id longer than 255 characters and show its start', () => {
      expect(() =>
        createCompositionPattern({ id: 'a'.repeat(300), components: [{ key: 'test' }] }),
      ).toThrow(
        `"${'a'.repeat(50)}..." is too long (300 characters).\n` +
          '> Pattern IDs must be 255 characters or less.\n' +
          '> Use a concise, descriptive name.',
      );
      expect(() =>
        createCompositionPattern({ id: 'a'.repeat(256), components: [{ key: 'test' }] }),
      ).toThrow('is too long (256 characters)');
    });
  });

  describe('component keys', () => {
    it.each(['1bad', 'a b', '', 'a.b', '-a', 'a\n'])('should reject the key %j', (key) => {
      expect(() => createCompositionPattern({ id: 'p', components: [{ key }] })).toThrow(
        `Invalid component key "${key}" in pattern "p".\n` +
          '> Keys must start with a letter and contain only letters, numbers, hyphens, or underscores.',
      );
    });

    it('should reject a key that is a number', () => {
      expect(() =>
        createCompositionPattern({ id: 'p', components: [{ key: 5 as never }] }),
      ).toThrow('Invalid component key "5" in pattern "p".');
    });
  });

  describe('immutability', () => {
    it('should freeze the pattern, its components and each component', () => {
      const pattern = createCompositionPattern({ id: 'p', components: [{ key: 'a' }] });

      expect(Object.isFrozen(pattern)).toBe(true);
      expect(Object.isFrozen(pattern.components)).toBe(true);
      expect(Object.isFrozen(pattern.components[0])).toBe(true);
    });

    it('should keep its own copy of the given config', () => {
      const config = { id: 'p', components: [{ key: 'a' }] };

      const pattern = createCompositionPattern(config);
      config.components[0] = { key: 'changed' };
      config.components.push({ key: 'b' });

      expect(pattern.components).toEqual([{ key: 'a' }]);
    });

    it('should not share the component objects with the given config', () => {
      const component = { key: 'a' };

      const pattern = createCompositionPattern({ id: 'p', components: [component] });
      component.key = 'changed';

      expect(pattern.components[0]).toEqual({ key: 'a' });
    });
  });

  it.each([undefined, null, 5])('should reject the component key %s', (key) => {
    const components = [{ key: key as unknown as string }];

    expect(() => createCompositionPattern({ id: 'support', components })).toThrow(
      `Invalid component key "${String(key)}" in pattern "support"`,
    );
  });
});
