/**
 * Build command implementation.
 */

import path from 'node:path';
import type { BuildOptions } from '../types.js';
import { loadConfig } from '../utils/config-loader/index.js';
import { generatePreviews } from '../utils/preview-generator/index.js';
import { logger } from '../utils/logger/index.js';

/**
 * Execute the build command.
 *
 * Loads the Promptype config and generates preview files for all compositions.
 * The process exits with code 1 when the build or any preview fails.
 *
 * @param compositionId - Optional specific composition ID to build
 * @param options - Build options
 *
 * @example
 * // Build all compositions
 * await buildCommand(undefined, { outdir: '.promptype/builds' });
 *
 * @example
 * // Build specific composition
 * await buildCommand('medical-diagnosis', { outdir: './docs/prompts' });
 */
export async function buildCommand(
  compositionId?: string,
  options: BuildOptions = { outdir: '.promptype/builds' },
): Promise<void> {
  const closeLogBlock = (): void => {
    logger.blank();
    logger.separator();
  };

  try {
    logger.banner();
    logger.blank();

    // Load config
    logger.step('Loading config');

    const registry = await loadConfig(options.config);

    logger.success(`Config loaded from ${options.config ?? 'promptype.config.ts'}`);
    logger.blank();

    // Generate previews
    logger.step('Generating previews');

    const stats = await generatePreviews(registry, {
      ...options,
      compositionId,
      fixtureName: options.fixture,
    });

    // Report results
    logger.blank();
    if (stats.totalBuilds === 0 && stats.totalFailed === 0) {
      logger.warn('No previews generated. Check your fixtures configuration.');
      closeLogBlock();
      return;
    }

    // Calculate display path relative to initial working directory
    const resolvedOutdir = path.resolve(options.outdir);
    const initCwd = process.env['INIT_CWD'] ?? process.cwd();
    const relativePath = path.relative(initCwd, resolvedOutdir);
    const displayPath = relativePath === '' ? '.' : relativePath;

    logger.title('Build Summary');
    if (stats.totalBuilds > 0) {
      logger.success(
        `Generated ${stats.totalBuilds} preview${stats.totalBuilds === 1 ? '' : 's'} in ${displayPath}`,
      );
    }

    if (stats.totalWarnings > 0) {
      logger.warn(
        `${stats.totalWarnings} file${stats.totalWarnings === 1 ? '' : 's'} with incomplete fixtures - review before using`,
      );
    }

    if (stats.totalFailed > 0) {
      logger.error(
        `${stats.totalFailed} preview${stats.totalFailed === 1 ? '' : 's'} failed - see the errors above`,
      );
      process.exitCode = 1;
    }

    closeLogBlock();
  } catch (error) {
    logger.error('Build failed:', error);
    closeLogBlock();
    process.exit(1);
  }
}
