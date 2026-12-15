import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPromptComponent, createPromptComposition, Promptype } from 'promptype';
import { z } from 'zod';
import { generatePreviews } from './preview-generator';
import { logger } from '../logger/index.js';
import { UserError } from '../user-error/index.js';
import type { Mocked } from 'vitest';

vi.mock('../logger/index.js');

const mockLogger = logger as Mocked<typeof logger>;

const composition = createPromptComposition({
  id: 'invite',
  components: [
    createPromptComponent({
      key: 'guest',
      schema: z.object({ email: z.email(), tags: z.array(z.string()).min(2), age: z.number() }),
      template: 'Invite {{email}} ({{age}}): {{tags}}',
    }),
  ],
});

describe('generatePreviews with the core package', () => {
  let outdir: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    outdir = await mkdtemp(join(tmpdir(), 'promptype-cli-previews-'));
  });

  afterEach(async () => {
    await rm(outdir, { recursive: true, force: true });
  });

  function build(fixtures: Record<string, Record<string, unknown>>) {
    const registry = new Promptype({ compositions: [{ composition, fixtures }] });
    return generatePreviews(registry, { outdir, metadata: false });
  }

  it('should write complete and incomplete previews', async () => {
    const stats = await build({
      complete: { email: 'a@example.com', tags: ['x', 'y'], age: 5 },
      empty: {},
    });

    expect(stats).toEqual({ totalBuilds: 2, totalWarnings: 1, totalFailed: 0 });
    expect(await readdir(outdir)).toEqual(['invite_complete.txt', 'invite_empty.txt']);
    expect(await readFile(join(outdir, 'invite_complete.txt'), 'utf-8')).toBe(
      'Invite a@example.com (5): ["x","y"]\n',
    );
    expect(await readFile(join(outdir, 'invite_empty.txt'), 'utf-8')).toBe(
      'Invite user@example.com (0): ["{{tags}}","{{tags}}"]\n',
    );
  });

  it('should fail when an incomplete fixture has an invalid value', async () => {
    const stats = await build({ partial: { age: 'ten' } });

    expect(stats).toEqual({ totalBuilds: 0, totalWarnings: 0, totalFailed: 1 });
    expect(await readFile(join(outdir, 'invite_partial.txt'), 'utf-8')).toContain('Path: age');
  });

  it('should warn about fixture fields that are not in the schema', async () => {
    await build({ typo: { email: 'a@example.com', tags: ['x', 'y'], age: 5, nmae: 'x' } });

    expect(mockLogger.warnDetail).toHaveBeenCalledWith('fields not in the schema: nmae');
  });

  it('should name the fields that need a value in the fixture', async () => {
    const sku = createPromptComposition({
      id: 'sku',
      components: [
        createPromptComponent({
          key: 'sku',
          schema: z.object({ sku: z.string().regex(/^SKU-\d{4}$/) }),
          template: '{{sku}}',
        }),
      ],
    });

    await generatePreviews(new Promptype({ compositions: [sku] }), { outdir });

    expect(mockLogger.warn).toHaveBeenCalledWith(
      expect.stringContaining('(add to the fixture: sku)'),
    );
  });

  it('should keep building when a placeholder or a fixture has no JSON form', async () => {
    const circular: Record<string, unknown> = {};
    circular['self'] = circular;
    const total = createPromptComposition({
      id: 'total',
      components: [
        createPromptComponent({
          key: 'total',
          schema: z.object({ data: z.object({ a: z.string(), n: z.bigint() }), any: z.any() }),
          template: ({ input }) => JSON.stringify(input),
        }),
      ],
    });
    const registry = new Promptype({
      compositions: [{ composition: total, fixtures: { partial: { any: circular } } }, composition],
    });

    const stats = await generatePreviews(registry, { outdir, metadata: false });

    expect(stats).toEqual({ totalBuilds: 2, totalWarnings: 2, totalFailed: 0 });
    expect(await readFile(join(outdir, 'total_partial.txt'), 'utf-8')).toContain(
      '- data: {"a":"{{data.a}}","n":"0"}',
    );
  });

  it('should reject an empty registry and fixtures that are not objects', async () => {
    await expect(generatePreviews(new Promptype({ compositions: [] }), { outdir })).rejects.toThrow(
      'The registry has no compositions',
    );
    await expect(build({ broken: null as never })).rejects.toThrow(
      'Fixture "broken" of composition "invite" must be an object',
    );
  });

  it('should explain that the output directory cannot be created', async () => {
    const file = join(outdir, 'file');
    await writeFile(file, '');
    const registry = new Promptype({ compositions: [composition] });

    const result = generatePreviews(registry, { outdir: file });

    await expect(result).rejects.toThrow(UserError);
    await expect(result).rejects.toThrow(`Cannot create the output directory: ${file}`);
  });
});
