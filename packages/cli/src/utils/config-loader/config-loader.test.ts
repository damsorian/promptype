import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadConfig } from './config-loader';

async function createTempConfig(contents: string): Promise<{ dir: string; file: string }> {
  const dir = await mkdtemp(join(tmpdir(), 'promptype-cli-config-'));
  const file = join(dir, 'promptype.config.mjs');
  await writeFile(file, contents, 'utf-8');
  return { dir, file };
}

describe('loadConfig', () => {
  it('should throw error when config file does not exist', async () => {
    const missingPath = join(tmpdir(), `promptype-missing-${Date.now()}.mjs`);

    await expect(loadConfig(missingPath)).rejects.toThrow('Config file not found');
    await expect(loadConfig(missingPath)).rejects.toThrow('Create a promptype.config.ts');
  });

  it('should load config when module exports default with getCompositions', async () => {
    const { dir, file } = await createTempConfig(
      'export default { getCompositions() { return []; } };',
    );

    try {
      const config = await loadConfig(file);
      expect(typeof config.getCompositions).toBe('function');
      expect(config.getCompositions()).toEqual([]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('should load default promptype.config.ts path when configPath is omitted', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'promptype-cli-default-config-'));
    const file = join(dir, 'promptype.config.ts');
    const originalCwd = process.cwd();

    await writeFile(file, 'export default { getCompositions() { return []; } };', 'utf-8');

    try {
      process.chdir(dir);
      const config = await loadConfig();
      expect(typeof config.getCompositions).toBe('function');
    } finally {
      process.chdir(originalCwd);
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('should wrap error when default export is missing', async () => {
    const { dir, file } = await createTempConfig('export const value = 1;');

    try {
      await expect(loadConfig(file)).rejects.toThrow('Failed to load config file');
      await expect(loadConfig(file)).rejects.toThrow('Default export must have a value');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('should wrap error when default export is not a Promptype instance', async () => {
    const { dir, file } = await createTempConfig('export default { value: 1 };');

    try {
      await expect(loadConfig(file)).rejects.toThrow('Failed to load config file');
      await expect(loadConfig(file)).rejects.toThrow('Default export must be a Promptype instance');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('should reject a directory', async () => {
    await expect(loadConfig(tmpdir())).rejects.toThrow('Config file not found');
  });

  it('should keep the original error and its stack', async () => {
    const { dir, file } = await createTempConfig('throw new Error("runtime exploded");');

    try {
      const error = await loadConfig(file).catch((reason: unknown) => reason as Error);

      expect(error).toBeInstanceOf(Error);
      const { cause, stack } = error as Error;
      expect((cause as Error).message).toBe('runtime exploded');
      expect(stack).toBe((cause as Error).stack);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('should wrap runtime module errors that are Error instances', async () => {
    const { dir, file } = await createTempConfig('throw new Error("runtime exploded");');

    try {
      await expect(loadConfig(file)).rejects.toThrow('Failed to load config file');
      await expect(loadConfig(file)).rejects.toThrow('Error: runtime exploded');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('should wrap runtime module errors that are not Error instances', async () => {
    const { dir, file } = await createTempConfig("throw 'runtime-string-error';");

    try {
      await expect(loadConfig(file)).rejects.toThrow('Failed to load config file');
      await expect(loadConfig(file)).rejects.toThrow('Error: runtime-string-error');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
