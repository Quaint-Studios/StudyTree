import { describe, expect, it } from 'vitest';
import { formatAlgebraSpokenLabel } from '#lib/domain/math/spoken-expression.ts';

describe('formatAlgebraSpokenLabel', () => {
  it('converts canonical pre-algebra expressions and equations into clear spoken English', () => {
    const cases: ReadonlyArray<readonly [string, string]> = [
      ['3x + 2', '3 x plus 2'],
      ['-2(x - 5)', 'negative 2 times the quantity x minus 5'],
      ['x = -3', 'x equals negative 3'],
      ['2x + 3 = 11', '2 x plus 3 equals 11'],
      ['3(x + 2) = 15', '3 times the quantity x plus 2 equals 15'],
      ['7 + 5 = [?] + 3', '7 plus 5 equals unknown plus 3'],
      ['-x', 'negative x'],
      ['-1', 'negative 1'],
    ];

    for (const [exprKey, expected] of cases) {
      expect(formatAlgebraSpokenLabel(exprKey), exprKey).toBe(expected);
    }
  });

  it('handles parenthesized groups, signed atoms, explicit operators, inequalities, and exponents', () => {
    const cases: ReadonlyArray<readonly [string, string]> = [
      ['-(x + 2)', 'negative the quantity x plus 2'],
      ['(x + 2)(x - 3)', 'the quantity x plus 2 times the quantity x minus 3'],
      ['2 * (x + 1)', '2 times the quantity x plus 1'],
      ['5 - (-3)', '5 minus negative 3'],
      ['2(-3)', '2 times negative 3'],
      ['x(x - 4)', 'x times the quantity x minus 4'],
      ['(x + 2)3', 'the quantity x plus 2 times 3'],
      ['x / 4 = 3', 'x divided by 4 equals 3'],
      ['2x - 5 <= 9', '2 x minus 5 is less than or equal to 9'],
      ['x >= -1', 'x is greater than or equal to negative 1'],
      ['x < 0', 'x is less than 0'],
      ['x > 5', 'x is greater than 5'],
      ['x != 0', 'x is not equal to 0'],
      ['x^2 + 3x + 2', 'x squared plus 3 x plus 2'],
      ['x^3 - 1', 'x cubed minus 1'],
      ['2^5', '2 to the power of 5'],
      ['+4 + -2', 'positive 4 plus negative 2'],
      ['2.5x = 10', '2.5 x equals 10'],
      ['x = 2, y = 3', 'x equals 2, y equals 3'],
      ['3x \u2212 2 \u00d7 4', '3 x minus 2 times 4'],
      ['2 \u00b7 x', '2 times x'],
    ];

    for (const [exprKey, expected] of cases) {
      expect(formatAlgebraSpokenLabel(exprKey), exprKey).toBe(expected);
    }
  });

  it('handles empty, whitespace, control-character, non-string, and identifier inputs safely', () => {
    expect(formatAlgebraSpokenLabel('')).toBe('');
    expect(formatAlgebraSpokenLabel('   \t\n  ')).toBe('');
    expect(formatAlgebraSpokenLabel('  3x  +  2  ')).toBe('3 x plus 2');
    expect(formatAlgebraSpokenLabel('3x\u0000+\u00072')).toBe('3 x plus 2');
    expect(formatAlgebraSpokenLabel('__proto__')).toBe('__proto__');
    expect(formatAlgebraSpokenLabel('constructor')).toBe('constructor');
    expect(formatAlgebraSpokenLabel('toString')).toBe('toString');
    expect(formatAlgebraSpokenLabel(null as unknown as string)).toBe('');
    expect(formatAlgebraSpokenLabel(undefined as unknown as string)).toBe('');
  });
});
