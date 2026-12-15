/**
 * CLI logging utility.
 */

import { inspect } from 'node:util';
import chalk from 'chalk';
import { UserError } from '../user-error/index.js';
import { stripControlCharacters } from '../strip-control-characters/index.js';

const SEPARATOR = '═══════════════════════════════════════════════════';

const BANNER = `
${SEPARATOR}

  █▀█ █▀█ █▀█ █▀▄▀█ █▀█ ▀█▀ ▀▄▀ █▀█ █▀▀   █▀▀ █   █
  █▀▀ █▀▄ █▄█ █ ▀ █ █▀▀  █   █  █▀▀ ██▄   █▄▄ █▄▄ █
`;

/**
 * The stack without its first lines, which repeat the message.
 */
function getStackFrames(error: Error): string {
  const lines = error.stack?.split('\n') ?? [];
  return lines.filter((line) => /^\s+at /.test(line)).join('\n');
}

/**
 * Whether the message is enough to fix the error. Errors of the core package start with its name.
 */
function isExplained(error: Error): boolean {
  return error instanceof UserError || error.message.startsWith('[Promptype]');
}

/**
 * CLI logger with colored output.
 */
export const logger = {
  /**
   * Log banner with styled ASCII art.
   */
  banner(): void {
    console.log(chalk.bold.cyan(BANNER));
  },

  /**
   * Log title message with bold cyan color.
   */
  title(message: string): void {
    console.log(chalk.bold.cyan(message));
  },

  /**
   * Log cyan separator line.
   */
  separator(): void {
    console.log(chalk.bold.cyan(SEPARATOR));
  },

  /**
   * Log step message with cyan arrow prefix.
   */
  step(message: string): void {
    console.log(chalk.bold.cyan(`→ ${message}`));
  },

  /**
   * Log a blank line.
   */
  blank(): void {
    console.log('');
  },

  /**
   * Log info message.
   */
  info(message: string): void {
    console.log(stripControlCharacters(message));
  },

  /**
   * Log success message (green).
   */
  success(message: string): void {
    console.log(chalk.green(`✓ ${stripControlCharacters(message)}`));
  },

  /**
   * Log warning message (yellow).
   */
  warn(message: string): void {
    console.log(chalk.yellow(`⚠ ${stripControlCharacters(message)}`));
  },

  /**
   * Log indented warning message (yellow).
   */
  warnDetail(message: string): void {
    console.log(chalk.yellow(`     ⚠ ${stripControlCharacters(message)}`));
  },

  /**
   * Log error message (red).
   */
  error(message: string, error?: unknown): void {
    console.error(chalk.red(`✖ ${stripControlCharacters(message)}`));
    if (error instanceof Error) {
      console.error(chalk.red(stripControlCharacters(error.message)));
      const frames = isExplained(error) ? '' : getStackFrames(error);
      if (frames) {
        console.error(chalk.gray(stripControlCharacters(frames)));
      }
      return;
    }

    if (error !== undefined) {
      console.error(
        chalk.red(stripControlCharacters(typeof error === 'string' ? error : inspect(error))),
      );
    }
  },
};
