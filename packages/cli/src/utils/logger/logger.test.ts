import { logger } from './logger';
import { UserError } from '../user-error/index.js';
import type { MockInstance } from 'vitest';

describe('logger', () => {
  let consoleLogSpy: MockInstance<typeof console.log>;
  let consoleErrorSpy: MockInstance<typeof console.error>;

  const logged = () => consoleLogSpy.mock.calls.map(([message]) => message as unknown);
  const loggedErrors = () => consoleErrorSpy.mock.calls.map(([message]) => message as unknown);

  beforeEach(() => {
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
  });

  // chalk is replaced by an identity function in test-setup.ts, so these tests check the text only
  describe('messages', () => {
    it.each([
      ['info', 'Test message', 'Test message'],
      ['title', 'Test Title', 'Test Title'],
      ['step', 'Generating previews', '→ Generating previews'],
      ['success', 'Success!', '✓ Success!'],
      ['warn', 'Warning!', '⚠ Warning!'],
      ['warnDetail', 'partial fixture', '     ⚠ partial fixture'],
    ] as const)('should log %s as one line of text', (method, message, expected) => {
      logger[method](message);

      expect(logged()).toEqual([expected]);
      expect(loggedErrors()).toEqual([]);
    });

    it('should log a blank line', () => {
      logger.blank();

      expect(logged()).toEqual(['']);
    });

    it('should log a separator line', () => {
      logger.separator();

      expect(logged()).toEqual(['═'.repeat(51)]);
    });

    it('should log the logo as the banner', () => {
      logger.banner();

      expect(logged()).toEqual([
        [
          '',
          '  █▀█ █▀█ █▀█ █▀▄▀█ █▀█ ▀█▀ ▀▄▀ █▀█ █▀▀',
          '  █▀▀ █▀▄ █▄█ █ ▀ █ █▀▀  █   █  █▀▀ ██▄',
          '  ━━━━━━━━━━━━━━━━━━━━━━━━━  C   L   I',
          '                        ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔',
        ].join('\n'),
      ]);
    });

    it('should log an error message on stderr, not stdout', () => {
      logger.error('Error occurred');

      expect(loggedErrors()).toEqual(['✖ Error occurred']);
      expect(logged()).toEqual([]);
    });
  });

  describe('control characters', () => {
    it.each(['info', 'success', 'warn', 'warnDetail'] as const)(
      'should strip them from the message of %s',
      (method) => {
        logger[method]('bad\u001b[2J\u009bkey\r');

        expect(logged()[0]).toMatch(/bad\[2Jkey$/);
      },
    );

    it('should strip them from every part of an error', () => {
      const error = new Error('m\u001b1');
      error.stack = 'Error: m\n    at f\u001b2 (file.ts:1:1)\n    at g (file.ts:2:2)';

      logger.error('t\u001b0', error);

      expect(loggedErrors()).toEqual([
        '✖ t0',
        'm1',
        '    at f2 (file.ts:1:1)\n    at g (file.ts:2:2)',
      ]);
    });

    it('should strip them from a value that is not an Error', () => {
      logger.error('Failed', 'plain\u001b[2J reason');

      expect(loggedErrors()).toEqual(['✖ Failed', 'plain[2J reason']);
    });

    it('should keep line breaks and tabs', () => {
      logger.info('a\n\tb');

      expect(logged()).toEqual(['a\n\tb']);
    });
  });

  describe('error', () => {
    it('should log the message, the error message and the stack frames', () => {
      const error = new Error('Test error');
      error.stack = 'Error: Test error\n    at one (a.ts:1:1)\n    at two (b.ts:2:2)';

      logger.error('Something failed', error);

      expect(loggedErrors()).toEqual([
        '✖ Something failed',
        'Test error',
        '    at one (a.ts:1:1)\n    at two (b.ts:2:2)',
      ]);
    });

    it('should leave out the lines of the stack that are not frames', () => {
      const error = new Error('first line\nsecond line');
      error.stack = 'Error: first line\nsecond line\nCaused at startup\n    at f (a.ts:1:1)';

      logger.error('Failed', error);

      expect(loggedErrors()[2]).toBe('    at f (a.ts:1:1)');
    });

    it('should not print a stack for an error without one', () => {
      const error = new Error('No stack');
      delete error.stack;

      logger.error('No stack test', error);

      expect(loggedErrors()).toEqual(['✖ No stack test', 'No stack']);
    });

    it.each([
      ['a UserError', new UserError('Wrong option')],
      ['an error of the core package', new Error('[Promptype] Validation failed')],
    ])('should leave out the stack of %s, because its message explains it', (_name, error) => {
      error.stack = `${error.message}\n    at f (a.ts:1:1)`;

      logger.error('Failed', error);

      expect(loggedErrors()).toEqual(['✖ Failed', error.message]);
    });

    it('should print the stack when the core prefix is not at the start of the message', () => {
      const error = new Error('Failed: [Promptype] x');
      error.stack = 'Error: x\n    at f (a.ts:1:1)';

      logger.error('Failed', error);

      expect(loggedErrors()).toHaveLength(3);
    });

    it.each([
      ['a string', 'plain reason', 'plain reason'],
      ['an object', { a: 1 }, '{ a: 1 }'],
      ['a number', 42, '42'],
    ])('should log %s as the reason', (_name, reason, expected) => {
      logger.error('Something failed', reason);

      expect(loggedErrors()).toEqual(['✖ Something failed', expected]);
    });
  });
});
