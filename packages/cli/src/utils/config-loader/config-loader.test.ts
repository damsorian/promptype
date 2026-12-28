import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from './config-loader';
import { UserError } from '../user-error/index.js';

const EMPTY_REGISTRY = 'export default { getCompositions() { return []; } };';

describe('loadConfig', () => {
  let dir: string;

  const createConfig = async (contents: string, name = 'promptype.config.mjs') => {
    const file = join(dir, name);
    await writeFile(file, contents, 'utf-8');
    return file;
  };

  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'promptype-cli-config-'));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('should load the default export when it has getCompositions', async () => {
    const file = await createConfig('export default { getCompositions() { return ["found"]; } };');

    const config = await loadConfig(file);

    expect(config.getCompositions()).toEqual(['found']);
  });

  it('should resolve a relative path against the working directory', async () => {
    await createConfig(EMPTY_REGISTRY, 'custom.config.mjs');
    const cwd = process.cwd();
    process.chdir(dir);

    try {
      await expect(loadConfig('custom.config.mjs')).resolves.toBeDefined();
    } finally {
      process.chdir(cwd);
    }
  });

  it('should load promptype.config.ts in the working directory by default', async () => {
    await createConfig(EMPTY_REGISTRY, 'promptype.config.ts');
    const cwd = process.cwd();
    process.chdir(dir);

    try {
      await expect(loadConfig()).resolves.toBeDefined();
    } finally {
      process.chdir(cwd);
    }
  });

  describe('files that cannot be used', () => {
    it.each([
      ['does not exist', 'missing.mjs'],
      ['is a directory', '.'],
    ])('should explain that the config %s', async (_name, relative) => {
      const error = await loadConfig(join(dir, relative)).catch((reason: unknown) => reason);

      expect(error).toBeInstanceOf(UserError);
      expect((error as Error).message).toBe(
        `Config file not found: ${join(dir, relative)}\n` +
          'Create a promptype.config.ts file or specify a custom path with --config.',
      );
    });

    it.each([
      ['has no default export', 'export const value = 1;', 'Default export must have a value.'],
      [
        'does not export a Promptype instance',
        'export default { value: 1 };',
        'Default export must be a Promptype instance.',
      ],
    ])('should explain that the config %s', async (_name, contents, reason) => {
      const file = await createConfig(contents);

      const error = await loadConfig(file).catch((thrown: unknown) => thrown);

      expect(error).toBeInstanceOf(UserError);
      expect((error as Error).message).toBe(
        `Failed to load config file: ${file}\nError: ${reason}\nExample: export default new Promptype({ ... })`,
      );
      expect((error as Error).cause).toBeInstanceOf(UserError);
    });
  });

  describe('errors thrown by the config', () => {
    it('should keep the original error as the cause, and its stack', async () => {
      const file = await createConfig('throw new Error("runtime exploded");');

      const error = (await loadConfig(file).catch((reason: unknown) => reason)) as Error;

      expect(error).not.toBeInstanceOf(UserError);
      expect(error.message).toBe(`Failed to load config file: ${file}\nError: runtime exploded`);
      expect((error.cause as Error).message).toBe('runtime exploded');
      expect(error.stack).toBe((error.cause as Error).stack);
    });

    it('should wrap a value that is not an Error', async () => {
      const file = await createConfig("throw 'runtime-string-error';");

      const error = (await loadConfig(file).catch((reason: unknown) => reason)) as Error;

      expect(error.message).toBe(
        `Failed to load config file: ${file}\nError: runtime-string-error`,
      );
      expect(error.cause).toBe('runtime-string-error');
      expect(error.stack).toContain('runtime-string-error');
    });

    it('should keep its own stack when the original error has none', async () => {
      const file = await createConfig(
        'const error = new Error("no stack"); delete error.stack; throw error;',
      );

      const error = (await loadConfig(file).catch((reason: unknown) => reason)) as Error;

      expect(error.stack).toContain('no stack');
    });
  });
});
