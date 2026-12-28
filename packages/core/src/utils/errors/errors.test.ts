import { assertKnownOptions, formatValidationError, parseWithSchema } from './index';
import { z } from 'zod';

function failureOf(schema: z.ZodType, input: unknown): z.ZodError {
  const result = schema.safeParse(input);
  if (result.success) {
    expect.unreachable('Expected validation to fail');
  }
  return result.error;
}

function format(schema: z.ZodType, input: unknown, contextLabel?: string): string {
  return formatValidationError(failureOf(schema, input), contextLabel);
}

describe('formatValidationError', () => {
  it('should number the issues and show the path, problem and code of each one', () => {
    const schema = z.object({ name: z.string(), user: z.object({ age: z.number() }) });

    expect(format(schema, { name: 123, user: { age: 'x' } })).toBe(
      '[Promptype] Validation failed\n' +
        '\n  Issue 1:\n    Path: name\n    Problem: Invalid input: expected string, received number\n    Code: invalid_type\n' +
        '\n  Issue 2:\n    Path: user.age\n    Problem: Invalid input: expected number, received string\n    Code: invalid_type',
    );
  });

  it('should name the context after the header', () => {
    expect(format(z.string(), 1, 'Component "role"')).toMatch(
      /^\[Promptype\] Validation failed for Component "role"\n/,
    );
  });

  it('should show <root> when the issue has no path', () => {
    expect(format(z.number(), 'x')).toContain('Path: <root>');
  });

  it.each([
    [
      'a missing field',
      z.object({ required: z.string() }),
      {},
      'invalid_type',
      'received undefined',
    ],
    ['a short string', z.string().min(10), 'short', 'too_small', 'Too small'],
    ['a long string', z.string().max(5), 'very long string', 'too_big', 'Too big'],
    ['a bad format', z.string().email(), 'not-an-email', 'invalid_format', 'email'],
    ['a refinement', z.string().refine(() => false, 'Custom error'), 'x', 'custom', 'Custom error'],
    ['a literal', z.literal('a'), 'b', 'invalid_value', 'expected "a"'],
    [
      'an unrecognized key',
      z.strictObject({ validKey: z.string() }),
      { validKey: 'x', extraKey: 1 },
      'unrecognized_keys',
      'Unrecognized key: "extraKey"',
    ],
  ])('should report %s with its Zod code and message', (_name, schema, input, code, problem) => {
    const formatted = format(schema, input);

    expect(formatted).toContain(`Code: ${code}`);
    expect(formatted).toContain(problem);
  });

  it('should format symbol keys in the path', () => {
    const formatted = format(z.record(z.symbol(), z.string()), { [Symbol('id')]: 1 });

    expect(formatted).toContain('Path: Symbol(id)');
  });

  describe('text from the input', () => {
    it('should make control and invisible characters of input keys visible', () => {
      const formatted = format(z.strictObject({}), {
        'x\n[Promptype] fake\u001b[31m\u009b\u007f‮': 1,
      });

      expect(formatted).not.toMatch(/[\u001b\u009b\u007f‮]/);
      expect(formatted).not.toContain('\n[Promptype] fake');
      expect(formatted).toContain('x\\u{a}[Promptype] fake\\u{1b}[31m\\u{9b}\\u{7f}\\u{202e}');
    });

    it('should escape line and paragraph separators', () => {
      const formatted = format(
        z.string().refine(() => false, 'a b c'),
        'x',
      );

      expect(formatted).toContain('Problem: a\\u{2028}b\\u{2029}c\n');
    });

    it('should escape the characters of nested paths', () => {
      expect(format(z.object({ 'a\nb': z.string() }), { 'a\nb': 1 })).toContain('Path: a\\u{a}b\n');
    });

    it('should escape the problems listed for each union option', () => {
      const schema = z.union([
        z.object({ a: z.string({ error: 'x\u001b' }) }),
        z.object({ b: z.string() }),
      ]);

      expect(format(schema, { a: 1 })).toContain('Option 1: a: x\\u{1b}');
    });

    it.each([
      [500, false],
      [501, true],
    ])('should cut a text of %i characters (cut: %s)', (length, cut) => {
      const formatted = format(
        z.string().refine(() => false, 'x'.repeat(length)),
        'a',
      );

      expect(formatted).toContain(
        cut ? `Problem: ${'x'.repeat(500)}…\n` : `Problem: ${'x'.repeat(500)}\n`,
      );
    });
  });

  describe('size limits', () => {
    const fields = (count: number): z.ZodObject =>
      z.object(Object.fromEntries(Array.from({ length: count }, (_, i) => [`f${i}`, z.string()])));

    it('should show 20 issues without a summary line', () => {
      const formatted = format(fields(20), {});

      expect(formatted).toContain('Issue 20:');
      expect(formatted).not.toContain('more issues');
    });

    it('should not split a character when it shortens a key, and show unpaired halves', () => {
      const longKey = z.strictObject({}).safeParse({ ['k'.repeat(480) + '😀'.repeat(20)]: 1 });
      const halfKey = z.strictObject({}).safeParse({ 'a\ud83d': 1 });

      const shortText = formatValidationError(longKey.error as z.ZodError);
      expect(shortText).toContain('…');
      expect(shortText).not.toMatch(/\p{Cs}|\\u\{/u);
      expect(formatValidationError(halfKey.error as z.ZodError)).toContain('a\\u{d83d}');
    });

    it('should hide the issues after the 20th and count them', () => {
      const formatted = format(fields(21), {});

      expect(formatted).not.toContain('Issue 21:');
      expect(formatted.endsWith('\n  … and 1 more issues')).toBe(true);
    });

    it('should keep the message small for huge inputs', () => {
      const option = z.strictObject({ a: z.string(), b: z.string() });
      const schema = z.array(z.union(Array.from({ length: 30 }, () => option)));
      const item = Object.fromEntries(Array.from({ length: 1000 }, (_, i) => [`key${i}`, 1]));

      const formatted = format(
        schema,
        Array.from({ length: 100 }, () => item),
      );

      expect(formatted).toContain('… and 80 more issues');
      expect(formatted.length).toBeLessThan(150_000);
    });

    it('should list the problems of each union option', () => {
      const schema = z.union([z.object({ a: z.string() }), z.object({ b: z.number() })]);

      const formatted = format(schema, { a: 1 });

      expect(formatted).toMatch(/Option 1: a: .*expected string/);
      expect(formatted).toMatch(/Option 2: b: .*expected number/);
    });

    it('should list at most 10 union options and 5 problems per option', () => {
      const option = z.object(
        Object.fromEntries('abcdefg'.split('').map((key) => [key, z.string()])),
      );
      const schema = z.union(Array.from({ length: 12 }, () => option));

      const lines = format(schema, {}).split('\n');

      expect(lines.some((line) => line.includes('Option 10:'))).toBe(true);
      expect(lines.some((line) => line.includes('Option 11:'))).toBe(false);
      const firstOption = lines.find((line) => line.includes('Option 1:'));
      expect(firstOption?.split('; ')).toHaveLength(5);
    });
  });
});

describe('assertKnownOptions', () => {
  const knownOptions = { key: true, template: true } as const;

  it('should accept a config with only known options', () => {
    expect(() => {
      assertKnownOptions({ key: 'a' }, knownOptions, 'component "a"');
    }).not.toThrow();
  });

  it('should name the first unknown option and list the valid ones', () => {
    expect(() => {
      assertKnownOptions({ key: 'a', extra: 1, other: 2 }, knownOptions, 'component "a"');
    }).toThrow(
      '[Promptype] Unknown option "extra" in component "a".\n> Valid options: key, template.',
    );
  });

  it.each(['toString', 'constructor', 'hasOwnProperty'])(
    'should not treat the inherited property %s as a known option',
    (name) => {
      expect(() => {
        assertKnownOptions({ [name]: 'x' }, knownOptions, 'component "a"');
      }).toThrow(`Unknown option "${name}"`);
    },
  );
});

describe('parseWithSchema', () => {
  const later = async (value: string) => Promise.resolve(value);
  const asyncAdvice =
    '> Async checks and transforms are not supported: run them first and pass the result.';

  function errorOf(run: () => unknown): Error {
    try {
      run();
    } catch (error) {
      if (error instanceof Error) {
        return error;
      }
    }
    return expect.unreachable('Expected an Error');
  }

  it('should return the parsed data', () => {
    const schema = z.object({ name: z.string().trim() });

    expect(parseWithSchema(schema, { name: ' Ana ' }, 'Component "a"')).toEqual({ name: 'Ana' });
  });

  it('should list the invalid fields, with the Zod error as the cause', () => {
    const error = errorOf(() => parseWithSchema(z.object({ name: z.string() }), {}, 'X'));

    expect(error.message).toMatch(/^\[Promptype\] Validation failed for X\n/);
    expect(error.cause).toBeInstanceOf(z.ZodError);
  });

  it.each([
    ['check', z.string().refine(async () => Promise.resolve(true)), 'x'],
    ['transform', z.string().transform(later), 'x'],
    // Zod reports this one as a TypeError
    ['nested transform', z.object({ value: z.string().transform(later) }), { value: 'x' }],
  ])('should name the field that has an async %s', (_name, field, value) => {
    const schema = z.object({ first: z.string(), second: field });
    const error = errorOf(() => parseWithSchema(schema, { first: 'a', second: value }, 'X'));

    expect(error.message).toMatch(
      /^\[Promptype\] Validation could not run for X, in the field "second"\.\n> /,
    );
    expect(error.message).toContain(asyncAdvice);
    expect(error.cause).toBeInstanceOf(Error);
  });

  it('should not name a field when a check of the whole object throws', () => {
    const schema = z.object({ name: z.string() }).refine(async () => Promise.resolve(true));

    expect(errorOf(() => parseWithSchema(schema, { name: 'a' }, 'X')).message).toBe(
      '[Promptype] Validation could not run for X.\n' +
        '> Encountered Promise during synchronous parse. Use .parseAsync() instead.\n' +
        asyncAdvice,
    );
  });

  it('should keep a thrown value that is not an Error as the cause', () => {
    const schema = z.object({
      name: z.string().refine(() => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw 'no\nway';
      }),
    });
    const error = errorOf(() => parseWithSchema(schema, { name: 'a' }, 'X'));

    expect(error.message).toContain('in the field "name".\n> no\\u{a}way\n');
    expect(error.cause).toBe('no\nway');
  });
});
