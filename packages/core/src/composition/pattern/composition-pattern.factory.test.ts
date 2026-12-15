import { createCompositionPattern } from './composition-pattern.factory';

describe('createCompositionPattern', () => {
  it('should create a valid composition pattern', () => {
    const pattern = createCompositionPattern({
      id: 'TestPattern',
      description: 'A test pattern',
      components: [
        { key: 'role', description: 'Role component' },
        { key: 'task', description: 'Task component' },
      ],
    });

    expect(pattern.id).toBe('TestPattern');
    expect(pattern.components).toHaveLength(2);
  });

  it('should reject duplicate component keys in pattern', () => {
    expect(() => {
      createCompositionPattern({
        id: 'DuplicatePattern',
        components: [
          { key: 'duplicate', description: 'First' },
          { key: 'duplicate', description: 'Second' },
        ],
      });
    }).toThrow(/Duplicate component key "duplicate"/);
  });

  it('should reject invalid pattern IDs starting with number', () => {
    expect(() => {
      createCompositionPattern({
        id: '123invalid',
        components: [{ key: 'test' }],
      });
    }).toThrow(/Invalid pattern ID/);
  });

  it('should reject invalid pattern IDs with special characters', () => {
    expect(() => {
      createCompositionPattern({
        id: 'invalid@pattern',
        components: [{ key: 'test' }],
      });
    }).toThrow(/Invalid pattern ID/);
  });

  it('should reject invalid pattern IDs with spaces', () => {
    expect(() => {
      createCompositionPattern({
        id: 'invalid pattern',
        components: [{ key: 'test' }],
      });
    }).toThrow(/Invalid pattern ID/);
  });

  it('should accept valid pattern IDs with hyphens', () => {
    const pattern = createCompositionPattern({
      id: 'valid-pattern-name',
      components: [{ key: 'test' }],
    });
    expect(pattern.id).toBe('valid-pattern-name');
  });

  it('should accept valid pattern IDs with underscores', () => {
    const pattern = createCompositionPattern({
      id: 'valid_pattern_name',
      components: [{ key: 'test' }],
    });
    expect(pattern.id).toBe('valid_pattern_name');
  });

  it('should reject empty components array', () => {
    expect(() => {
      createCompositionPattern({
        id: 'EmptyPattern',
        components: [],
      });
    }).toThrow(/must have at least one component/);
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

  describe('Edge cases - Pattern ID validation', () => {
    it('should reject empty pattern ID', () => {
      expect(() => {
        createCompositionPattern({
          id: '',
          components: [{ key: 'test' }],
        });
      }).toThrow(/Invalid pattern ID/);
    });

    it('should reject pattern ID with only whitespace', () => {
      expect(() => {
        createCompositionPattern({
          id: '   ',
          components: [{ key: 'test' }],
        });
      }).toThrow(/Invalid pattern ID/);
    });

    it('should reject very long pattern IDs', () => {
      expect(() => {
        createCompositionPattern({
          id: 'a'.repeat(300),
          components: [{ key: 'test' }],
        });
      }).toThrow(/Invalid pattern ID/);
    });

    it('should reject pattern ID with only hyphens', () => {
      expect(() => {
        createCompositionPattern({
          id: '---',
          components: [{ key: 'test' }],
        });
      }).toThrow(/Invalid pattern ID/);
    });

    it('should reject pattern ID with only underscores', () => {
      expect(() => {
        createCompositionPattern({
          id: '___',
          components: [{ key: 'test' }],
        });
      }).toThrow(/Invalid pattern ID/);
    });

    it('should accept pattern ID with mixed alphanumeric and separators', () => {
      const pattern = createCompositionPattern({
        id: 'valid-pattern_123',
        components: [{ key: 'test' }],
      });
      expect(pattern.id).toBe('valid-pattern_123');
    });
  });

  it.each([undefined, null, 5])('should reject the component key %s', (key) => {
    const components = [{ key: key as unknown as string }];

    expect(() => createCompositionPattern({ id: 'support', components })).toThrow(
      `Invalid component key "${String(key)}" in pattern "support"`,
    );
  });
});
