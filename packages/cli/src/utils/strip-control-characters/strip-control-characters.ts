/**
 * Control character removal utility.
 */

const CONTROL_CHARACTERS = /[^\P{Cc}\n\t]/gu;

/**
 * Removes control characters except line breaks and tabs.
 *
 * Error messages can quote fixture data, and escape sequences in it would reach the terminal.
 */
export function stripControlCharacters(text: string): string {
  return text.replace(CONTROL_CHARACTERS, '');
}
