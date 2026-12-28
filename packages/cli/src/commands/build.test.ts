import path from 'node:path';
import { buildCommand } from './build';
import { loadConfig } from '../utils/config-loader/index.js';
import { generatePreviews } from '../utils/preview-generator/index.js';
import { logger } from '../utils/logger/index.js';
import type { Promptype } from 'promptype';
import type { Mocked, MockedFunction, MockInstance } from 'vitest';

vi.mock('../utils/config-loader/index.js');
vi.mock('../utils/preview-generator/index.js');
vi.mock('../utils/logger/index.js');

const mockLoadConfig = loadConfig as MockedFunction<typeof loadConfig>;
const mockGeneratePreviews = generatePreviews as MockedFunction<typeof generatePreviews>;
const mockLogger = logger as Mocked<typeof logger>;

describe('buildCommand', () => {
  let mockRegistry: Promptype;
  let processExitSpy: MockInstance;

  beforeEach(() => {
    vi.resetAllMocks();

    mockRegistry = {
      getCompositions: vi.fn().mockReturnValue([]),
    } as unknown as Promptype;

    mockLoadConfig.mockResolvedValue(mockRegistry);
    mockGeneratePreviews.mockResolvedValue({ totalBuilds: 5, totalWarnings: 0, totalFailed: 0 });

    // Mock process.exit
    processExitSpy = vi.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`process.exit: ${code}`);
    });
  });

  afterEach(() => {
    processExitSpy.mockRestore();
    vi.unstubAllEnvs();
  });

  describe('basic functionality', () => {
    it('should load config and generate previews', async () => {
      await buildCommand();

      expect(mockLoadConfig).toHaveBeenCalledWith(undefined);
      expect(mockGeneratePreviews).toHaveBeenCalledWith(mockRegistry, {
        outdir: '.promptype/builds',
        compositionId: undefined,
        fixtureName: undefined,
      });
    });

    it('should use custom output directory', async () => {
      await buildCommand(undefined, { outdir: './custom/output' });

      expect(mockGeneratePreviews).toHaveBeenCalledWith(mockRegistry, {
        outdir: './custom/output',
        compositionId: undefined,
        fixtureName: undefined,
      });
    });

    it('should filter by composition ID', async () => {
      await buildCommand('test-composition', { outdir: '.promptype/builds' });

      expect(mockGeneratePreviews).toHaveBeenCalledWith(mockRegistry, {
        outdir: '.promptype/builds',
        compositionId: 'test-composition',
        fixtureName: undefined,
      });
    });

    it('should filter by fixture name', async () => {
      await buildCommand(undefined, { outdir: '.promptype/builds', fixture: 'test-fixture' });

      expect(mockGeneratePreviews).toHaveBeenCalledWith(mockRegistry, {
        outdir: '.promptype/builds',
        fixture: 'test-fixture',
        compositionId: undefined,
        fixtureName: 'test-fixture',
      });
    });
  });

  describe('logging', () => {
    it('should log config loading by default', async () => {
      await buildCommand(undefined, { outdir: '.promptype/builds' });

      expect(mockLogger.step).toHaveBeenCalledWith('Loading config');
      expect(mockLogger.success).toHaveBeenCalledWith('Config loaded from promptype.config.ts');
    });

    it('should show custom config path in success message', async () => {
      await buildCommand(undefined, {
        outdir: '.promptype/builds',
        config: 'custom.config.ts',
      });

      expect(mockLogger.success).toHaveBeenCalledWith('Config loaded from custom.config.ts');
    });
  });

  describe('success reporting', () => {
    it('should report successful build with correct count', async () => {
      mockGeneratePreviews.mockResolvedValue({ totalBuilds: 5, totalWarnings: 0, totalFailed: 0 });

      await buildCommand();

      expect(mockLogger.success).toHaveBeenCalledWith(
        expect.stringMatching(/^Generated 5 previews in /),
      );
    });

    it('should use singular form for single preview', async () => {
      mockGeneratePreviews.mockResolvedValue({ totalBuilds: 1, totalWarnings: 0, totalFailed: 0 });

      await buildCommand();

      expect(mockLogger.success).toHaveBeenCalledWith(
        expect.stringMatching(/^Generated 1 preview in /),
      );
    });

    it('should display dot when output path resolves to init cwd', async () => {
      vi.stubEnv('INIT_CWD', process.cwd());

      await buildCommand(undefined, { outdir: '.' });

      expect(mockLogger.success).toHaveBeenCalledWith(expect.stringContaining(' in .'));
    });

    it('should show the output directory relative to INIT_CWD, the directory npm was run from', async () => {
      vi.stubEnv('INIT_CWD', path.dirname(process.cwd()));

      await buildCommand(undefined, { outdir: './custom/path' });

      expect(mockLogger.success).toHaveBeenCalledWith(
        `Generated 5 previews in ${path.join(path.basename(process.cwd()), 'custom/path')}`,
      );
    });

    it('should show the output directory relative to the working directory without INIT_CWD', async () => {
      vi.stubEnv('INIT_CWD', undefined);

      await buildCommand(undefined, { outdir: './custom/path' });

      expect(mockLogger.success).toHaveBeenCalledWith(
        `Generated 5 previews in ${path.join('custom', 'path')}`,
      );
    });
  });

  describe('log block', () => {
    it('should log the banner, each step and the summary, in order', async () => {
      const lines: string[] = [];
      const record = (name: string) => (message?: string) => {
        lines.push(message === undefined ? name : `${name}: ${message}`);
      };
      vi.stubEnv('INIT_CWD', undefined);
      for (const name of ['banner', 'blank', 'separator', 'step', 'success', 'title'] as const) {
        mockLogger[name].mockImplementation(record(name));
      }

      await buildCommand(undefined, { outdir: 'out' });

      expect(lines).toEqual([
        'banner',
        'blank',
        'step: Loading config',
        'success: Config loaded from promptype.config.ts',
        'blank',
        'step: Generating previews',
        'blank',
        'title: Build Summary',
        'success: Generated 5 previews in out',
        'blank',
        'separator',
      ]);
    });

    it('should close the block with a blank line and a separator after a build', async () => {
      await buildCommand();

      expect(mockLogger.separator).toHaveBeenCalledTimes(1);
      expect(mockLogger.blank.mock.invocationCallOrder.at(-1)).toBeLessThan(
        mockLogger.separator.mock.invocationCallOrder[0] ?? 0,
      );
    });

    it('should close the block when the build fails', async () => {
      mockLoadConfig.mockRejectedValue(new Error('Config not found'));

      await expect(buildCommand()).rejects.toThrow('process.exit: 1');

      expect(mockLogger.separator).toHaveBeenCalledTimes(1);
    });
  });

  describe('warnings', () => {
    it('should report warnings for incomplete fixtures', async () => {
      mockGeneratePreviews.mockResolvedValue({ totalBuilds: 5, totalWarnings: 2, totalFailed: 0 });

      await buildCommand();

      expect(mockLogger.warn).toHaveBeenCalledWith(
        '2 files with incomplete fixtures - review before using',
      );
    });

    it('should use singular form for single warning', async () => {
      mockGeneratePreviews.mockResolvedValue({ totalBuilds: 3, totalWarnings: 1, totalFailed: 0 });

      await buildCommand();

      expect(mockLogger.warn).toHaveBeenCalledWith(
        '1 file with incomplete fixtures - review before using',
      );
    });

    it('should not show warning message when no warnings', async () => {
      mockGeneratePreviews.mockResolvedValue({ totalBuilds: 5, totalWarnings: 0, totalFailed: 0 });

      await buildCommand();

      expect(mockLogger.warn).not.toHaveBeenCalled();
    });
  });

  describe('error handling', () => {
    it('should handle config loading errors', async () => {
      const configError = new Error('Config not found');
      mockLoadConfig.mockRejectedValue(configError);

      await expect(buildCommand()).rejects.toThrow('process.exit: 1');

      expect(mockLogger.error).toHaveBeenCalledWith('Build failed:', configError);
      expect(processExitSpy).toHaveBeenCalledWith(1);
    });

    it('should handle preview generation errors', async () => {
      const generationError = new Error('Failed to write file');
      mockGeneratePreviews.mockRejectedValue(generationError);

      await expect(buildCommand()).rejects.toThrow('process.exit: 1');

      expect(mockLogger.error).toHaveBeenCalledWith('Build failed:', generationError);
      expect(processExitSpy).toHaveBeenCalledWith(1);
    });
  });

  describe('options passing', () => {
    it('should pass all options to generatePreviews', async () => {
      await buildCommand('comp-id', {
        outdir: './output',
        fixture: 'fixture-name',
        metadata: false,
        clean: false,
        config: 'custom.config.ts',
      });

      expect(mockGeneratePreviews).toHaveBeenCalledWith(mockRegistry, {
        outdir: './output',
        fixture: 'fixture-name',
        metadata: false,
        clean: false,
        config: 'custom.config.ts',
        compositionId: 'comp-id',
        fixtureName: 'fixture-name',
      });
    });

    it('should load custom config file', async () => {
      await buildCommand(undefined, {
        outdir: '.promptype/builds',
        config: 'apps/web/promptype.config.ts',
      });

      expect(mockLoadConfig).toHaveBeenCalledWith('apps/web/promptype.config.ts');
    });
  });

  describe('failed previews', () => {
    afterEach(() => {
      process.exitCode = undefined;
    });

    it('should set exit code 1 and keep the summary when some previews fail', async () => {
      mockGeneratePreviews.mockResolvedValue({ totalBuilds: 2, totalWarnings: 0, totalFailed: 1 });

      await buildCommand();

      expect(mockLogger.success).toHaveBeenCalledWith(
        expect.stringMatching(/^Generated 2 previews in /),
      );
      expect(mockLogger.error).toHaveBeenCalledWith('1 preview failed - see the errors above');
      expect(process.exitCode).toBe(1);
    });

    it('should not report generated previews when all fail', async () => {
      mockGeneratePreviews.mockResolvedValue({ totalBuilds: 0, totalWarnings: 0, totalFailed: 2 });

      await buildCommand();

      expect(mockLogger.success).not.toHaveBeenCalledWith(expect.stringContaining('Generated'));
      expect(mockLogger.error).toHaveBeenCalledWith('2 previews failed - see the errors above');
      expect(process.exitCode).toBe(1);
    });

    it('should leave the exit code untouched when nothing fails', async () => {
      await buildCommand();

      expect(process.exitCode).toBeUndefined();
    });
  });
});
