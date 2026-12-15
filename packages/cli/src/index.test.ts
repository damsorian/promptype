import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const entryPoint = fileURLToPath(new URL('./index.ts', import.meta.url));

function runCli(...args: string[]): { status: number | null; stderr: string } {
  return spawnSync(process.execPath, ['--import', 'tsx', entryPoint, ...args], {
    encoding: 'utf-8',
  });
}

describe('promptype build', () => {
  it.each([
    ['--outdir', ''],
    ['--fixture', ' '],
    ['--config', ''],
  ])('should reject an empty %s', (...args) => {
    const { status, stderr } = runCli('build', ...args);

    expect(status).toBe(1);
    expect(stderr).toContain('It cannot be empty');
  });

  it('should reject an empty composition id', () => {
    const { status, stderr } = runCli('build', '');

    expect(status).toBe(1);
    expect(stderr).toContain('It cannot be empty');
  });

  it('should exit with code 1 and no stack when the config does not exist', () => {
    const { status, stderr } = runCli('build', '--config', 'missing.config.ts');

    expect(status).toBe(1);
    expect(stderr).toContain('Config file not found');
    expect(stderr).not.toContain('    at ');
  });
});
