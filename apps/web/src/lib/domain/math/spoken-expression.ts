/**
 * Pure algebraic expression to plain-English spoken label formatter for
 * screen readers (for example, "-2(x - 5)" as "negative 2 times the quantity x minus 5").
 *
 * Kept strictly in the pure domain layer with zero Svelte, DOM, or KaTeX imports.
 */

type AlgebraToken =
  | { readonly kind: 'number'; readonly value: string }
  | { readonly kind: 'var'; readonly value: string }
  | { readonly kind: 'word'; readonly value: string }
  | { readonly kind: 'unknown' }
  | { readonly kind: 'op'; readonly value: '+' | '-' | '*' | '/' | '^' }
  | { readonly kind: 'rel'; readonly value: '=' | '!=' | '<=' | '>=' | '<' | '>' }
  | { readonly kind: 'lparen' }
  | { readonly kind: 'rparen' }
  | { readonly kind: 'comma' }
  | { readonly kind: 'other'; readonly value: string };

const REL_SPOKEN: Readonly<Record<'=' | '!=' | '<=' | '>=' | '<' | '>', string>> = Object.freeze({
  '=': 'equals',
  '!=': 'is not equal to',
  '<=': 'is less than or equal to',
  '>=': 'is greater than or equal to',
  '<': 'is less than',
  '>': 'is greater than',
});

function isAsciiDigit(code: number): boolean {
  return code >= 0x30 && code <= 0x39;
}

function isAsciiLetter(code: number): boolean {
  return (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a);
}

function isIdentifierChar(code: number): boolean {
  return isAsciiLetter(code) || code === 0x5f;
}

function isWhitespaceOrControl(code: number): boolean {
  return code <= 0x20 || (code >= 0x7f && code <= 0x9f);
}

function tokenizeAlgebraExpression(input: string): readonly AlgebraToken[] {
  const tokens: AlgebraToken[] = [];
  let i = 0;

  while (i < input.length) {
    const code = input.charCodeAt(i);
    if (isWhitespaceOrControl(code)) {
      i += 1;
      continue;
    }

    if (input.startsWith('[?]', i)) {
      tokens.push({ kind: 'unknown' });
      i += 3;
      continue;
    }

    if (input[i] === '?') {
      tokens.push({ kind: 'unknown' });
      i += 1;
      continue;
    }

    const twoChar = input.slice(i, i + 2);
    if (twoChar === '!=' || twoChar === '<=' || twoChar === '>=') {
      tokens.push({ kind: 'rel', value: twoChar });
      i += 2;
      continue;
    }

    const ch = input[i];
    if (ch === '=' || ch === '<' || ch === '>') {
      tokens.push({ kind: 'rel', value: ch });
      i += 1;
      continue;
    }

    if (ch === '+') {
      tokens.push({ kind: 'op', value: '+' });
      i += 1;
      continue;
    }

    if (ch === '-' || code === 0x2212) {
      tokens.push({ kind: 'op', value: '-' });
      i += 1;
      continue;
    }

    if (ch === '*' || code === 0x00d7 || code === 0x00b7) {
      tokens.push({ kind: 'op', value: '*' });
      i += 1;
      continue;
    }

    if (ch === '/' || code === 0x00f7) {
      tokens.push({ kind: 'op', value: '/' });
      i += 1;
      continue;
    }

    if (ch === '^') {
      tokens.push({ kind: 'op', value: '^' });
      i += 1;
      continue;
    }

    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i += 1;
      continue;
    }

    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i += 1;
      continue;
    }

    if (ch === ',') {
      tokens.push({ kind: 'comma' });
      i += 1;
      continue;
    }

    if (isAsciiDigit(code)) {
      let end = i + 1;
      while (end < input.length && isAsciiDigit(input.charCodeAt(end))) {
        end += 1;
      }
      if (end + 1 < input.length && input[end] === '.' && isAsciiDigit(input.charCodeAt(end + 1))) {
        end += 2;
        while (end < input.length && isAsciiDigit(input.charCodeAt(end))) {
          end += 1;
        }
      }
      tokens.push({ kind: 'number', value: input.slice(i, end) });
      i = end;
      continue;
    }

    if (isIdentifierChar(code)) {
      let end = i + 1;
      while (end < input.length && isIdentifierChar(input.charCodeAt(end))) {
        end += 1;
      }
      const raw = input.slice(i, end);
      if (raw.length === 1 && isAsciiLetter(code)) {
        tokens.push({ kind: 'var', value: raw });
      } else {
        tokens.push({ kind: 'word', value: raw });
      }
      i = end;
      continue;
    }

    tokens.push({ kind: 'other', value: ch ?? '' });
    i += 1;
  }

  return tokens;
}

function isValueToken(token: AlgebraToken | undefined): boolean {
  if (!token) {
    return false;
  }
  return (
    token.kind === 'number' ||
    token.kind === 'var' ||
    token.kind === 'word' ||
    token.kind === 'unknown' ||
    token.kind === 'rparen'
  );
}

function isCompoundParenthesizedGroup(
  tokens: readonly AlgebraToken[],
  lparenIndex: number,
): boolean {
  let depth = 1;
  let closeIndex = -1;
  for (let idx = lparenIndex + 1; idx < tokens.length; idx += 1) {
    const token = tokens[idx];
    if (token?.kind === 'lparen') {
      depth += 1;
    } else if (token?.kind === 'rparen') {
      depth -= 1;
      if (depth === 0) {
        closeIndex = idx;
        break;
      }
    }
  }

  if (closeIndex === -1) {
    return true;
  }

  const innerCount = closeIndex - lparenIndex - 1;
  if (innerCount <= 1) {
    return false;
  }

  if (innerCount === 2) {
    const first = tokens[lparenIndex + 1];
    const second = tokens[lparenIndex + 2];
    const isSignedAtom =
      first?.kind === 'op' &&
      (first.value === '-' || first.value === '+') &&
      (second?.kind === 'number' || second?.kind === 'var' || second?.kind === 'unknown');
    if (isSignedAtom) {
      return false;
    }
  }

  return true;
}

/**
 * Formats an algebraic expression key into screen-reader-friendly English.
 * Returns an empty string for empty, whitespace-only, or non-string inputs.
 */
export function formatAlgebraSpokenLabel(exprKey: string): string {
  if (typeof exprKey !== 'string') {
    return '';
  }

  const trimmed = exprKey.trim();
  if (trimmed.length === 0) {
    return '';
  }

  const tokens = tokenizeAlgebraExpression(trimmed);
  if (tokens.length === 0) {
    return '';
  }

  const parts: string[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (!token) {
      continue;
    }
    const prev = i > 0 ? tokens[i - 1] : undefined;

    switch (token.kind) {
      case 'number':
      case 'var':
      case 'word': {
        if (prev?.kind === 'rparen') {
          parts.push('times');
        }
        parts.push(token.value);
        break;
      }

      case 'unknown': {
        if (prev?.kind === 'rparen') {
          parts.push('times');
        }
        parts.push('unknown');
        break;
      }

      case 'rel': {
        parts.push(REL_SPOKEN[token.value]);
        break;
      }

      case 'op': {
        if (token.value === '+') {
          parts.push(isValueToken(prev) ? 'plus' : 'positive');
        } else if (token.value === '-') {
          parts.push(isValueToken(prev) ? 'minus' : 'negative');
        } else if (token.value === '*') {
          parts.push('times');
        } else if (token.value === '/') {
          parts.push('divided by');
        } else {
          const next = tokens[i + 1];
          if (next?.kind === 'number' && next.value === '2') {
            parts.push('squared');
            i += 1;
          } else if (next?.kind === 'number' && next.value === '3') {
            parts.push('cubed');
            i += 1;
          } else {
            parts.push('to the power of');
          }
        }
        break;
      }

      case 'lparen': {
        const implicitMultiply = isValueToken(prev);
        const compound = isCompoundParenthesizedGroup(tokens, i);
        if (implicitMultiply) {
          parts.push('times');
        }
        if (compound) {
          parts.push('the quantity');
        }
        break;
      }

      case 'rparen': {
        break;
      }

      case 'comma': {
        if (parts.length > 0) {
          parts[parts.length - 1] = `${parts[parts.length - 1]},`;
        }
        break;
      }

      case 'other': {
        parts.push(token.value);
        break;
      }
    }
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}
