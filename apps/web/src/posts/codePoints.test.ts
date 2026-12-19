import { describe, expect, it } from '@jest/globals';
import { codePointLength, truncateToCodePoints } from './codePoints';

describe('codePoints', () => {
  it('[TC-WEB-25] counts an emoji as one code point', () => {
    expect(codePointLength('')).toBe(0);
    expect(codePointLength('café')).toBe(4);
    expect(codePointLength('a😀')).toBe(2);
    expect('a😀'.length).toBe(3);
  });

  it('[TC-WEB-25] truncates to a number of code points without splitting an emoji', () => {
    expect(truncateToCodePoints('abc', 5)).toBe('abc');
    expect(truncateToCodePoints('abcdef', 3)).toBe('abc');
    expect(truncateToCodePoints(`${'a'.repeat(99)}😀😀`, 100)).toBe(`${'a'.repeat(99)}😀`);
  });
});
