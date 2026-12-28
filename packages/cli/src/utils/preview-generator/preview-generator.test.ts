import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile, lstat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  createPromptComponent,
  createPromptComposition,
  Promptype,
  type CompositionInput,
} from 'promptype';
import { z } from 'zod';
import { generatePreviews } from './preview-generator';
import { logger } from '../logger/index.js';
import { UserError } from '../user-error/index.js';

vi.mock('../logger/index.js');

const mockLogger = vi.mocked(logger);

type Fixtures = Record<string, Record<string, unknown>>;

const questionSchema = z.object({ q: z.string(), n: z.number().optional() });

function createComposition(id: string, schema: z.ZodObject = questionSchema) {
  return createPromptComposition({
    id,
    components: [createPromptComponent({ key: 'k', schema, template: 'Q={{q}}' })],
  });
}

/** `JSON.stringify` that also accepts a `bigint`. */
function toJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    typeof item === 'bigint' ? String(item) : item,
  );
}

/** A composition whose template fails when any input still holds a `{{placeholder}}`. */
function createStrictComposition(id: string, schema: z.ZodObject) {
  return createPromptComposition({
    id,
    components: [
      createPromptComponent({
        key: 'strict',
        schema,
        template: ({ input }) => {
          if (toJson(input).includes('{{')) {
            throw new Error('unfilled placeholder');
          }
          return 'built';
        },
      }),
    ],
  });
}

function entry(composition: ReturnType<typeof createComposition>, fixtures?: Fixtures) {
  return (fixtures ? { composition, fixtures } : composition) as CompositionInput;
}

function registryOf(...entries: CompositionInput[]): Promptype {
  return new Promptype({ compositions: entries });
}

describe('generatePreviews', () => {
  let root: string;
  let outdir: string;

  const read = (name: string) => readFile(join(outdir, name), 'utf-8');
  const listing = async () => (await readdir(outdir)).sort();

  beforeEach(async () => {
    vi.clearAllMocks();
    root = await mkdtemp(join(tmpdir(), 'promptype-preview-'));
    outdir = join(root, 'out');
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  describe('files', () => {
    it('should write one file per fixture, named after the composition and the fixture', async () => {
      const registry = registryOf(
        entry(createComposition('a'), { ok: { q: 'x' }, other: { q: 'y' } }),
        entry(createComposition('b'), { ok: { q: 'z' } }),
      );

      const stats = await generatePreviews(registry, { outdir, metadata: false });

      expect(stats).toEqual({ totalBuilds: 3, totalWarnings: 0, totalFailed: 0 });
      expect(await listing()).toEqual(['a_ok.txt', 'a_other.txt', 'b_ok.txt']);
      expect(await read('a_other.txt')).toBe('Q=y\n');
      expect(mockLogger.success).toHaveBeenCalledWith('Generated: a_ok.txt');
      expect(mockLogger.warnDetail).not.toHaveBeenCalled();
    });

    it('should create the output directory and its parents, relative to the working directory', async () => {
      const registry = registryOf(entry(createComposition('a'), { ok: { q: 'x' } }));
      const cwd = process.cwd();
      process.chdir(root);

      try {
        await generatePreviews(registry, { outdir: 'rel/deep' });
      } finally {
        process.chdir(cwd);
      }

      expect(await readdir(join(root, 'rel/deep'))).toEqual(['a_ok.txt']);
    });

    it.each(['fixture-with-special!@#', 'sp ace', 'ünï cödé', 'a.b', "it's"])(
      'should accept the fixture name %j',
      async (name) => {
        const registry = registryOf(entry(createComposition('a'), { [name]: { q: 'x' } }));

        const stats = await generatePreviews(registry, { outdir, metadata: false });

        expect(stats.totalBuilds).toBe(1);
        expect(await listing()).toEqual([`a_${name}.txt`]);
      },
    );

    it('should replace the previous content of a preview', async () => {
      await mkdir(outdir);
      await writeFile(join(outdir, 'a_ok.txt'), 'old content that is much longer than the new one');
      const registry = registryOf(entry(createComposition('a'), { ok: { q: 'x' } }));

      await generatePreviews(registry, { outdir, metadata: false });

      expect(await read('a_ok.txt')).toBe('Q=x\n');
    });

    it('should not write through a symbolic link with the name of a preview', async () => {
      await mkdir(outdir);
      const target = join(root, 'secret.txt');
      await writeFile(target, 'SECRET');
      await symlink(target, join(outdir, 'a_ok.txt'));
      const registry = registryOf(entry(createComposition('a'), { ok: { q: 'x' } }));

      await generatePreviews(registry, { outdir, metadata: false });

      expect(await readFile(target, 'utf-8')).toBe('SECRET');
      expect((await lstat(join(outdir, 'a_ok.txt'))).isSymbolicLink()).toBe(false);
      expect(await read('a_ok.txt')).toBe('Q=x\n');
    });

    it.each([
      ['no trailing newline', 'content', 'content\n'],
      ['one trailing newline', 'content\n', 'content\n'],
      ['two trailing newlines', 'content\n\n', 'content\n\n'],
      ['empty content', '', '\n'],
    ])('should end previews with %s as expected', async (_name, rendered, expected) => {
      const composition = createPromptComposition({
        id: 'a',
        components: [createPromptComponent({ key: 'k', template: () => rendered })],
      });

      await generatePreviews(registryOf(entry(composition, { ok: {} })), {
        outdir,
        metadata: false,
      });

      expect(await read('a_ok.txt')).toBe(expected);
    });

    it('should generate a "placeholder" preview for a composition without fixtures', async () => {
      const registry = registryOf(entry(createComposition('a'), {}), createComposition('b'));

      const stats = await generatePreviews(registry, { outdir, metadata: false });

      expect(stats).toEqual({ totalBuilds: 2, totalWarnings: 2, totalFailed: 0 });
      expect(await listing()).toEqual(['a_placeholder.txt', 'b_placeholder.txt']);
      expect(await read('b_placeholder.txt')).toBe('Q={{q}}\n');
      expect(mockLogger.warnDetail).not.toHaveBeenCalledWith(
        expect.stringContaining('not in the schema'),
      );
    });
  });

  describe('metadata header', () => {
    it('should describe the fixture and every schema field', async () => {
      const registry = registryOf(
        entry(createComposition('a'), {
          complete: { q: 'x', n: 1 },
          nothing: {},
          onlyOptional: { n: 1 },
        }),
      );

      await generatePreviews(registry, { outdir });

      expect(await read('a_complete.txt')).toBe(
        '---\nComposition ID: a\nFixture: complete (complete - 1/1)\nSchema Fields:\n  ✓ q (required)\n  ✓ n (optional)\n---\nQ=x\n',
      );
      expect(await read('a_nothing.txt')).toBe(
        '---\nComposition ID: a\nFixture: nothing (empty - 0/1)\nSchema Fields:\n  ✗ q (required) → placeholder\n  ○ n (optional) → not provided\n---\nQ={{q}}\n',
      );
      expect(await read('a_onlyOptional.txt')).toContain('Fixture: onlyOptional (empty - 0/1)');
    });

    it('should count only the required fields in the partial status', async () => {
      const schema = z.object({ q: z.string(), r: z.string(), n: z.number().optional() });
      const registry = registryOf(entry(createComposition('a', schema), { half: { q: 'x' } }));

      await generatePreviews(registry, { outdir });

      expect(await read('a_half.txt')).toBe(
        '---\nComposition ID: a\nFixture: half (partial - 1/2)\nSchema Fields:\n  ✓ q (required)\n  ✗ r (required) → placeholder\n  ○ n (optional) → not provided\n---\nQ=x\n',
      );
    });

    it('should list the only field of the input and of the context', async () => {
      const composition = createPromptComposition({
        id: 'one',
        components: [
          createPromptComponent({
            key: 'k',
            schema: z.object({ q: z.string() }),
            contextSchema: z.object({ language: z.string() }),
            template: ({ input, context }) => `${input.q} in ${context.language}`,
          }),
        ],
      });
      const registry = registryOf({
        composition,
        fixtures: { ok: { q: 'x' } },
        context: { language: 'Spanish' },
      });

      await generatePreviews(registry, { outdir });

      expect(await read('one_ok.txt')).toBe(
        '---\nComposition ID: one\nFixture: ok (complete - 1/1)\n' +
          'Schema Fields:\n  ✓ q (required)\nContext Fields:\n  ✓ language (required)\n---\n' +
          'x in Spanish\n',
      );
    });

    it('should leave out the field list for a composition without fields', async () => {
      const composition = createPromptComposition({
        id: 'static',
        components: [createPromptComponent({ key: 'k', template: 'Static' })],
      });

      await generatePreviews(registryOf(entry(composition, { main: {} })), { outdir });

      expect(await read('static_main.txt')).toBe(
        '---\nComposition ID: static\nFixture: main (complete - no required fields)\n---\nStatic\n',
      );
    });

    it('should treat a field set to undefined as not provided', async () => {
      const registry = registryOf(entry(createComposition('a'), { x: { q: 'x', n: undefined } }));

      await generatePreviews(registry, { outdir });

      expect(await read('a_x.txt')).toContain('  ○ n (optional) → not provided');
    });

    it('should be left out with metadata: false', async () => {
      const registry = registryOf(entry(createComposition('a'), { ok: { q: 'x' } }));

      await generatePreviews(registry, { outdir, metadata: false });

      expect(await read('a_ok.txt')).toBe('Q=x\n');
    });
  });

  describe('incomplete fixtures', () => {
    it('should fill the missing fields with placeholders, warn and count the warning', async () => {
      const registry = registryOf(
        entry(createComposition('a', z.object({ q: z.string(), r: z.string(), s: z.string() })), {
          complete: { q: 'x', r: 'y', s: 'z' },
          partial: { q: 'x' },
          empty: {},
        }),
      );

      const stats = await generatePreviews(registry, { outdir, metadata: false });

      expect(stats).toEqual({ totalBuilds: 3, totalWarnings: 2, totalFailed: 0 });
      expect(mockLogger.warnDetail).toHaveBeenCalledWith('partial fixture (missing: r, s)');
      expect(mockLogger.warnDetail).toHaveBeenCalledWith(
        'placeholder fixture (no required inputs provided)',
      );
      expect(mockLogger.warn).not.toHaveBeenCalled();
    });

    it('should use values of the right type for fields that are not text', async () => {
      const composition = createPromptComposition({
        id: 'typed',
        components: [
          createPromptComponent({
            key: 'k',
            schema: z.object({
              email: z.email(),
              tags: z.array(z.string()).min(2),
              age: z.number(),
              mode: z.enum(['safe', 'fast']),
            }),
            template: ({ input }) => JSON.stringify(input),
          }),
        ],
      });

      await generatePreviews(registryOf(entry(composition, { empty: {} })), {
        outdir,
        metadata: false,
      });

      expect(await read('typed_empty.txt')).toBe(
        '{"email":"user@example.com","tags":["{{tags}}","{{tags}}"],"age":0,"mode":"safe"}\n',
      );
    });

    it('should not change the fixtures of the registry', async () => {
      const fixture = { n: 1 };
      const registry = registryOf(entry(createComposition('a'), { half: fixture }));

      await generatePreviews(registry, { outdir });

      expect(fixture).toEqual({ n: 1 });
    });

    it('should warn about fixture fields that are not in the schema', async () => {
      const registry = registryOf(
        entry(createComposition('a'), {
          one: { q: 'x', nmae: 'x' },
          several: { q: 'x', nmae: 'x', b: 1 },
        }),
      );

      const stats = await generatePreviews(registry, { outdir, metadata: false });

      expect(stats).toEqual({ totalBuilds: 2, totalWarnings: 0, totalFailed: 0 });
      expect(mockLogger.warnDetail.mock.calls).toEqual([
        ['fields not in the schema: nmae'],
        ['fields not in the schema: nmae, b'],
      ]);
    });
  });

  describe('previews that cannot be built', () => {
    it('should fail a complete fixture that does not build, and write the reason', async () => {
      const composition = createPromptComposition({
        id: 'a',
        components: [
          createPromptComponent({
            key: 'k',
            schema: z.object({ q: z.string() }),
            template: () => {
              throw new Error('template failed');
            },
          }),
        ],
      });

      const stats = await generatePreviews(registryOf(entry(composition, { main: { q: 'x' } })), {
        outdir,
        metadata: false,
      });

      expect(stats).toEqual({ totalBuilds: 0, totalWarnings: 0, totalFailed: 1 });
      expect(await read('a_main.txt')).toBe(
        '[Promptype] Preview failed: the prompt could not be built.\nReason: template failed\n',
      );
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Failed to generate preview for a/main',
        expect.any(Error),
      );
      expect(mockLogger.success).not.toHaveBeenCalled();
    });

    it('should fail an incomplete fixture whose provided value is not valid', async () => {
      const schema = z.object({ q: z.string(), age: z.number() });

      const stats = await generatePreviews(
        registryOf(entry(createComposition('a', schema), { partial: { age: 'ten' } })),
        { outdir, metadata: false },
      );

      expect(stats).toEqual({ totalBuilds: 0, totalWarnings: 0, totalFailed: 1 });
      expect(await read('a_partial.txt')).toContain('Path: age');
    });

    it('should fall back to the placeholders when only a placeholder keeps the prompt from building', async () => {
      const composition = createStrictComposition(
        'strict',
        z.object({
          trigger: z.string(),
          tags: z.array(z.string()),
          profile: z.object({ name: z.string(), nickname: z.string().optional() }),
          pair: z.tuple([z.string(), z.number()]),
          nothing: z.null(),
          count: z.number(),
          big: z.object({ n: z.bigint() }),
        }),
      );

      const stats = await generatePreviews(
        registryOf(entry(composition, { partial: { trigger: 'ok' } })),
        { outdir, metadata: false },
      );

      expect(stats).toEqual({ totalBuilds: 1, totalWarnings: 1, totalFailed: 0 });
      expect(await read('strict_partial.txt')).toBe(
        '[Promptype] Preview generated with placeholder fallback.\n' +
          'Reason: unfilled placeholder\n' +
          'Placeholders:\n' +
          '- tags: ["{{tags}}"]\n' +
          '- profile: {"name":"{{profile.name}}"}\n' +
          '- pair: ["{{pair}}",0]\n',
      );
      expect(mockLogger.warn).toHaveBeenCalledWith(
        'strict/partial: using fallback preview, the prompt does not build with placeholders',
      );
    });

    it('should name the fields that need a value in the fixture', async () => {
      const composition = createStrictComposition(
        'sku',
        z.object({
          sku: z.string().regex(/^SKU-\d{4}$/),
          name: z.string(),
          zip: z.string().regex(/^\d{5}$/),
        }),
      );
      const fixtures = { several: {}, one: { zip: '12345' } };

      await generatePreviews(registryOf(entry(composition, fixtures)), { outdir });

      const message = 'using fallback preview, the prompt does not build with placeholders';
      expect(mockLogger.warn.mock.calls).toEqual([
        [`sku/several: ${message} (add to the fixture: sku, zip)`],
        [`sku/one: ${message} (add to the fixture: sku)`],
      ]);
    });

    it('should keep building when a placeholder or a fixture value cannot be written as JSON', async () => {
      const circular: Record<string, unknown> = {};
      circular['self'] = circular;
      const composition = createPromptComposition({
        id: 'total',
        components: [
          createPromptComponent({
            key: 'total',
            schema: z.object({ data: z.object({ a: z.string(), n: z.bigint() }), any: z.any() }),
            template: ({ input }) => JSON.stringify(input),
          }),
        ],
      });

      const stats = await generatePreviews(
        registryOf(entry(composition, { partial: { any: circular } })),
        { outdir, metadata: false },
      );

      expect(stats).toEqual({ totalBuilds: 1, totalWarnings: 1, totalFailed: 0 });
      expect(await read('total_partial.txt')).toContain('- data: {"a":"{{data.a}}","n":"0"}\n');
    });

    it.each([
      [new Error('bad \u001b[2Jkey'), 'Reason: bad [2Jkey'],
      ['plain text', 'Reason: plain text'],
    ])('should write the reason %j as readable text', async (thrown, expected) => {
      const composition = createPromptComposition({
        id: 'a',
        components: [
          createPromptComponent({
            key: 'k',
            template: () => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error -- a template can throw anything
              throw thrown;
            },
          }),
        ],
      });

      await generatePreviews(registryOf(entry(composition, { main: {} })), {
        outdir,
        metadata: false,
      });

      expect(await read('a_main.txt')).toContain(expected);
    });

    it('should count a preview that cannot be written as failed and keep going', async () => {
      await mkdir(join(outdir, 'a_first.txt'), { recursive: true });
      const registry = registryOf(
        entry(createComposition('a'), { first: { q: 'x' }, second: { q: 'y' } }),
      );

      const stats = await generatePreviews(registry, { outdir, metadata: false });

      expect(stats).toEqual({ totalBuilds: 1, totalWarnings: 0, totalFailed: 1 });
      expect(await read('a_second.txt')).toBe('Q=y\n');
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Failed to generate preview for a/first',
        expect.any(Error),
      );
    });

    it('should not count a warning for a preview that was not written', async () => {
      await mkdir(join(outdir, 'a_half.txt'), { recursive: true });
      const schema = z.object({ q: z.string(), r: z.string() });
      const registry = registryOf(entry(createComposition('a', schema), { half: { q: 'x' } }));

      const stats = await generatePreviews(registry, { outdir });

      expect(stats).toEqual({ totalBuilds: 0, totalWarnings: 0, totalFailed: 1 });
    });

    it('should explain that the output directory cannot be created', async () => {
      await writeFile(join(root, 'out'), 'not a directory');
      const registry = registryOf(entry(createComposition('a'), { ok: { q: 'x' } }));

      const result = generatePreviews(registry, { outdir });

      await expect(result).rejects.toThrow(UserError);
      await expect(result).rejects.toThrow(
        `Cannot create the output directory: ${outdir}\nReason: EEXIST`,
      );
      const { cause } = (await result.catch((error: unknown) => error)) as Error;
      expect(cause).toMatchObject({ code: 'EEXIST' });
    });
  });

  describe('filters', () => {
    const registry = () =>
      registryOf(
        entry(createComposition('a'), { main: { q: 'x' }, other: { q: 'x' } }),
        entry(createComposition('b'), { main: { q: 'x' } }),
      );

    it('should build only the given composition', async () => {
      const stats = await generatePreviews(registry(), {
        outdir,
        compositionId: 'a',
        metadata: false,
      });

      expect(stats.totalBuilds).toBe(2);
      expect(await listing()).toEqual(['a_main.txt', 'a_other.txt']);
    });

    it('should build only the given fixture, of every composition', async () => {
      const stats = await generatePreviews(registry(), {
        outdir,
        fixtureName: 'main',
        metadata: false,
      });

      expect(stats.totalBuilds).toBe(2);
      expect(await listing()).toEqual(['a_main.txt', 'b_main.txt']);
    });

    it('should combine both filters', async () => {
      await generatePreviews(registry(), {
        outdir,
        compositionId: 'a',
        fixtureName: 'other',
        metadata: false,
      });

      expect(await listing()).toEqual(['a_other.txt']);
    });

    it.each([
      [{ compositionId: 'zz' }, 'Composition "zz" not found.\nAvailable compositions: a, b'],
      [{ fixtureName: 'zz' }, 'Fixture "zz" not found.\nAvailable fixtures: main, other'],
      [
        { compositionId: 'b', fixtureName: 'other' },
        'Fixture "other" not found in composition "b".\nAvailable fixtures: main',
      ],
    ])(
      'should reject the filters %j without creating the output directory',
      async (filters, message) => {
        await expect(generatePreviews(registry(), { outdir, ...filters })).rejects.toThrow(
          new RegExp(`^${message.replaceAll(/[.]/g, '\\.')}$`),
        );
        expect(existsSync(outdir)).toBe(false);
      },
    );
  });

  describe('names', () => {
    const invalidNames = [
      '../x',
      'a/b',
      'a\\b',
      'a:b',
      'a<b',
      'a>b',
      'a"b',
      'a|b',
      'a?b',
      'a*b',
      'a\nb',
      'a‮b',
      'a b',
      'a b',
      'a\ud800',
      ' ',
      '',
    ];

    it.each(invalidNames)(
      'should reject the fixture name %j before touching the disk',
      async (name) => {
        await mkdir(outdir);
        await writeFile(join(outdir, 'a_stale.txt'), 'x');
        const registry = registryOf(entry(createComposition('a'), { [name]: { q: 'x' } }));

        await expect(generatePreviews(registry, { outdir })).rejects.toThrow(
          `Invalid fixture name ${JSON.stringify(name)} in composition "a".\n` +
            'Fixture names are used in file names: they cannot be empty or contain < > : " / \\ | ? * or invisible characters.',
        );
        expect(await listing()).toEqual(['a_stale.txt']);
      },
    );

    it.each([
      ['a', 'b_c', 'a_b', 'c'],
      ['a', 'Main', 'a', 'main'],
      ['a', 'é', 'a', 'é'],
    ])('should reject %s/%s and %s/%s sharing a file', async (id1, name1, id2, name2) => {
      const registry =
        id1 === id2
          ? registryOf(entry(createComposition(id1), { [name1]: { q: 'x' }, [name2]: { q: 'x' } }))
          : registryOf(
              entry(createComposition(id1), { [name1]: { q: 'x' } }),
              entry(createComposition(id2), { [name2]: { q: 'x' } }),
            );

      await expect(generatePreviews(registry, { outdir })).rejects.toThrow(
        `Fixtures "${id1}/${name1}" and "${id2}/${name2}" write the same preview file: ${id2}_${name2}.txt\n` +
          'Rename one of the fixtures.',
      );
      expect(existsSync(outdir)).toBe(false);
    });

    it.each([null, [], 'text'])(
      'should reject the fixture %j that is not an object',
      async (fixture) => {
        const registry = registryOf(
          entry(createComposition('a'), { broken: fixture as unknown as Record<string, unknown> }),
        );

        await expect(generatePreviews(registry, { outdir })).rejects.toThrow(
          'Fixture "broken" of composition "a" must be an object with the input fields.',
        );
      },
    );

    it('should reject an empty registry', async () => {
      await expect(generatePreviews(registryOf(), { outdir })).rejects.toThrow(
        'The registry has no compositions. Add one to the config file.',
      );
    });
  });

  describe('stale previews', () => {
    const registry = () =>
      registryOf(
        entry(createComposition('a'), { ok: { q: 'x' } }),
        entry(createComposition('b'), { ok: { q: 'x' } }),
      );

    async function seed(...names: string[]): Promise<void> {
      await mkdir(outdir, { recursive: true });
      for (const name of names) {
        await writeFile(join(outdir, name), 'old');
      }
    }

    it('should remove the previews that no fixture generates, and log their number', async () => {
      await seed('a_old.txt', 'b_old.txt', 'unrelated.txt');

      await generatePreviews(registry(), { outdir, metadata: false });

      expect(await listing()).toEqual(['a_ok.txt', 'b_ok.txt', 'unrelated.txt']);
      expect(mockLogger.info).toHaveBeenCalledWith('Removed 2 stale previews before build');
    });

    it('should use the singular for one stale preview', async () => {
      await seed('a_old.txt');

      await generatePreviews(registry(), { outdir });

      expect(mockLogger.info).toHaveBeenCalledWith('Removed 1 stale preview before build');
    });

    it('should log nothing when no preview is stale', async () => {
      await generatePreviews(registry(), { outdir });
      await generatePreviews(registry(), { outdir });

      expect(mockLogger.info).not.toHaveBeenCalled();
    });

    it('should remove only .txt files, never directories, and only of the target compositions', async () => {
      const kept = [
        'a_old.md',
        'a_old.txt.bak',
        'ab.txt',
        'b_old.txt',
        'my-a_old.txt',
        'notes.txt',
      ];
      await seed('a_old.txt', ...kept);
      await mkdir(join(outdir, 'a_dir.txt'));

      await generatePreviews(registry(), { outdir, compositionId: 'a' });

      expect(await listing()).toEqual(['a_dir.txt', 'a_ok.txt', ...kept]);
    });

    it('should keep the previews of a composition whose id continues the target id', async () => {
      const prefixed = registryOf(
        entry(createComposition('a'), { main: { q: 'x' } }),
        entry(createComposition('a_b'), { main: { q: 'x' } }),
      );
      await seed('a_old.txt', 'a_b_main.txt');

      await generatePreviews(prefixed, { outdir, compositionId: 'a' });

      expect(await listing()).toEqual(['a_b_main.txt', 'a_main.txt']);
    });

    it('should delete a hand-written file named like a preview (the directory is for previews only)', async () => {
      await seed('a_notes.txt');

      await generatePreviews(registry(), { outdir });

      expect(await listing()).not.toContain('a_notes.txt');
    });

    it.each([
      ['--no-clean', { clean: false }],
      ['a fixture filter', { fixtureName: 'ok' }],
    ])('should keep stale previews with %s', async (_name, options) => {
      await seed('a_old.txt');

      await generatePreviews(registry(), { outdir, ...options });

      expect(await listing()).toContain('a_old.txt');
      expect(mockLogger.info).not.toHaveBeenCalled();
    });
  });

  describe('prompts with roles', () => {
    const instructions = createPromptComponent({ key: 'instructions', template: 'Be brief.' });
    const note = createPromptComponent({ key: 'note', template: 'A note.' });
    const question = createPromptComponent({
      key: 'question',
      schema: z.object({ q: z.string() }),
      template: '{{q}}',
    });
    const preview = async (...compositions: CompositionInput[]) => {
      await generatePreviews(registryOf(...compositions), { outdir, metadata: false });
      return read('a_placeholder.txt');
    };

    it('should write each message under its role', async () => {
      const composition = createPromptComposition({
        id: 'a',
        components: [instructions, { role: 'user', components: [question] }],
      });

      expect(await preview(composition)).toBe('--- system ---\nBe brief.\n\n--- user ---\n{{q}}\n');
    });

    it('should name the role of a single message that is not system', async () => {
      const composition = createPromptComposition({
        id: 'a',
        components: [{ role: 'user', components: [question] }],
      });

      expect(await preview(composition)).toBe('--- user ---\n{{q}}\n');
    });

    it('should keep the role of the only message when the other groups render empty', async () => {
      const history = createPromptComponent({
        key: 'history',
        schema: z.object({ history: z.string().optional() }),
        template: ({ input }) => input.history ?? '',
      });
      const composition = createPromptComposition({
        id: 'a',
        components: [
          { role: 'system', components: [instructions, note] },
          { role: 'user', components: [history] },
        ],
      });

      expect(await preview(composition)).toBe('--- system ---\nBe brief.\nA note.\n');
    });

    it('should write only the text without role groups', async () => {
      const composition = createPromptComposition({ id: 'a', components: [instructions, note] });

      expect(await preview(composition)).toBe('Be brief.\nA note.\n');
    });
  });

  describe('context', () => {
    const language = createPromptComponent({
      key: 'language',
      contextSchema: z.object({
        language: z.string(),
        plan: z.string().default('free'),
        tone: z.string().optional(),
      }),
      template: ({ context }) => `Answer in ${context.language}.`,
    });
    const composition = createPromptComposition({ id: 'a', components: [language] });

    it('should build every fixture with the context of the entry', async () => {
      const stats = await generatePreviews(
        registryOf({ composition, context: { language: 'Spanish' } }),
        { outdir },
      );

      expect(stats).toEqual({ totalBuilds: 1, totalWarnings: 0, totalFailed: 0 });
      expect(await read('a_placeholder.txt')).toBe(
        '---\nComposition ID: a\nFixture: placeholder (complete - no required fields)\n' +
          'Context Fields:\n  ✓ language (required)\n  ○ plan (optional) → not provided\n  ○ tone (optional) → not provided\n---\n' +
          'Answer in Spanish.\n',
      );
    });

    it('should use placeholders and warn when the context has missing fields', async () => {
      const stats = await generatePreviews(registryOf(composition), { outdir, metadata: false });

      expect(stats).toEqual({ totalBuilds: 1, totalWarnings: 1, totalFailed: 0 });
      expect(await read('a_placeholder.txt')).toBe('Answer in {{language}}.\n');
      expect(mockLogger.warnDetail).toHaveBeenCalledWith(
        'missing context: language (add it to the registry entry)',
      );
    });

    it('should fail when a rule rejects a complete fixture, also without the context', async () => {
      const route = createPromptComposition({
        id: 'a',
        components: [
          language,
          createPromptComponent({
            key: 'route',
            schema: z.object({ from: z.string(), to: z.string() }),
            template: '{{from}} {{to}}',
          }),
        ],
        augmentSchema: (schema) => schema.refine(({ from, to }) => from !== to),
      });

      const stats = await generatePreviews(
        registryOf({ composition: route, fixtures: { same: { from: 'x', to: 'x' } } }),
        { outdir },
      );

      expect(stats).toEqual({ totalBuilds: 0, totalWarnings: 0, totalFailed: 1 });
    });

    it('should fail when a rule throws with a complete fixture, also without the context', async () => {
      const link = createPromptComposition({
        id: 'a',
        components: [
          language,
          createPromptComponent({
            key: 'link',
            schema: z.object({ url: z.string() }),
            template: '{{url}}',
          }),
        ],
        augmentSchema: (schema) => schema.refine(({ url }) => new URL(url).port === ''),
      });

      const stats = await generatePreviews(
        registryOf({ composition: link, fixtures: { bad: { url: 'not a url' } } }),
        { outdir, metadata: false },
      );

      expect(stats).toEqual({ totalBuilds: 0, totalWarnings: 0, totalFailed: 1 });
      expect(await read('a_bad.txt')).toContain('Preview failed');
    });

    it.each([
      ['code, zip', {}],
      ['code', { zip: '12345' }],
    ])('should name the context fields that no placeholder fits: %s', async (fields, context) => {
      const code = createPromptComposition({
        id: 'a',
        components: [
          createPromptComponent({
            key: 'code',
            contextSchema: z.object({
              code: z.string().regex(/^[A-Z]{3}-[0-9]{4}$/),
              zip: z.string().regex(/^[0-9]{5}$/),
            }),
            template: ({ context: values }) => `${values.code} ${values.zip}`,
          }),
        ],
      });

      await generatePreviews(registryOf({ composition: code, context }), { outdir });

      expect(mockLogger.warn).toHaveBeenCalledWith(
        expect.stringContaining(`(add to the context: ${fields})`),
      );
      expect(await read('a_placeholder.txt')).toContain('- context.code: ');
    });

    it('should fail when a context value is invalid', async () => {
      const stats = await generatePreviews(registryOf({ composition, context: { language: 5 } }), {
        outdir,
      });

      expect(stats).toEqual({ totalBuilds: 0, totalWarnings: 0, totalFailed: 1 });
    });

    it('should list every missing context field in the warning', async () => {
      const composition = createPromptComposition({
        id: 'a',
        components: [
          createPromptComponent({
            key: 'k',
            contextSchema: z.object({ language: z.string(), plan: z.string() }),
            template: ({ context }) => `${context.language} ${context.plan}`,
          }),
        ],
      });

      await generatePreviews(registryOf(composition), { outdir });

      expect(mockLogger.warnDetail.mock.calls).toEqual([
        ['missing context: language, plan (add it to the registry entry)'],
      ]);
    });
  });
});
