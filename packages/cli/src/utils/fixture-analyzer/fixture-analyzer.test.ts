import { z } from 'zod';
import { analyzeFixtureStatus } from './fixture-analyzer';

describe('analyzeFixtureStatus', () => {
  describe('status', () => {
    const schema = z.object({ role: z.string(), task: z.string(), context: z.string() });

    it.each([
      ['complete', { role: 'a', task: 'b', context: 'c' }, 'complete - 3/3', 'complete'],
      ['partial', { role: 'a' }, 'partial - 1/3', 'partial'],
      ['placeholder', {}, 'empty - 0/3', 'placeholder'],
    ])(
      'should be %s when the fixture gives the matching required fields',
      (_name, fixture, label, status) => {
        const result = analyzeFixtureStatus(schema, fixture);

        expect(result.status).toBe(status);
        expect(result.statusLabel).toBe(label);
      },
    );

    it('should list the provided and the missing required fields in schema order', () => {
      const result = analyzeFixtureStatus(schema, { context: 'c', role: 'a' });

      expect(result.provided).toEqual(['role', 'context']);
      expect(result.missing).toEqual(['task']);
      expect(result.requiredFields).toEqual(['role', 'task', 'context']);
    });

    it('should count a null as provided and an undefined as missing', () => {
      const nullable = z.object({ a: z.string().nullable(), b: z.string() });

      const result = analyzeFixtureStatus(nullable, { a: null, b: undefined });

      expect(result.provided).toEqual(['a']);
      expect(result.missing).toEqual(['b']);
      expect(result.status).toBe('partial');
    });

    it.each([
      ['an empty array', [], z.array(z.string())],
      ['an empty string', '', z.string()],
      ['zero', 0, z.number()],
      ['false', false, z.boolean()],
    ])('should count %s as provided', (_name, value, field) => {
      const result = analyzeFixtureStatus(z.object({ value: field }), { value });

      expect(result.status).toBe('complete');
      expect(result.provided).toEqual(['value']);
    });
  });

  describe('optional fields', () => {
    const schema = z.object({
      role: z.string(),
      examples: z.array(z.string()).optional(),
      level: z.string().default('basic'),
    });

    it('should not require optional fields, or fields with a default', () => {
      const result = analyzeFixtureStatus(schema, { role: 'doctor' });

      expect(result.status).toBe('complete');
      expect(result.requiredFields).toEqual(['role']);
      expect(result.optionalFields).toEqual(['examples', 'level']);
    });

    it('should not count a provided optional field as a provided required field', () => {
      const result = analyzeFixtureStatus(schema, { examples: ['one'] });

      expect(result.status).toBe('placeholder');
      expect(result.provided).toEqual([]);
      expect(result.statusLabel).toBe('empty - 0/1');
    });

    it('should be complete without required fields when the schema has only optional ones', () => {
      const result = analyzeFixtureStatus(z.object({ a: z.string().optional() }), {});

      expect(result.status).toBe('complete');
      expect(result.statusLabel).toBe('complete - no required fields');
    });

    it('should treat nullable, z.any() and z.unknown() fields as required, like the schema', () => {
      const result = analyzeFixtureStatus(
        z.object({ a: z.string().nullable(), b: z.any(), c: z.unknown(), d: z.any().optional() }),
        {},
      );

      expect(result.missing).toEqual(['a', 'b', 'c']);
      expect(result.optionalFields).toEqual(['d']);
    });
  });

  describe('invalid and unknown fields', () => {
    it('should list the provided values the field schema rejects', () => {
      const schema = z.object({ age: z.number(), note: z.string().optional(), task: z.string() });

      const result = analyzeFixtureStatus(schema, { age: 'ten', note: 1, tsk: 'x' });

      expect(result.invalid).toEqual(['age', 'note']);
      expect(result.missing).toEqual(['task']);
    });

    it('should not list a missing field as invalid', () => {
      expect(analyzeFixtureStatus(z.object({ age: z.number() }), {}).invalid).toEqual([]);
    });

    it('should treat a value that makes the schema throw as invalid', () => {
      const schema = z.object({ url: z.string().refine((url) => new URL(url).port === '') });

      expect(analyzeFixtureStatus(schema, { url: 'not a url' }).invalid).toEqual(['url']);
    });

    it('should list the fixture fields that are not in the schema, including inherited names', () => {
      const schema = z.object({ role: z.string() });

      const result = analyzeFixtureStatus(schema, {
        role: 'doctor',
        extra: 1,
        toString: 2,
        constructor: 3,
      });

      expect(result.unknown).toEqual(['extra', 'toString', 'constructor']);
      expect(result.status).toBe('complete');
    });

    it('should not list a field set to undefined as unknown', () => {
      const result = analyzeFixtureStatus(z.object({ a: z.string() }), {
        a: 'x',
        extra: undefined,
      });

      expect(result.unknown).toEqual([]);
    });
  });

  it('should only look at the top-level fields', () => {
    const schema = z.object({ nested: z.object({ inner: z.string() }) });

    const result = analyzeFixtureStatus(schema, { nested: {} });

    expect(result.status).toBe('complete');
    expect(result.invalid).toEqual(['nested']);
  });
});
