#!/usr/bin/env node

/**
 * Promptype CLI - Entry point
 *
 * CLI for generating preview prompts from Promptype compositions.
 */

import { readFileSync } from 'node:fs';
import { InvalidArgumentError, program } from 'commander';
import { buildCommand } from './commands/build.js';
import type { BuildOptions } from './types.js';

/**
 * Rejects empty values, usually an unset variable in a script. An empty output directory
 * would mean the current one, and the build would delete previews there.
 */
function parseNonEmpty(value: string): string {
  if (value.trim() === '') {
    throw new InvalidArgumentError('It cannot be empty.');
  }
  return value;
}

const { version } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf-8'),
) as { version: string };

program
  .name('promptype')
  .description('CLI for generating preview prompts from Promptype compositions')
  .version(version);

// Build command
program
  .command('build')
  .argument('[compositionId]', 'Build only this composition', parseNonEmpty)
  .description('Generate preview files for compositions')
  .option('-f, --fixture <name>', 'Use specific fixture name', parseNonEmpty)
  .option('-o, --outdir <path>', 'Output directory', parseNonEmpty, '.promptype/builds')
  .option('-c, --config <path>', 'Path to config file', parseNonEmpty, 'promptype.config.ts')
  .option('--no-metadata', 'Generate clean files without metadata headers')
  .option('--no-clean', 'Keep existing preview files (disable stale cleanup)')
  .action(async (compositionId: string | undefined, options: BuildOptions) => {
    await buildCommand(compositionId, options);
  });

program.parse();
