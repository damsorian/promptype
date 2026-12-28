import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { program } from 'commander';
import { buildCommand } from './commands/build.js';

// Only for the tests that run the entry point in this process; `run()` starts a new one
vi.mock('./commands/build.js');

const entryPoint = fileURLToPath(new URL('./index.ts', import.meta.url));
const coreEntry = import.meta.resolve('../../core/src/index.ts');
const zodEntry = import.meta.resolve('zod');
const packageVersion = (
  JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf-8')) as {
    version: string;
  }
).version;

function configWith(fixtures: string): string {
  return `import { createPromptComponent, createPromptComposition, Promptype } from '${coreEntry}';
import { z } from '${zodEntry}';

const a = createPromptComposition({
  id: 'a',
  components: [
    createPromptComponent({
      key: 'k',
      schema: z.object({ q: z.string(), n: z.number().optional() }),
      template: 'Q={{q}}',
    }),
  ],
});

export default new Promptype({ compositions: [{ composition: a, fixtures: ${fixtures} }] });
`;
}

describe('promptype CLI', () => {
  let dir: string;

  function run(...args: string[]) {
    return spawnSync(
      process.execPath,
      ['--import', import.meta.resolve('tsx'), entryPoint, ...args],
      {
        cwd: dir,
        encoding: 'utf-8',
        timeout: 30_000,
        // npm sets INIT_CWD when it runs the tests, and the CLI shows paths relative to it
        env: { ...process.env, INIT_CWD: dir, FORCE_COLOR: '0' },
      },
    );
  }

  const read = (path: string) => readFile(join(dir, path), 'utf-8');
  const list = async (path: string) => (await readdir(join(dir, path))).sort();

  beforeEach(async () => {
    dir = await realpath(await mkdtemp(join(tmpdir(), 'promptype-cli-e2e-')));
    await writeFile(
      join(dir, 'promptype.config.ts'),
      configWith("{ ok: { q: 'x' }, half: { n: 1 } }"),
    );
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  describe('build', () => {
    it('should write the previews in .promptype/builds, with the metadata header', async () => {
      const { status, stdout } = run('build');

      expect(status).toBe(0);
      expect(stdout).toContain('✓ Generated 2 previews in .promptype/builds');
      expect(await list('.promptype/builds')).toEqual(['a_half.txt', 'a_ok.txt']);
      expect(await read('.promptype/builds/a_ok.txt')).toBe(
        '---\nComposition ID: a\nFixture: ok (complete - 1/1)\nSchema Fields:\n  ✓ q (required)\n  ○ n (optional) → not provided\n---\nQ=x\n',
      );
    });

    it('should exit with 0 and report fixtures that use placeholders as warnings', () => {
      const { status, stdout } = run('build', '-o', 'out');

      expect(status).toBe(0);
      expect(stdout).toContain('⚠ 1 file with incomplete fixtures - review before using');
    });

    it('should build only the fixture of --fixture, without the metadata with --no-metadata', async () => {
      const { status } = run('build', '--fixture', 'ok', '--no-metadata', '--outdir', 'out');

      expect(status).toBe(0);
      expect(await list('out')).toEqual(['a_ok.txt']);
      expect(await read('out/a_ok.txt')).toBe('Q=x\n');
    });

    it('should build only the composition given as argument', async () => {
      const { status } = run('build', 'a', '-o', 'out');

      expect(status).toBe(0);
      expect(await list('out')).toEqual(['a_half.txt', 'a_ok.txt']);
    });

    it('should remove stale previews, except with --no-clean', async () => {
      await mkdir(join(dir, 'out'));
      await writeFile(join(dir, 'out/a_old.txt'), 'old');

      expect(run('build', '-o', 'out', '--no-clean').status).toBe(0);
      expect(await list('out')).toEqual(['a_half.txt', 'a_ok.txt', 'a_old.txt']);

      expect(run('build', '-o', 'out').status).toBe(0);
      expect(await list('out')).toEqual(['a_half.txt', 'a_ok.txt']);
    });

    it('should load the config given with --config', async () => {
      await writeFile(join(dir, 'other.config.ts'), configWith("{ only: { q: 'y' } }"));

      const { status } = run('build', '--config', 'other.config.ts', '-o', 'out');

      expect(status).toBe(0);
      expect(await list('out')).toEqual(['a_only.txt']);
    });

    it.each(['we#ird dir', 'pct%20dir'])(
      'should load a config in a directory named %j',
      async (name) => {
        await mkdir(join(dir, name));
        await writeFile(join(dir, name, 'c.config.ts'), configWith("{ ok: { q: 'x' } }"));

        const { status, stderr } = run('build', '-c', join(dir, name, 'c.config.ts'), '-o', 'out');

        expect(stderr).toBe('');
        expect(status).toBe(0);
      },
    );

    it('should exit with 1 when a complete fixture does not build, and still write the others', async () => {
      await writeFile(join(dir, 'bad.config.ts'), configWith("{ ok: { q: 'x' }, bad: { q: 5 } }"));

      const { status, stdout } = run('build', '-c', 'bad.config.ts', '-o', 'out');

      expect(status).toBe(1);
      expect(stdout).toContain('✓ Generated 1 preview in out');
      expect(await list('out')).toEqual(['a_bad.txt', 'a_ok.txt']);
      expect(await read('out/a_bad.txt')).toContain('[Promptype] Preview failed');
    });

    it.each([
      [['build', 'zzz'], 'Composition "zzz" not found.\nAvailable compositions: a'],
      [['build', '-f', 'zzz'], 'Fixture "zzz" not found.\nAvailable fixtures: ok, half'],
      [['build', '-c', 'missing.config.ts'], 'Config file not found'],
    ])('should exit with 1 and explain without a stack: %j', async (args, message) => {
      const { status, stderr } = run(...args, '-o', 'out');

      expect(status).toBe(1);
      expect(stderr).toContain(message);
      expect(stderr).not.toContain('    at ');
      expect(await readdir(dir)).not.toContain('out');
    });

    it('should exit with 1 when the output directory is a file', async () => {
      await writeFile(join(dir, 'afile'), 'x');

      const { status, stderr } = run('build', '-o', 'afile');

      expect(status).toBe(1);
      expect(stderr).toContain('Build failed');
    });

    it.each([[['--outdir', '']], [['--fixture', ' ']], [['--config', '']], [['']]])(
      'should reject an empty value in %j',
      (args) => {
        const { status, stderr } = run('build', ...args);

        expect(status).toBe(1);
        expect(stderr).toContain('It cannot be empty');
      },
    );

    it.each([
      [['--bogus'], "unknown option '--bogus'"],
      [['a', 'b'], "too many arguments for 'build'"],
    ])('should reject the arguments %j', (args, message) => {
      const { status, stderr } = run('build', ...args);

      expect(status).toBe(1);
      expect(stderr).toContain(message);
    });
  });

  describe('options given to the build command', () => {
    const { argv } = process;
    const defaults = {
      outdir: '.promptype/builds',
      config: 'promptype.config.ts',
      metadata: true,
      clean: true,
    };

    beforeAll(async () => {
      process.argv = ['node', 'promptype', 'build'];
      await import('./index.js');
    });

    beforeEach(() => {
      vi.mocked(buildCommand).mockClear();
    });

    afterAll(() => {
      process.argv = argv;
    });

    it.each([
      [[], undefined, defaults],
      [['a'], 'a', defaults],
      [
        ['a', '-f', 'ok', '-o', 'out', '-c', 'other.config.ts', '--no-metadata', '--no-clean'],
        'a',
        {
          fixture: 'ok',
          outdir: 'out',
          config: 'other.config.ts',
          metadata: false,
          clean: false,
        },
      ],
    ])('should parse %j', async (args, compositionId, options) => {
      await program.parseAsync(['build', ...args], { from: 'user' });

      expect(vi.mocked(buildCommand).mock.calls).toEqual([[compositionId, options]]);
    });

    it('should reject an empty value before building', async () => {
      const stderr = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
      const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
        throw new Error('exit');
      });

      try {
        await expect(
          program.parseAsync(['build', '--outdir', ' '], { from: 'user' }),
        ).rejects.toThrow('exit');
        expect(exit).toHaveBeenCalledWith(1);
      } finally {
        exit.mockRestore();
        stderr.mockRestore();
      }

      expect(buildCommand).not.toHaveBeenCalled();
    });
  });

  it('should print the version of the package with --version', () => {
    const { status, stdout } = run('--version');

    expect(status).toBe(0);
    expect(stdout.trim()).toBe(packageVersion);
  });
});
