import { mkdir, readdir, rm, unlink, writeFile } from 'node:fs/promises';
import { generatePreviews } from './preview-generator';
import { logger } from '../logger/index.js';
import { z } from 'zod';
import type { Mocked, MockedFunction } from 'vitest';

vi.mock('node:fs/promises');
vi.mock('../logger/index.js');

const mockMkdir = mkdir as MockedFunction<typeof mkdir>;
const mockReaddir = readdir as MockedFunction<typeof readdir>;
const mockRm = rm as MockedFunction<typeof rm>;
const mockUnlink = unlink as MockedFunction<typeof unlink>;
const mockWriteFile = writeFile as MockedFunction<typeof writeFile>;
const mockLogger = logger as Mocked<typeof logger>;

function createFileDirent(name: string): { name: string; isFile: () => boolean } {
  return {
    name,
    isFile: () => true,
  };
}

function createEntry(id: string, fixtures: Record<string, Record<string, unknown>>) {
  return {
    composition: {
      id,
      schema: z.object({ field: z.string() }),
      build: vi.fn(() => ({ asString: () => 'content' })),
    },
    fixtures,
  };
}

function createNonFileDirent(name: string): { name: string; isFile: () => boolean } {
  return {
    name,
    isFile: () => false,
  };
}

describe('generatePreviews', () => {
  let mockRegistry: any;

  beforeEach(() => {
    vi.clearAllMocks();
    mockReaddir.mockResolvedValue([]);
    mockUnlink.mockResolvedValue(undefined);

    // Create mock registry with basic structure
    mockRegistry = {
      getCompositions: vi.fn(() => [
        {
          composition: {
            id: 'test-comp',
            schema: z.object({
              field1: z.string(),
              field2: z.string(),
            }),
            build: vi.fn((data) => ({
              asString: () => `Field1: ${data.field1}, Field2: ${data.field2}`,
            })),
          },
          fixtures: {
            complete: { field1: 'value1', field2: 'value2' },
            partial: { field1: 'value1' },
          },
        },
      ]),
    };
  });

  describe('basic functionality', () => {
    it('should create output directory', async () => {
      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockMkdir).toHaveBeenCalledWith(expect.stringContaining('.promptype/builds'), {
        recursive: true,
      });
    });

    it('should write preview files for each fixture', async () => {
      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockWriteFile).toHaveBeenCalledTimes(2);
      expect(stats.totalBuilds).toBe(2);
    });

    it('should write files with correct naming pattern', async () => {
      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockWriteFile).toHaveBeenCalledWith(
        expect.stringContaining('test-comp_complete.txt'),
        expect.any(String),
        { encoding: 'utf-8', flag: 'wx' },
      );
      expect(mockWriteFile).toHaveBeenCalledWith(
        expect.stringContaining('test-comp_partial.txt'),
        expect.any(String),
        { encoding: 'utf-8', flag: 'wx' },
      );
    });
  });

  describe('stale file cleanup', () => {
    it('should remove stale preview files by default', async () => {
      mockReaddir.mockResolvedValue([
        createFileDirent('test-comp_old-fixture.txt'),
        createFileDirent('unrelated-file.txt'),
      ] as any);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockUnlink).toHaveBeenCalledTimes(1);
      expect(mockUnlink).toHaveBeenCalledWith(expect.stringContaining('test-comp_old-fixture.txt'));
    });

    it('should not remove files when clean=false', async () => {
      mockReaddir.mockResolvedValue([createFileDirent('test-comp_old-fixture.txt')] as any);

      await generatePreviews(mockRegistry, {
        outdir: '.promptype/builds',
        clean: false,
      });

      expect(mockUnlink).not.toHaveBeenCalled();
    });

    it('should keep previews of other compositions that share the id prefix', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        createEntry('a', { main: { field: 'x' } }),
        createEntry('a_b', { main: { field: 'x' } }),
      ]);
      mockReaddir.mockResolvedValue([
        createFileDirent('a_old.txt'),
        createFileDirent('a_b_main.txt'),
      ] as any);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds', compositionId: 'a' });

      expect(mockUnlink).toHaveBeenCalledTimes(1);
      expect(mockUnlink).toHaveBeenCalledWith(expect.stringContaining('a_old.txt'));
    });

    it('should skip stale cleanup on fixture-filtered builds', async () => {
      mockReaddir.mockResolvedValue([createFileDirent('test-comp_partial.txt')] as any);

      await generatePreviews(mockRegistry, {
        outdir: '.promptype/builds',
        fixtureName: 'complete',
      });

      expect(mockUnlink).not.toHaveBeenCalled();
    });
  });

  describe('metadata generation', () => {
    it('should include metadata by default', async () => {
      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      const firstCall = mockWriteFile.mock.calls[0];
      const content = firstCall[1] as string;

      expect(content).toContain('---');
      expect(content).toContain('Composition ID: test-comp');
      expect(content).toContain('Fixture:');
    });

    it('should skip metadata when metadata=false', async () => {
      await generatePreviews(mockRegistry, { outdir: '.promptype/builds', metadata: false });

      const firstCall = mockWriteFile.mock.calls[0];
      const content = firstCall[1] as string;

      expect(content).not.toContain('---');
      expect(content).not.toContain('Composition ID');
    });

    it('should include optional fields in metadata', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'with-optional',
            schema: z.object({
              required: z.string(),
              optional: z.string().optional(),
            }),
            build: vi.fn((data) => ({
              asString: () => `Required: ${data.required}`,
            })),
          },
          fixtures: {
            partial: { required: 'value' }, // optional field not provided
          },
        },
      ]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      const content = mockWriteFile.mock.calls[0][1] as string;

      expect(content).toContain('✓ required (required)');
      expect(content).toContain('○ optional (optional)');
      expect(content).toContain('→ not provided');
    });

    it('should inject placeholders for missing required fields', async () => {
      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      const partialContent = mockWriteFile.mock.calls[1]?.[1] as string;
      expect(partialContent).toContain('Field2: {{field2}}');
    });

    it('should show provided optional fields', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'with-provided-optional',
            schema: z.object({
              name: z.string(),
              description: z.string().optional(),
            }),
            build: vi.fn((data) => ({
              asString: () => `Name: ${data.name}, Desc: ${data.description}`,
            })),
          },
          fixtures: {
            complete: { name: 'John', description: 'A developer' }, // optional field IS provided
          },
        },
      ]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      const content = mockWriteFile.mock.calls[0][1] as string;

      expect(content).toContain('✓ name (required)');
      expect(content).toContain('✓ description (optional)');
      expect(content).not.toContain('→ not provided');
    });

    it('should handle composition with empty schema', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'no-schema',
            schema: z.object({}), // Empty schema - no fields
            build: vi.fn(() => ({
              asString: () => 'Static content',
            })),
          },
          fixtures: {
            empty: {},
          },
        },
      ]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      const content = mockWriteFile.mock.calls[0][1] as string;

      expect(content).toContain('Composition ID: no-schema');
      expect(content).toContain('Fixture: empty');
      expect(content).not.toContain('Schema Fields:'); // No fields section
    });
  });

  describe('filtering', () => {
    it('should filter by composition ID', async () => {
      const stats = await generatePreviews(mockRegistry, {
        outdir: '.promptype/builds',
        compositionId: 'test-comp',
      });

      expect(stats.totalBuilds).toBe(2);
    });

    it('should reject an unknown composition ID without touching the output directory', async () => {
      await expect(
        generatePreviews(mockRegistry, {
          outdir: '.promptype/builds',
          compositionId: 'non-existent',
        }),
      ).rejects.toThrow('Composition "non-existent" not found.\nAvailable compositions: test-comp');
      expect(mockMkdir).not.toHaveBeenCalled();
    });

    it('should combine the composition and fixture filters', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        createEntry('a', { main: { field: 'x' } }),
        createEntry('b', { main: { field: 'x' }, other: { field: 'x' } }),
      ]);
      const options = { outdir: '.promptype/builds', fixtureName: 'other' };

      const stats = await generatePreviews(mockRegistry, { ...options, compositionId: 'b' });

      expect(stats.totalBuilds).toBe(1);
      await expect(
        generatePreviews(mockRegistry, { ...options, compositionId: 'a' }),
      ).rejects.toThrow('Fixture "other" not found in composition "a".');
    });

    it('should reject an unknown fixture name', async () => {
      await expect(
        generatePreviews(mockRegistry, { outdir: '.promptype/builds', fixtureName: 'missing' }),
      ).rejects.toThrow('Fixture "missing" not found.\nAvailable fixtures: complete, partial');
    });

    it('should filter by fixture name', async () => {
      const stats = await generatePreviews(mockRegistry, {
        outdir: '.promptype/builds',
        fixtureName: 'complete',
      });

      expect(stats.totalBuilds).toBe(1);
      expect(mockWriteFile).toHaveBeenCalledTimes(1);
    });
  });

  describe('warnings', () => {
    it('should warn for partial fixtures', async () => {
      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockLogger.warnDetail).toHaveBeenCalledWith(
        expect.stringContaining('partial fixture'),
      );
      expect(stats.totalWarnings).toBeGreaterThan(0);
    });

    it('should generate placeholder preview when no fixtures exist', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'empty-comp',
            schema: z.object({
              field1: z.string(),
              field2: z.string(),
            }),
            build: vi.fn(() => ({
              asString: () => `Field1: {{field1}}, Field2: {{field2}}`,
            })),
          },
          fixtures: {},
        },
      ]);

      const stats = await generatePreviews(mockRegistry, {
        outdir: '.promptype/builds',
      });

      // Should generate one preview with "placeholder" fixture name
      expect(stats.totalBuilds).toBe(1);
      expect(mockWriteFile).toHaveBeenCalledWith(
        expect.stringContaining('empty-comp_placeholder.txt'),
        expect.any(String),
        { encoding: 'utf-8', flag: 'wx' },
      );
    });

    it('should generate placeholder preview when fixtures is undefined', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'no-fixtures',
            schema: z.object({
              name: z.string(),
            }),
            build: vi.fn(() => ({
              asString: () => `Name: {{name}}`,
            })),
          },
          fixtures: undefined,
        },
      ]);

      const stats = await generatePreviews(mockRegistry, {
        outdir: '.promptype/builds',
      });

      expect(stats.totalBuilds).toBe(1);
      expect(mockWriteFile).toHaveBeenCalledWith(
        expect.stringContaining('no-fixtures_placeholder.txt'),
        expect.any(String),
        { encoding: 'utf-8', flag: 'wx' },
      );
    });
  });

  describe('preview file names', () => {
    it.each(['../x', 'a/b', 'a\\b', 'a:b', 'a\nb', 'a\u202eb', 'a\u2028b', 'a\ud800', ' ', ''])(
      'should reject the fixture name %j',
      async (name) => {
        mockRegistry.getCompositions.mockReturnValue([
          createEntry('a', { [name]: { field: 'x' } }),
        ]);

        await expect(
          generatePreviews(mockRegistry, { outdir: '.promptype/builds' }),
        ).rejects.toThrow(/Invalid fixture name/);
        expect(mockMkdir).not.toHaveBeenCalled();
        expect(mockUnlink).not.toHaveBeenCalled();
        expect(mockWriteFile).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['a', 'b_c', 'a_b', 'c'],
      ['a', 'Main', 'a', 'main'],
      ['a', '\u00e9', 'a', 'e\u0301'],
    ])('should reject %s/%s and %s/%s sharing a file', async (id1, name1, id2, name2) => {
      mockRegistry.getCompositions.mockReturnValue(
        id1 === id2
          ? [createEntry(id1, { [name1]: { field: 'x' }, [name2]: { field: 'x' } })]
          : [
              createEntry(id1, { [name1]: { field: 'x' } }),
              createEntry(id2, { [name2]: { field: 'x' } }),
            ],
      );

      await expect(generatePreviews(mockRegistry, { outdir: '.promptype/builds' })).rejects.toThrow(
        /write the same preview file/,
      );
      expect(mockMkdir).not.toHaveBeenCalled();
      expect(mockUnlink).not.toHaveBeenCalled();
      expect(mockWriteFile).not.toHaveBeenCalled();
    });

    it('should end previews with exactly one newline', async () => {
      const entry = createEntry('a', { main: { field: 'x' } });
      mockRegistry.getCompositions.mockReturnValue([entry]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds', metadata: false });
      entry.composition.build.mockReturnValue({ asString: () => 'content\n' });
      await generatePreviews(mockRegistry, { outdir: '.promptype/builds', metadata: false });

      expect(mockWriteFile.mock.calls.map((call) => call[1])).toEqual(['content\n', 'content\n']);
    });
  });

  describe('error handling', () => {
    it('should replace an existing preview instead of writing through it', async () => {
      await generatePreviews(mockRegistry, {
        outdir: '.promptype/builds',
        fixtureName: 'complete',
      });

      expect(mockRm).toHaveBeenCalledWith(expect.stringContaining('test-comp_complete.txt'), {
        force: true,
      });
      expect(mockRm.mock.invocationCallOrder[0]).toBeLessThan(
        mockWriteFile.mock.invocationCallOrder[0] ?? 0,
      );
    });

    it('should not count a warning for a preview that was not written', async () => {
      mockWriteFile.mockRejectedValueOnce(new Error('Write failed'));

      const stats = await generatePreviews(mockRegistry, {
        outdir: '.promptype/builds',
        fixtureName: 'partial',
      });

      expect(stats).toEqual({ totalBuilds: 0, totalWarnings: 0, totalFailed: 1 });
    });

    it('should strip control characters from the reason in the preview', async () => {
      const entry = createEntry('a', { main: { field: 'x' } });
      entry.composition.build.mockImplementation(() => {
        throw new Error('bad \u001b[2Jkey');
      });
      mockRegistry.getCompositions.mockReturnValue([entry]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockWriteFile.mock.calls[0]?.[1]).toContain('Reason: bad [2Jkey');
    });

    it('should continue on error and log failure', async () => {
      mockWriteFile.mockRejectedValueOnce(new Error('Write failed'));

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockLogger.error).toHaveBeenCalled();
      expect(stats.totalBuilds).toBe(1); // Only the second one succeeded
      expect(stats.totalFailed).toBe(1);
    });

    it('should handle build errors gracefully', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'failing',
            schema: z.object({ required: z.string() }),
            build: vi.fn(() => {
              throw new Error('Build failed');
            }),
          },
          fixtures: {
            bad: {},
          },
        },
      ]);

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockLogger.warn).toHaveBeenCalledWith(
        expect.stringContaining('using fallback preview'),
      );
      expect(stats.totalBuilds).toBe(1);
      expect(mockWriteFile).toHaveBeenCalledTimes(1);
      const content = mockWriteFile.mock.calls[0]?.[1] as string;
      expect(content).toContain('[Promptype] Preview generated with placeholder fallback.');
      expect(content).toContain('{{required}}');
    });
  });

  describe('logging', () => {
    it('should log success messages by default', async () => {
      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockLogger.success).toHaveBeenCalled();
    });

    it('should log fixture warnings as indented details', async () => {
      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockLogger.warnDetail).toHaveBeenCalledWith(
        expect.stringContaining('partial fixture (missing: field2)'),
      );
      expect(mockLogger.warn).not.toHaveBeenCalledWith(
        expect.stringContaining('test-comp/partial'),
      );
    });
  });

  describe('edge cases - null and undefined values', () => {
    it('should handle fixture with null values', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'with-null',
            schema: z.object({
              field1: z.string(),
              field2: z.string().nullable(),
            }),
            build: vi.fn((data) => ({
              asString: () => `Field1: ${data.field1}, Field2: ${data.field2}`,
            })),
          },
          fixtures: {
            test: { field1: 'value', field2: null },
          },
        },
      ]);

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(stats.totalBuilds).toBe(1);
      expect(mockWriteFile).toHaveBeenCalled();
    });

    it('should handle fixture with undefined values', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'with-undefined',
            schema: z.object({
              field1: z.string(),
              field2: z.string().optional(),
            }),
            build: vi.fn((data) => ({
              asString: () => `Field1: ${data.field1}`,
            })),
          },
          fixtures: {
            test: { field1: 'value', field2: undefined },
          },
        },
      ]);

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(stats.totalBuilds).toBe(1);
      expect(mockWriteFile.mock.calls[0]?.[1]).toContain('field2 (optional) → not provided');
    });
  });

  describe('edge cases - complex schemas', () => {
    it('should handle schema with nested objects', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'nested-schema',
            schema: z.object({
              simple: z.string(),
              nested: z.object({
                inner: z.string(),
              }),
            }),
            build: vi.fn((data) => ({
              asString: () => `Simple: ${data.simple}, Inner: ${data.nested.inner}`,
            })),
          },
          fixtures: {
            test: {
              simple: 'value',
              nested: { inner: 'nested value' },
            },
          },
        },
      ]);

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(stats.totalBuilds).toBe(1);
      const content = mockWriteFile.mock.calls[0][1] as string;
      expect(content).toContain('✓ simple (required)');
      expect(content).toContain('✓ nested (required)');
    });

    it('should handle schema with array fields', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'array-schema',
            schema: z.object({
              name: z.string(),
              tags: z.array(z.string()),
            }),
            build: vi.fn((data) => ({
              asString: () => `Name: ${data.name}, Tags: ${data.tags.join(', ')}`,
            })),
          },
          fixtures: {
            test: {
              name: 'Test',
              tags: ['tag1', 'tag2'],
            },
          },
        },
      ]);

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(stats.totalBuilds).toBe(1);
      const content = mockWriteFile.mock.calls[0][1] as string;
      expect(content).toContain('✓ name (required)');
      expect(content).toContain('✓ tags (required)');
    });
  });

  describe('edge cases - rendered content', () => {
    it('should handle empty rendered content', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'empty-render',
            schema: z.object({ field: z.string() }),
            build: vi.fn(() => ({
              asString: () => '',
            })),
          },
          fixtures: {
            test: { field: 'value' },
          },
        },
      ]);

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(stats.totalBuilds).toBe(1);
      expect(mockWriteFile).toHaveBeenCalled();
      const content = mockWriteFile.mock.calls[0][1] as string;
      // Empty content should still have metadata header
      expect(content).toContain('---');
      expect(content).toContain('Composition ID: empty-render');
      expect(content).not.toContain('placeholder fallback');
      expect(stats.totalFailed).toBe(0);
    });
  });

  describe('edge cases - special characters in names', () => {
    it('should handle composition ID with special characters', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'comp-with-special@chars!',
            schema: z.object({ field: z.string() }),
            build: vi.fn(() => ({
              asString: () => 'test content',
            })),
          },
          fixtures: {
            test: { field: 'value' },
          },
        },
      ]);

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(stats.totalBuilds).toBe(1);
      // File should be created with the special chars in filename
      expect(mockWriteFile).toHaveBeenCalledWith(
        expect.stringContaining('comp-with-special@chars!_test.txt'),
        expect.any(String),
        { encoding: 'utf-8', flag: 'wx' },
      );
    });

    it('should handle fixture name with special characters', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'normal-comp',
            schema: z.object({ field: z.string() }),
            build: vi.fn(() => ({
              asString: () => 'test content',
            })),
          },
          fixtures: {
            'fixture-with-special!@#': { field: 'value' },
          },
        },
      ]);

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(stats.totalBuilds).toBe(1);
      expect(mockWriteFile).toHaveBeenCalledWith(
        expect.stringContaining('normal-comp_fixture-with-special!@#.txt'),
        expect.any(String),
        { encoding: 'utf-8', flag: 'wx' },
      );
    });

    it('should handle multiple compositions with same fixture name', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'comp-1',
            schema: z.object({ field: z.string() }),
            build: vi.fn(() => ({
              asString: () => 'content 1',
            })),
          },
          fixtures: {
            common: { field: 'value1' },
          },
        },
        {
          composition: {
            id: 'comp-2',
            schema: z.object({ field: z.string() }),
            build: vi.fn(() => ({
              asString: () => 'content 2',
            })),
          },
          fixtures: {
            common: { field: 'value2' },
          },
        },
      ]);

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(stats.totalBuilds).toBe(2);
      // Should create different files: comp-1_common.txt and comp-2_common.txt
      expect(mockWriteFile).toHaveBeenCalledWith(
        expect.stringContaining('comp-1_common.txt'),
        expect.any(String),
        { encoding: 'utf-8', flag: 'wx' },
      );
      expect(mockWriteFile).toHaveBeenCalledWith(
        expect.stringContaining('comp-2_common.txt'),
        expect.any(String),
        { encoding: 'utf-8', flag: 'wx' },
      );
    });
  });

  describe('coverage branches', () => {
    it('should log stale cleanup info with singular and skip non-file entries', async () => {
      mockReaddir.mockResolvedValue([
        createFileDirent('test-comp_stale.txt'),
        createFileDirent('test-comp_stale.md'),
        createNonFileDirent('test-comp_dir'),
      ] as any);

      await generatePreviews(mockRegistry, {
        outdir: '.promptype/builds',
      });

      expect(mockUnlink).toHaveBeenCalledTimes(1);
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Removed 1 stale preview'),
      );
    });

    it('should log stale cleanup info with plural', async () => {
      mockReaddir.mockResolvedValue([
        createFileDirent('test-comp_old-one.txt'),
        createFileDirent('test-comp_old-two.txt'),
      ] as any);

      await generatePreviews(mockRegistry, {
        outdir: '.promptype/builds',
      });

      expect(mockUnlink).toHaveBeenCalledTimes(2);
      expect(mockLogger.info).toHaveBeenCalledWith(
        expect.stringContaining('Removed 2 stale previews'),
      );
    });

    it('should build array and object placeholders for missing complex fields', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'complex-placeholder',
            schema: z.object({
              trigger: z.string(),
              tags: z.array(z.string()),
              profile: z.object({
                name: z.string(),
                nickname: z.string().optional(),
              }),
            }),
            build: vi.fn(() => {
              throw new Error('force fallback');
            }),
          },
          fixtures: {
            partial: { trigger: 'ok' },
          },
        },
      ]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      const content = mockWriteFile.mock.calls[0]?.[1] as string;
      expect(content).toContain('- tags: ["{{tags}}"]');
      expect(content).toContain('- profile: {"name":"{{profile.name}}"}');
    });

    it('should use schema options and literal values for missing placeholders', async () => {
      const buildSpy = vi.fn(() => {
        throw new Error('force fallback');
      });

      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'enum-literal-partial',
            schema: z.object({
              trigger: z.string(),
              mode: z.enum(['safe', 'fast']),
              kind: z.literal('audit'),
            }),
            build: buildSpy,
          },
          fixtures: {
            partial: { trigger: 'ok' },
          },
        },
      ]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(buildSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          mode: 'safe',
          kind: 'audit',
        }),
      );
    });

    it('should fallback to text placeholder when all candidates fail', async () => {
      const alwaysFalseField = {
        isOptional: () => false,
        safeParse: () => ({ success: false }),
      };
      const alwaysTrueField = {
        isOptional: () => false,
        safeParse: () => ({ success: true }),
      };
      const buildSpy = vi.fn(() => {
        throw new Error('force fallback');
      });

      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'fallback-placeholder',
            schema: {
              shape: {
                trigger: alwaysTrueField,
                reject: alwaysFalseField,
              },
            },
            build: buildSpy,
          },
          fixtures: {
            partial: { trigger: 'ok' },
          },
        },
      ]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(buildSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          reject: '{{reject}}',
        }),
      );
    });

    it('should log complete fixture build errors through logger.error', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'complete-error',
            schema: z.object({
              role: z.string(),
            }),
            build: vi.fn(() => {
              throw new Error('complete failed');
            }),
          },
          fixtures: {
            main: { role: 'assistant' },
          },
        },
      ]);

      const stats = await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(mockLogger.error).toHaveBeenCalledWith(
        expect.stringContaining('Failed to generate preview for complete-error/main'),
        expect.any(Error),
      );
      expect(stats).toEqual({ totalBuilds: 0, totalWarnings: 0, totalFailed: 1 });
      expect(mockLogger.success).not.toHaveBeenCalled();
      // The fallback preview replaces the old one, so the failure is visible in the file too
      expect(mockWriteFile.mock.calls[0]?.[1]).toMatch(/Preview failed.*\nReason: complete failed/);
    });

    it('should evaluate hasPlaceholder false branch for non-string values', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'number-placeholder',
            schema: z.object({
              trigger: z.string(),
              count: z.number(),
            }),
            build: vi.fn(() => {
              throw new Error('force fallback');
            }),
          },
          fixtures: {
            partial: { trigger: 'ok' },
          },
        },
      ]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      const content = mockWriteFile.mock.calls[0]?.[1] as string;
      expect(content).not.toContain('- count:');
    });

    it('should handle non-Error throw values in build fallback', async () => {
      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'non-error-throw',
            schema: z.object({
              required: z.string(),
            }),
            build: vi.fn(() => {
              // eslint-disable-next-line @typescript-eslint/only-throw-error -- intentional for branch coverage
              throw 'non-error-thrown';
            }),
          },
          fixtures: {
            partial: {},
          },
        },
      ]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      const content = mockWriteFile.mock.calls[0]?.[1] as string;
      expect(content).toContain('Reason: non-error-thrown');
    });

    it('should handle undefined child schemas inside object placeholder generation', async () => {
      const buildSpy = vi.fn(() => {
        throw new Error('force fallback');
      });

      mockRegistry.getCompositions.mockReturnValue([
        {
          composition: {
            id: 'undefined-child-schema',
            schema: {
              shape: {
                trigger: {
                  isOptional: () => false,
                  safeParse: () => ({ success: true }),
                },
                payload: {
                  isOptional: () => false,
                  shape: {
                    child: undefined,
                  },
                  safeParse: (value: unknown) => ({
                    success: typeof value === 'object' && value !== null && !Array.isArray(value),
                  }),
                },
              },
            },
            build: buildSpy,
          },
          fixtures: {
            partial: { trigger: 'ok' },
          },
        },
      ]);

      await generatePreviews(mockRegistry, { outdir: '.promptype/builds' });

      expect(buildSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          payload: { child: '{{payload.child}}' },
        }),
      );
    });
  });
});
