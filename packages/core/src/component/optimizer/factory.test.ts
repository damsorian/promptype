import { encode } from '@toon-format/toon';
import { optimizeInput, shouldOptimize, validateOptimizerConfig } from './index';
import type { OptimizerConfig } from './types';

describe('shouldOptimize', () => {
  it('should return true for arrays of objects', () => {
    const data = [
      { id: 1, name: 'Alice' },
      { id: 2, name: 'Bob' },
    ];
    expect(shouldOptimize(data)).toBe(true);
  });

  it('should return true for nested objects', () => {
    const data = { user: { id: 1, name: 'Alice' } };
    expect(shouldOptimize(data)).toBe(true);
  });

  it('should return false for primitives', () => {
    expect(shouldOptimize('string')).toBe(false);
    expect(shouldOptimize(123)).toBe(false);
    expect(shouldOptimize(true)).toBe(false);
    expect(shouldOptimize(null)).toBe(false);
  });

  it('should return false for empty arrays', () => {
    expect(shouldOptimize([])).toBe(false);
  });

  it('should return false for arrays of primitives', () => {
    expect(shouldOptimize([1, 2, 3])).toBe(false);
    expect(shouldOptimize(['a', 'b', 'c'])).toBe(false);
  });

  it('should return false for mixed arrays', () => {
    const data = [1, 'string', { id: 1 }];
    expect(shouldOptimize(data)).toBe(false);
  });

  it('should return false for arrays with null values', () => {
    const data = [{ id: 1 }, null, { id: 2 }];
    expect(shouldOptimize(data)).toBe(false);
  });
});

describe('optimizeInput', () => {
  it('should optimize arrays of objects with TOON', () => {
    const input = {
      users: [
        { id: 1, name: 'Alice', role: 'admin' },
        { id: 2, name: 'Bob', role: 'user' },
      ],
    };
    const config: OptimizerConfig = { toon: true };

    const result = optimizeInput(input, config);

    expect(result.optimized['users']).toBeDefined();
    expect(result.optimized['users']).toContain('[2]{id,name,role}');
    // Exact shape: no token metrics in optimization metadata
    expect(result.metadata).toEqual({ keysOptimized: ['users'] });
  });

  it('should optimize nested objects with TOON', () => {
    const input = {
      config: { theme: 'dark', language: 'en' },
    };
    const config: OptimizerConfig = { toon: true };

    const result = optimizeInput(input, config);

    expect(result.optimized['config']).toBeDefined();
    expect(result.metadata.keysOptimized).toEqual(['config']);
  });

  it('should not optimize primitive values', () => {
    const input = {
      name: 'Alice',
      age: 30,
      active: true,
    };
    const config: OptimizerConfig = { toon: true };

    const result = optimizeInput(input, config);

    expect(result.optimized).toEqual({});
    expect(result.metadata.keysOptimized).toEqual([]);
  });

  it('should handle mixed data types correctly', () => {
    const input = {
      name: 'Alice', // primitive - not optimized
      users: [
        { id: 1, name: 'Bob' },
        { id: 2, name: 'Charlie' },
      ], // array of objects - optimized
      tags: ['admin', 'ops'], // array of primitives - not optimized
      config: { theme: 'dark' }, // nested object - optimized
    };
    const config: OptimizerConfig = { toon: true };

    const result = optimizeInput(input, config);

    expect(result.optimized['users']).toBeDefined();
    expect(result.optimized['config']).toBeDefined();
    expect(result.optimized['name']).toBeUndefined();
    expect(result.optimized['tags']).toBeUndefined();
    expect(result.metadata.keysOptimized).toContain('users');
    expect(result.metadata.keysOptimized).toContain('config');
  });

  it('should pass the TOON options to the encoder', () => {
    const users = [{ id: 1, profile: { name: 'Alice' } }];
    const toon = { delimiter: '|', indentSize: 4 } as const;

    const result = optimizeInput({ users }, { toon });

    expect(result.optimized['users']).toBe(encode(users, toon));
    expect(result.optimized['users']).not.toBe(encode(users));
  });

  it('should encode the JSON form of values TOON does not support', () => {
    class Point {
      x = 1;
    }

    const { optimized } = optimizeInput(
      { point: new Point(), map: new Map([['a', 1]]), dates: { at: new Date(0) } },
      { toon: true },
    );

    expect(optimized).toEqual({
      point: 'x: 1',
      map: 'a: 1',
      dates: 'at: "1970-01-01T00:00:00.000Z"',
    });
  });

  it('should leave out values without a TOON form', () => {
    const { optimized, metadata } = optimizeInput(
      { empty: {}, list: [], set: new Set(), at: new Date(0) },
      { toon: true },
    );

    expect(optimized).toEqual({});
    expect(optimized.constructor).toBeUndefined();
    expect(metadata.keysOptimized).toEqual([]);
  });

  it('should not optimize deeply nested values, which would multiply their size', () => {
    const nest = (levels: number): unknown =>
      Array.from({ length: levels }).reduce<unknown>((value) => ({ n: value }), 1);

    const { metadata } = optimizeInput({ ok: nest(20), deep: nest(21) }, { toon: true });

    expect(metadata.keysOptimized).toEqual(['ok']);
  });

  it('should return no optimized keys when no values are optimizable', () => {
    const input = {
      name: 'Alice',
      age: 30,
    };
    const config: OptimizerConfig = { toon: true };

    const result = optimizeInput(input, config);

    expect(result.metadata.keysOptimized).toEqual([]);
  });

  it('should handle empty input object', () => {
    const input = {};
    const config: OptimizerConfig = { toon: true };

    const result = optimizeInput(input, config);

    expect(result.optimized).toEqual({});
    expect(result.metadata.keysOptimized).toEqual([]);
  });

  it('should not optimize when toon is false', () => {
    const input = {
      users: [
        { id: 1, name: 'Alice' },
        { id: 2, name: 'Bob' },
      ],
    };
    const config: OptimizerConfig = { toon: false };

    const result = optimizeInput(input, config);

    expect(result.optimized).toEqual({});
    expect(result.metadata.keysOptimized).toEqual([]);
  });

  it('should handle deeply nested structures', () => {
    const input = {
      data: {
        users: [
          {
            id: 1,
            profile: { name: 'Alice', age: 30 },
          },
        ],
      },
    };
    const config: OptimizerConfig = { toon: true };

    const result = optimizeInput(input, config);

    expect(result.optimized['data']).toBeDefined();
    expect(result.metadata.keysOptimized).toEqual(['data']);
  });
});

describe('validateOptimizerConfig', () => {
  it.each([undefined, true, false, {}, { delimiter: '|', indentSize: 4 }])(
    'should accept toon: %j',
    (toon) => {
      expect(() => {
        validateOptimizerConfig({ toon } as OptimizerConfig, 'component "a"');
      }).not.toThrow();
    },
  );

  it.each([
    [{ toom: true }, /Unknown option "toom" in optimizer of component "a"/],
    [{ toon: { keyFolding: 'safe' } }, /Unknown option "keyFolding" in "toon"/],
    [{ toon: 'yes' }, /Invalid "toon" option in optimizer of component "a"/],
    [{ toon: null }, /Invalid "toon" option/],
    [{ toon: { delimiter: ';' } }, /Invalid TOON options in optimizer of component "a"/],
    [{ toon: { indentSize: -1 } }, /Invalid TOON options/],
  ])('should reject %j', (config, message) => {
    expect(() => {
      validateOptimizerConfig(config as OptimizerConfig, 'component "a"');
    }).toThrow(message);
  });
});
