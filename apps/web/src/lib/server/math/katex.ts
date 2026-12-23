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
  if (text.length > MAX_MATH_PROSE_LENGTH) {
    throw new Error(
      `Math prose input exceeds maximum length of ${MAX_MATH_PROSE_LENGTH} characters.`,
    );
  }
  if (hasDisallowedControlChar(text)) {
    throw new Error('Math prose input contains disallowed control characters.');
  }

  const parts: string[] = [];
  let plainStart = 0;
  let i = 0;

  while (i < text.length) {
    const ch = text.charCodeAt(i);

    if (ch === 0x5c && i + 1 < text.length && text.charCodeAt(i + 1) === 0x24) {
      if (i > plainStart) {
        parts.push(escapeHtml(text.slice(plainStart, i)));
      }
      parts.push('$');
      i += 2;
      plainStart = i;
      continue;
    }

    if (ch === 0x24) {
      if (i > plainStart) {
        parts.push(escapeHtml(text.slice(plainStart, i)));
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

      parts.push(renderLatexToHtml(expression, { displayMode: false }));
      i = j + 1;
      plainStart = i;
      continue;
    }

    i += 1;
  }

  if (plainStart < text.length) {
    parts.push(escapeHtml(text.slice(plainStart)));
  }

  return parts.join('');
}
