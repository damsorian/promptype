import { stripControlCharacters } from './strip-control-characters';

describe('stripControlCharacters', () => {
  it('should remove escape sequence starters and other control characters', () => {
    expect(stripControlCharacters('a\u001b[2Jb\u0007c\u009bd\re')).toBe('a[2Jbcde');
  });

  it('should keep line breaks, tabs and Unicode text', () => {
    expect(stripControlCharacters('línea\n\té ✓')).toBe('línea\n\té ✓');
  });
});
