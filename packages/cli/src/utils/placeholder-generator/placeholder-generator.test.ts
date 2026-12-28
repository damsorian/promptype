import { z } from 'zod';
import { generatePlaceholder } from './placeholder-generator';

const tree = z.object({
  name: z.string(),
  get children() {
    return z.array(tree);
  },
});

describe('generatePlaceholder', () => {
  it.each([
    ['text', z.string(), '{{f}}'],
    ['text with a minimum length', z.string().min(8), '{{f}}...'],
    ['text with a maximum length', z.string().max(3), '{{f'],
    ['enum', z.enum(['safe', 'fast']), 'safe'],
    ['literal', z.literal('audit'), 'audit'],
    ['literal with several values', z.literal(['a', 'b']), 'a'],
    ['array', z.array(z.string()), ['{{f}}']],
    ['array with a minimum length', z.array(z.string()).min(2), ['{{f}}', '{{f}}']],
    ['array of objects', z.array(z.object({ id: z.string() })), [{ id: '{{f.id}}' }]],
    ['tuple', z.tuple([z.string(), z.number()]), ['{{f}}', 0]],
    [
      'nested objects without their optional fields',
      z.object({ a: z.object({ b: z.object({ c: z.string() }) }), d: z.string().optional() }),
      { a: { b: { c: '{{f.a.b.c}}' } } },
    ],
    ['union of objects', z.union([z.object({ a: z.string() }), z.number()]), { a: '{{f.a}}' }],
    [
      'discriminated union',
      z.discriminatedUnion('type', [z.object({ type: z.literal('x'), v: z.string() })]),
      { type: 'x', v: '{{f.v}}' },
    ],
    ['pipe', z.array(z.string()).transform((items) => items.length), ['{{f}}']],
    ['nullable', z.number().nullable(), 0],
    ['nullable enum', z.enum(['a', 'b']).nullable(), 'a'],
    ['list of ten items', z.array(z.string()).min(10), Array(10).fill('{{f}}')],
    ['integer', z.int(), 0],
    ['number with a minimum', z.number().min(5), 5],
    ['number above an exclusive minimum', z.number().gt(5), 6],
    ['number below an exclusive maximum', z.number().lt(-5), -6],
    ['number between exclusive bounds', z.number().gt(5).lt(7), 6],
    ['number with one possible value', z.number().min(5).max(5), 5],
    ['bigint with one possible value', z.bigint().min(5n).max(5n), 5n],
    ['boolean', z.boolean(), false],
    ['null', z.null(), null],
    ['any', z.any(), '{{f}}'],
  ])('should build a placeholder for %s', (_name, schema, value) => {
    expect(generatePlaceholder('f', schema)).toEqual({ value, isValid: true });
  });

  it.each([
    z.email(),
    z.url(),
    z.uuid(),
    z.iso.datetime(),
    z.iso.date(),
    z.iso.time(),
    z.ipv4(),
    z.number().min(5),
    z.number().gt(3).int(),
    z.number().max(-2),
    z.bigint().min(5n),
    z.bigint().gt(5n),
    z.bigint().lt(-5n),
    z.number().gt(5),
    z.number().lt(-5),
    z.boolean(),
    z.date(),
    z.map(z.string(), z.number()),
    z.set(z.string()),
    z.record(z.string(), z.number()),
    z.lazy(() => z.number().min(2)),
    tree,
  ])('should find a value that the schema accepts (%#)', (schema) => {
    const { value, isValid } = generatePlaceholder('f', schema);

    expect(isValid).toBe(true);
    expect(schema.safeParse(value).success).toBe(true);
  });

  it('should report when no value fits', () => {
    const invalid = { value: '{{f}}', isValid: false };

    expect(generatePlaceholder('f', z.string().regex(/^SKU-\d{4}$/))).toEqual(invalid);
    expect(generatePlaceholder('f', undefined)).toEqual(invalid);
  });

  it('should build lists of up to ten items', () => {
    expect(generatePlaceholder('f', z.array(z.string()).min(11)).isValid).toBe(false);
  });

  it('should fill objects of up to five levels', () => {
    const nest = (levels: number): z.ZodType =>
      Array.from({ length: levels }).reduce<z.ZodType>(
        (schema) => z.object({ n: schema }),
        z.number(),
      );

    expect(generatePlaceholder('f', nest(5)).isValid).toBe(true);
    expect(generatePlaceholder('f', nest(6)).isValid).toBe(false);
    expect(generatePlaceholder('f', z.tuple([nest(4)])).isValid).toBe(true);
    expect(generatePlaceholder('f', z.tuple([nest(5)])).isValid).toBe(false);
  });

  it('should give up on recursive unions with too many combinations', () => {
    const union: z.ZodType = z.union(
      Array.from({ length: 40 }, (_, i) =>
        z.object({ type: z.literal(i), a: z.lazy(() => union), b: z.lazy(() => union) }),
      ),
    );

    expect(generatePlaceholder('f', union).isValid).toBe(false);
  });

  it('should survive schemas that throw with unexpected values', () => {
    const schema = z.unknown().transform((value) => (value as { id: string }).id.trim());

    expect(generatePlaceholder('f', schema).isValid).toBe(false);
  });
});
