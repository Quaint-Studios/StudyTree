import katex, { type KatexOptions, type TrustContext } from 'katex';

export const MAX_LATEX_LENGTH = 2048;
export const MAX_MATH_PROSE_LENGTH = 16384;

export const KATEX_RENDER_OPTIONS = {
  output: 'htmlAndMathml',
  throwOnError: true,
  strict: 'error',
  trust: false,
  maxExpand: 1000,
  maxSize: 10,
} as const satisfies KatexOptions;

export type RenderLatexOptions = {
  readonly displayMode?: boolean;
};

function hasDisallowedControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (
      code <= 0x08 ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f
    ) {
      return true;
    }
  }
  return false;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function rejectUntrustedCommand(context: TrustContext): boolean {
  throw new Error(`Untrusted LaTeX command is disallowed: ${context.command}`);
}

type MathProseSegment =
  | { readonly kind: 'text'; readonly value: string }
  | { readonly kind: 'math'; readonly value: string };

function tokenizeMathProse(text: string): readonly MathProseSegment[] {
  if (text.length > MAX_MATH_PROSE_LENGTH) {
    throw new Error(
      `Math prose input exceeds maximum length of ${MAX_MATH_PROSE_LENGTH} characters.`,
    );
  }
  if (hasDisallowedControlChar(text)) {
    throw new Error('Math prose input contains disallowed control characters.');
  }

  const segments: MathProseSegment[] = [];
  let plainStart = 0;
  let i = 0;

  while (i < text.length) {
    const ch = text.charCodeAt(i);

    if (ch === 0x5c && i + 1 < text.length && text.charCodeAt(i + 1) === 0x24) {
      if (i > plainStart) {
        segments.push({ kind: 'text', value: text.slice(plainStart, i) });
      }
      segments.push({ kind: 'text', value: '$' });
      i += 2;
      plainStart = i;
      continue;
    }

    if (ch === 0x24) {
      if (i > plainStart) {
        segments.push({ kind: 'text', value: text.slice(plainStart, i) });
      }

      let j = i + 1;
      let closed = false;

      while (j < text.length) {
        const inner = text.charCodeAt(j);
        if (inner === 0x5c && j + 1 < text.length) {
          j += 2;
          continue;
        }
        if (inner === 0x24) {
          closed = true;
          break;
        }
        j += 1;
      }

      if (!closed) {
        throw new Error('Unclosed inline math delimiter ($) in prose.');
      }

      const expression = text.slice(i + 1, j);
      if (expression.length === 0) {
        throw new Error('Empty inline math delimiter ($$) is not allowed in prose.');
      }
      if (expression.trim().length === 0) {
        throw new Error('LaTeX input must not be empty or whitespace-only.');
      }

      segments.push({ kind: 'math', value: expression });
      i = j + 1;
      plainStart = i;
      continue;
    }

    i += 1;
  }

  if (plainStart < text.length) {
    segments.push({ kind: 'text', value: text.slice(plainStart) });
  }

  return segments;
}

const LITERAL_LBRACE_SENTINEL = '\u0001';
const LITERAL_RBRACE_SENTINEL = '\u0002';

const UNWRAP_SINGLE_ARG_COMMANDS: ReadonlySet<string> = new Set([
  'mathbb',
  'mathcal',
  'mathfrak',
  'mathbf',
  'mathrm',
  'mathit',
  'mathsf',
  'mathtt',
  'mathscr',
  'boldsymbol',
  'bm',
  'text',
  'textrm',
  'textit',
  'textbf',
  'textsf',
  'texttt',
  'operatorname',
  'hat',
  'widehat',
  'bar',
  'overline',
  'underline',
  'tilde',
  'widetilde',
  'vec',
  'dot',
  'ddot',
  'check',
  'breve',
  'acute',
  'grave',
  'mathring',
  'overbrace',
  'underbrace',
  'cancel',
  'boxed',
  'substack',
]);

const DISCARD_SINGLE_ARG_COMMANDS: ReadonlySet<string> = new Set([
  'phantom',
  'hphantom',
  'vphantom',
  'hspace',
  'vspace',
  'kern',
  'mkern',
  'color',
]);

const DROPPED_COMMANDS: ReadonlySet<string> = new Set([
  'left',
  'right',
  'middle',
  'big',
  'Big',
  'bigg',
  'Bigg',
  'bigl',
  'bigr',
  'Bigl',
  'Bigr',
  'biggl',
  'biggr',
  'Biggl',
  'Biggr',
  'bigm',
  'Bigm',
  'biggm',
  'Biggm',
  'quad',
  'qquad',
  'enspace',
  'thinspace',
  'medspace',
  'thickspace',
  'negthinspace',
  'negmedspace',
  'negthickspace',
  'displaystyle',
  'textstyle',
  'scriptstyle',
  'scriptscriptstyle',
  'limits',
  'nolimits',
  'notag',
  'nonumber',
  'allowbreak',
  'linebreak',
  'nobreak',
  'rm',
  'bf',
  'it',
  'sf',
  'tt',
  'cal',
  'frak',
  'Bbb',
  'tiny',
  'scriptsize',
  'footnotesize',
  'small',
  'normalsize',
  'large',
  'Large',
  'LARGE',
  'huge',
  'Huge',
]);

const SPACED_OPERATOR_COMMANDS: Readonly<Record<string, string>> = {
  le: '<=',
  leq: '<=',
  leqslant: '<=',
  ge: '>=',
  geq: '>=',
  geqslant: '>=',
  ne: '!=',
  neq: '!=',
  approx: '~',
  sim: '~',
  simeq: '~=',
  cong: '~=',
  equiv: 'equiv',
  propto: 'propto',
  to: '->',
  rightarrow: '->',
  longrightarrow: '->',
  leftarrow: '<-',
  longleftarrow: '<-',
  leftrightarrow: '<->',
  longleftrightarrow: '<->',
  Rightarrow: '=>',
  implies: '=>',
  Longrightarrow: '=>',
  Leftarrow: '<=',
  Longleftarrow: '<=',
  Leftrightarrow: '<=>',
  iff: '<=>',
  Longleftrightarrow: '<=>',
  mapsto: '|->',
  longmapsto: '|->',
  cdot: '*',
  bullet: '*',
  times: 'x',
  div: '/',
  pm: '+/-',
  mp: '-/+',
  in: 'in',
  notin: 'not in',
  ni: 'contains',
  subset: 'subset',
  subseteq: 'subset',
  supset: 'superset',
  supseteq: 'superset',
  cup: 'U',
  bigcup: 'U',
  cap: 'intersect',
  bigcap: 'intersect',
  setminus: '-',
  otimes: 'x',
  bigotimes: 'x',
  oplus: '+',
  bigoplus: '+',
  circ: 'o',
  wedge: 'and',
  land: 'and',
  vee: 'or',
  lor: 'or',
  perp: 'perp',
  parallel: '||',
  mid: '|',
  bmod: 'mod',
  mod: 'mod',
};

const SYMBOL_COMMANDS: Readonly<Record<string, string>> = {
  vert: '|',
  lvert: '|',
  rvert: '|',
  Vert: '||',
  lVert: '||',
  rVert: '||',
  dots: '...',
  ldots: '...',
  cdots: '...',
  dotsb: '...',
  dotsc: '...',
  dotsm: '...',
  colon: ': ',
  prime: "'",
  star: '*',
  ast: '*',
  neg: 'not ',
  lnot: 'not ',
};

const WORD_COMMANDS: Readonly<Record<string, string>> = {
  infty: 'infinity',
  partial: 'd',
  nabla: 'grad',
  forall: 'for all',
  exists: 'exists',
  emptyset: 'empty set',
  varnothing: 'empty set',
  dagger: 'dagger',
  ell: 'l',
  hbar: 'hbar',
  aleph: 'aleph',
  Re: 'Re',
  Im: 'Im',
  degree: 'deg',
  angle: 'angle',
  triangle: 'triangle',
  alpha: 'alpha',
  beta: 'beta',
  gamma: 'gamma',
  delta: 'delta',
  epsilon: 'epsilon',
  varepsilon: 'epsilon',
  zeta: 'zeta',
  eta: 'eta',
  theta: 'theta',
  vartheta: 'theta',
  iota: 'iota',
  kappa: 'kappa',
  lambda: 'lambda',
  mu: 'mu',
  nu: 'nu',
  xi: 'xi',
  pi: 'pi',
  varpi: 'pi',
  rho: 'rho',
  varrho: 'rho',
  sigma: 'sigma',
  varsigma: 'sigma',
  tau: 'tau',
  upsilon: 'upsilon',
  phi: 'phi',
  varphi: 'phi',
  chi: 'chi',
  psi: 'psi',
  omega: 'omega',
  Gamma: 'Gamma',
  Delta: 'Delta',
  Theta: 'Theta',
  Lambda: 'Lambda',
  Xi: 'Xi',
  Pi: 'Pi',
  Sigma: 'Sigma',
  Upsilon: 'Upsilon',
  Phi: 'Phi',
  Psi: 'Psi',
  Omega: 'Omega',
};

function isAsciiLetter(code: number): boolean {
  return (code >= 0x41 && code <= 0x5a) || (code >= 0x61 && code <= 0x7a);
}

function isAsciiAlnum(code: number): boolean {
  return isAsciiLetter(code) || (code >= 0x30 && code <= 0x39);
}

function skipWhitespace(src: string, start: number): number {
  let pos = start;
  while (pos < src.length && /\s/.test(src[pos] ?? '')) {
    pos += 1;
  }
  return pos;
}

function readLatexGroup(src: string, start: number): { content: string; nextIndex: number } {
  const pos = skipWhitespace(src, start);
  if (pos >= src.length) {
    return { content: '', nextIndex: pos };
  }

  if (src[pos] === '{') {
    let depth = 1;
    let cursor = pos + 1;
    while (cursor < src.length && depth > 0) {
      const ch = src[cursor];
      if (ch === '\\' && cursor + 1 < src.length) {
        cursor += 2;
        continue;
      }
      if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          return { content: src.slice(pos + 1, cursor), nextIndex: cursor + 1 };
        }
      }
      cursor += 1;
    }
    return { content: src.slice(pos + 1), nextIndex: src.length };
  }

  if (src[pos] === '\\') {
    let cursor = pos + 1;
    if (cursor < src.length && isAsciiLetter(src.charCodeAt(cursor))) {
      while (cursor < src.length && isAsciiLetter(src.charCodeAt(cursor))) {
        cursor += 1;
      }
    } else if (cursor < src.length) {
      cursor += 1;
    }
    return { content: src.slice(pos, cursor), nextIndex: cursor };
  }

  return { content: src[pos] ?? '', nextIndex: pos + 1 };
}

function readOptionalBracketGroup(
  src: string,
  start: number,
): { content: string; nextIndex: number } | null {
  const pos = skipWhitespace(src, start);
  if (src[pos] !== '[') {
    return null;
  }
  let depth = 1;
  let cursor = pos + 1;
  while (cursor < src.length && depth > 0) {
    const ch = src[cursor];
    if (ch === '\\' && cursor + 1 < src.length) {
      cursor += 2;
      continue;
    }
    if (ch === '[') {
      depth += 1;
    } else if (ch === ']') {
      depth -= 1;
      if (depth === 0) {
        return { content: src.slice(pos + 1, cursor), nextIndex: cursor + 1 };
      }
    }
    cursor += 1;
  }
  return { content: src.slice(pos + 1), nextIndex: src.length };
}

function needsFractionParens(part: string): boolean {
  let depth = 0;
  for (let i = 0; i < part.length; i += 1) {
    const ch = part[i];
    if (ch === '(' || ch === '[') {
      depth += 1;
      continue;
    }
    if (ch === ')' || ch === ']') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth === 0 && (ch === ' ' || ch === '+' || ch === '-' || ch === '*' || ch === '/')) {
      return true;
    }
  }
  return false;
}

function stripLatexFragment(src: string): string {
  const out: string[] = [];
  let lastWasWordCommand = false;
  let i = 0;

  const getLastNonEmptyChar = (): string => {
    for (let k = out.length - 1; k >= 0; k -= 1) {
      const chunk = out[k];
      if (chunk && chunk.length > 0) {
        return chunk[chunk.length - 1] ?? '';
      }
    }
    return '';
  };

  const trimTrailingSpacesInOut = (): void => {
    while (out.length > 0) {
      const last = out[out.length - 1] ?? '';
      const trimmed = last.replace(/\s+$/, '');
      if (trimmed.length === 0) {
        out.pop();
      } else {
        out[out.length - 1] = trimmed;
        break;
      }
    }
  };

  const pushWordToken = (word: string): void => {
    const prev = getLastNonEmptyChar();
    if (prev.length > 0 && isAsciiAlnum(prev.charCodeAt(0))) {
      out.push(' ');
    }
    out.push(word);
    lastWasWordCommand = true;
  };

  while (i < src.length) {
    const ch = src[i];

    if (ch === '\\') {
      if (i + 1 >= src.length) {
        i += 1;
        continue;
      }
      const nextCode = src.charCodeAt(i + 1);
      if (!isAsciiLetter(nextCode)) {
        const escaped = src[i + 1] ?? '';
        i += 2;
        lastWasWordCommand = false;
        if (escaped === ',' || escaped === ';' || escaped === ':' || escaped === ' ') {
          out.push(' ');
        } else if (escaped === '!') {
          // Negative thin space is omitted in plain text.
        } else if (escaped === '{') {
          out.push(LITERAL_LBRACE_SENTINEL);
        } else if (escaped === '}') {
          out.push(LITERAL_RBRACE_SENTINEL);
        } else if (escaped === '|') {
          out.push('||');
        } else if (escaped === '\\') {
          out.push('; ');
        } else {
          out.push(escaped);
        }
        continue;
      }

      let end = i + 1;
      while (end < src.length && isAsciiLetter(src.charCodeAt(end))) {
        end += 1;
      }
      const command = src.slice(i + 1, end);
      i = end;

      if (command === 'frac' || command === 'dfrac' || command === 'tfrac' || command === 'cfrac') {
        const numGroup = readLatexGroup(src, i);
        const denGroup = readLatexGroup(src, numGroup.nextIndex);
        i = denGroup.nextIndex;
        const num = normalizeStrippedMath(stripLatexFragment(numGroup.content));
        const den = normalizeStrippedMath(stripLatexFragment(denGroup.content));
        const formattedNum = needsFractionParens(num) ? `(${num})` : num;
        const formattedDen = needsFractionParens(den) ? `(${den})` : den;
        out.push(`${formattedNum}/${formattedDen}`);
        lastWasWordCommand = false;
        continue;
      }

      if (command === 'sqrt') {
        const degreeGroup = readOptionalBracketGroup(src, i);
        const radicandGroup = readLatexGroup(src, degreeGroup ? degreeGroup.nextIndex : i);
        i = radicandGroup.nextIndex;
        const radicand = normalizeStrippedMath(stripLatexFragment(radicandGroup.content));
        if (degreeGroup) {
          const degree = normalizeStrippedMath(stripLatexFragment(degreeGroup.content));
          pushWordToken(`sqrt[${degree}](${radicand})`);
        } else {
          pushWordToken(`sqrt(${radicand})`);
        }
        lastWasWordCommand = false;
        continue;
      }

      if (command === 'binom' || command === 'dbinom' || command === 'tbinom') {
        const topGroup = readLatexGroup(src, i);
        const bottomGroup = readLatexGroup(src, topGroup.nextIndex);
        i = bottomGroup.nextIndex;
        const top = normalizeStrippedMath(stripLatexFragment(topGroup.content));
        const bottom = normalizeStrippedMath(stripLatexFragment(bottomGroup.content));
        pushWordToken(`C(${top}, ${bottom})`);
        lastWasWordCommand = false;
        continue;
      }

      if (command === 'pmod') {
        const modGroup = readLatexGroup(src, i);
        i = modGroup.nextIndex;
        const modText = normalizeStrippedMath(stripLatexFragment(modGroup.content));
        out.push(` (mod ${modText}) `);
        lastWasWordCommand = false;
        continue;
      }

      if (command === 'textcolor') {
        const colorGroup = readLatexGroup(src, i);
        const bodyGroup = readLatexGroup(src, colorGroup.nextIndex);
        i = bodyGroup.nextIndex;
        out.push(stripLatexFragment(bodyGroup.content));
        lastWasWordCommand = false;
        continue;
      }

      if (command === 'xrightarrow' || command === 'xleftarrow') {
        const optional = readOptionalBracketGroup(src, i);
        const labelGroup = readLatexGroup(src, optional ? optional.nextIndex : i);
        i = labelGroup.nextIndex;
        out.push(command === 'xrightarrow' ? ' -> ' : ' <- ');
        lastWasWordCommand = false;
        continue;
      }

      if (command === 'langle') {
        out.push('<');
        i = skipWhitespace(src, i);
        lastWasWordCommand = false;
        continue;
      }

      if (command === 'rangle') {
        trimTrailingSpacesInOut();
        out.push('>');
        lastWasWordCommand = false;
        continue;
      }

      if (command === 'lfloor' || command === 'lceil') {
        pushWordToken(command === 'lfloor' ? 'floor(' : 'ceil(');
        i = skipWhitespace(src, i);
        lastWasWordCommand = false;
        continue;
      }

      if (command === 'rfloor' || command === 'rceil') {
        trimTrailingSpacesInOut();
        out.push(')');
        lastWasWordCommand = false;
        continue;
      }

      if (UNWRAP_SINGLE_ARG_COMMANDS.has(command)) {
        if (command === 'operatorname' && src[i] === '*') {
          i += 1;
        }
        const argGroup = readLatexGroup(src, i);
        i = argGroup.nextIndex;
        const unwrapped = stripLatexFragment(argGroup.content);
        if (unwrapped.length > 0 && isAsciiAlnum(unwrapped.charCodeAt(0))) {
          const prev = getLastNonEmptyChar();
          if (lastWasWordCommand && prev.length > 0 && isAsciiAlnum(prev.charCodeAt(0))) {
            out.push(' ');
          }
        }
        out.push(unwrapped);
        lastWasWordCommand = false;
        continue;
      }

      if (DISCARD_SINGLE_ARG_COMMANDS.has(command)) {
        const ignored = readLatexGroup(src, i);
        i = ignored.nextIndex;
        lastWasWordCommand = false;
        continue;
      }

      if (DROPPED_COMMANDS.has(command)) {
        if (command === 'left' || command === 'right' || command === 'middle') {
          const nextPos = skipWhitespace(src, i);
          if (src[nextPos] === '.') {
            i = nextPos + 1;
          }
        }
        lastWasWordCommand = false;
        continue;
      }

      if (Object.hasOwn(SPACED_OPERATOR_COMMANDS, command)) {
        out.push(` ${SPACED_OPERATOR_COMMANDS[command]} `);
        lastWasWordCommand = false;
        continue;
      }

      if (Object.hasOwn(SYMBOL_COMMANDS, command)) {
        out.push(SYMBOL_COMMANDS[command] ?? '');
        lastWasWordCommand = false;
        continue;
      }

      if (Object.hasOwn(WORD_COMMANDS, command)) {
        pushWordToken(WORD_COMMANDS[command] ?? command);
        continue;
      }

      pushWordToken(command);
      continue;
    }

    if (ch === '{') {
      const group = readLatexGroup(src, i);
      i = group.nextIndex;
      out.push(stripLatexFragment(group.content));
      lastWasWordCommand = false;
      continue;
    }

    if (ch === '}') {
      i += 1;
      lastWasWordCommand = false;
      continue;
    }

    if (ch === '~') {
      out.push(' ');
      i += 1;
      lastWasWordCommand = false;
      continue;
    }

    if (ch !== undefined) {
      if (lastWasWordCommand && isAsciiAlnum(ch.charCodeAt(0))) {
        out.push(' ');
      }
      out.push(ch);
      lastWasWordCommand = false;
    }
    i += 1;
  }

  return out.join('');
}

function normalizeStrippedMath(value: string): string {
  return value
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\[\s+/g, '[')
    .replace(/\s+\]/g, ']')
    .replace(/\s+([,;:.])/g, '$1')
    .replace(/\s*_\s*/g, '_')
    .replace(/\s*\^\s*/g, '^')
    .trim();
}

function stripLatexExpression(expression: string): string {
  const normalized = normalizeStrippedMath(stripLatexFragment(expression));
  return normalized
    .replaceAll(LITERAL_LBRACE_SENTINEL, '{')
    .replaceAll(LITERAL_RBRACE_SENTINEL, '}')
    .replaceAll('\\', '');
}

export function renderLatexToHtml(latex: string, options?: RenderLatexOptions): string {
  if (latex.length > MAX_LATEX_LENGTH) {
    throw new Error(`LaTeX input exceeds maximum length of ${MAX_LATEX_LENGTH} characters.`);
  }
  if (hasDisallowedControlChar(latex)) {
    throw new Error('LaTeX input contains disallowed control characters.');
  }
  if (latex.trim().length === 0) {
    throw new Error('LaTeX input must not be empty or whitespace-only.');
  }

  return katex.renderToString(latex, {
    ...KATEX_RENDER_OPTIONS,
    trust: rejectUntrustedCommand,
    displayMode: Boolean(options?.displayMode),
  });
}

export function renderMdsvexMath(latex: string, info: { readonly display: boolean }): string {
  return renderLatexToHtml(latex, { displayMode: info.display });
}

export function renderMathProseToHtml(text: string): string {
  const segments = tokenizeMathProse(text);
  return segments
    .map((segment) =>
      segment.kind === 'math'
        ? renderLatexToHtml(segment.value, { displayMode: false })
        : escapeHtml(segment.value),
    )
    .join('');
}

export function stripLatexForPlainText(text: string): string {
  const segments = tokenizeMathProse(text);
  return segments
    .map((segment) =>
      segment.kind === 'math' ? stripLatexExpression(segment.value) : segment.value,
    )
    .join('');
}
