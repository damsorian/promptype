#!/usr/bin/env node

/**
 * Promptype CLI - Entry point
 *
 * CLI for generating preview prompts from Promptype compositions.
 */

import { readFileSync } from 'node:fs';
import { program } from 'commander';
import { buildCommand } from './commands/build.js';
import type { BuildOptions } from './types.js';

const { version } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf-8'),
) as { version: string };

program
  .name('promptype')
  .description('CLI for generating preview prompts from Promptype compositions')
  .version(version);

// Build command
program
  .command('build [compositionId]')
  .description('Generate preview files for compositions')
  .option('-f, --fixture <name>', 'Use specific fixture name')
  .option('-o, --outdir <path>', 'Output directory', '.promptype/builds')
  .option('-c, --config <path>', 'Path to config file', 'promptype.config.ts')
  .option('--no-metadata', 'Generate clean files without metadata headers')
  .option('--no-clean', 'Keep existing preview files (disable stale cleanup)')
  .action(async (compositionId: string | undefined, options: BuildOptions) => {
    await buildCommand(compositionId, options);
  });

program.parse();
