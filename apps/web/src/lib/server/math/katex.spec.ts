import { compile } from 'mdsvex/compile';
import { describe, expect, it } from 'vitest';
import {
  KATEX_RENDER_OPTIONS,
  MAX_LATEX_LENGTH,
  MAX_MATH_PROSE_LENGTH,
  renderLatexToHtml,
  renderMathProseToHtml,
  renderMdsvexMath,
  stripLatexForPlainText,
} from './katex.ts';

describe('server KaTeX renderer', () => {
  it('exports hardened KaTeX rendering options', () => {
    expect(KATEX_RENDER_OPTIONS).toEqual({
      output: 'htmlAndMathml',
      throwOnError: true,
      strict: 'error',
      trust: false,
      maxExpand: 1000,
      maxSize: 10,
    });
  });

  it('renders inline and display formulas with both HTML and MathML', () => {
    const formulas = [
      '|+\\rangle = (|0\\rangle + |1\\rangle)/\\sqrt{2}',
      'H(A) \\le H(A, B)',
      'S(\\rho_{AB}) = 0',
    ];

    for (const formula of formulas) {
      const inlineHtml = renderLatexToHtml(formula);
      expect(inlineHtml).toContain('class="katex-html"');
      expect(inlineHtml).toContain('<math');
      expect(inlineHtml).not.toContain('class="katex-display"');

      const displayHtml = renderLatexToHtml(formula, { displayMode: true });
      expect(displayHtml).toContain('class="katex-display"');
      expect(displayHtml).toContain('class="katex-html"');
      expect(displayHtml).toContain('<math');
    }
  });

  it('rejects untrusted commands, invalid LaTeX, control characters, oversized input, and macro bombs', () => {
    const hostileInputs = [
      '\\href{javascript:alert(1)}{click}',
      '\\url{https://evil.example}',
      '\\htmlClass{x}{y}',
      '\\htmlData{a=b}{y}',
      '\\htmlId{x}{y}',
      '\\htmlStyle{color:red}{y}',
      '\\includegraphics{x}',
      '\\def\\h{\\href}\\h{javascript:alert(1)}{click}',
      '\\unknowncmd',
      '',
      '   \n\t  ',
      'x\u0000^2',
      'x\u0007^2',
      'x\u007f^2',
      'x'.repeat(MAX_LATEX_LENGTH + 1),
      '\\def\\a{\\a\\a}\\a',
    ];

    for (const input of hostileInputs) {
      expect(() => renderLatexToHtml(input)).toThrow();
    }
  });
});

describe('renderMathProseToHtml', () => {
  it('escapes plain prose without math delimiters', () => {
    expect(renderMathProseToHtml('')).toBe('');
    expect(renderMathProseToHtml('Check a < b & c > d "quoted" \'single\'')).toBe(
      'Check a &lt; b &amp; c &gt; d &quot;quoted&quot; &#39;single&#39;',
    );
  });

  it('renders multiple inline expressions cleanly within a single sentence', () => {
    const prose =
      'Given $|+\\rangle = (|0\\rangle + |1\\rangle)/\\sqrt{2}$, compare $H(A) \\le H(A, B)$ with $S(\\rho_{AB}) = 0$.';
    const html = renderMathProseToHtml(prose);

    expect(html.startsWith('Given <span class="katex">')).toBe(true);
    expect(html).toContain(', compare <span class="katex">');
    expect(html).toContain(' with <span class="katex">');
    expect(html.endsWith('</span>.')).toBe(true);
    expect(html.match(/class="katex-html"/g)).toHaveLength(3);
    expect(html.match(/<math\b/g)).toHaveLength(3);
  });

  it('treats escaped dollar signs outside math as literals and preserves escaped dollars inside math', () => {
    expect(renderMathProseToHtml('A ticket costs \\$35 today.')).toBe('A ticket costs $35 today.');

    const insideMath = renderMathProseToHtml('Total: $\\$5 + \\$10 = \\$15$.');
    expect(insideMath).toContain('class="katex-html"');
    expect(insideMath).toContain('<math');
    expect(insideMath).toContain('Total: ');
  });

  it('strictly escapes hostile HTML tags in prose around math spans', () => {
    const xssProse = '<script>alert(1)</script> and <img src=x onerror=alert(1)> near $x^2 + 1$.';
    const html = renderMathProseToHtml(xssProse);

    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('class="katex-html"');
  });

  it('throws on unclosed delimiters, empty math spans, control characters, and oversized prose', () => {
    const invalidInputs = [
      'Missing closing $x + 1',
      'Empty $$ delimiter',
      'Whitespace $   $ delimiter',
      'Null byte \u0000 in prose',
      'Escape byte \u001b in prose',
      'a'.repeat(MAX_MATH_PROSE_LENGTH + 1),
    ];

    for (const input of invalidInputs) {
      expect(() => renderMathProseToHtml(input)).toThrow();
    }
  });
});

describe('stripLatexForPlainText', () => {
  it('preserves plain prose and unescapes currency dollar signs outside math', () => {
    expect(stripLatexForPlainText('')).toBe('');
    expect(stripLatexForPlainText('Plain course overview without formulas.')).toBe(
      'Plain course overview without formulas.',
    );
    expect(stripLatexForPlainText('A textbook costs \\$35 while StudyTree is \\$0.')).toBe(
      'A textbook costs $35 while StudyTree is $0.',
    );
  });

  it('converts quantum information Dirac notation, fractions, roots, and Lie algebra symbols cleanly', () => {
    const cases: readonly { readonly input: string; readonly expected: string }[] = [
      {
        input: 'Given $|+\\rangle = (|0\\rangle + |1\\rangle)/\\sqrt{2}$ and $S(\\rho_{AB}) = 0$.',
        expected: 'Given |+> = (|0> + |1>)/sqrt(2) and S(rho_AB) = 0.',
      },
      {
        input: 'Overlap $\\langle \\psi | \\phi \\rangle$ and entropy $H(A) \\le H(A, B)$.',
        expected: 'Overlap <psi | phi> and entropy H(A) <= H(A, B).',
      },
      {
        input:
          'Evaluate $\\frac{1}{2}$ and $\\frac{a + b}{c - d}$ with $\\sqrt{2}$ and $\\sqrt[3]{8}$.',
        expected: 'Evaluate 1/2 and (a + b)/(c - d) with sqrt(2) and sqrt[3](8).',
      },
      {
        input:
          'Representations of $\\mathfrak{sl}_2(\\mathbb{C})$ act on $\\mathcal{H}$ with $\\operatorname{Tr}(\\rho) = 1$.',
        expected: 'Representations of sl_2(C) act on H with Tr(rho) = 1.',
      },
      {
        input:
          'Use $\\mathbf{v} \\in \\mathbb{R}^3$, $\\mathrm{d}x$, and $\\text{for all } x \\ge 0$.',
        expected: 'Use v in R^3, dx, and for all x >= 0.',
      },
      {
        input:
          'Operators: $a \\leq b \\geq c \\ne d \\neq e \\approx f$, $g \\to h \\rightarrow i \\mapsto j$.',
        expected: 'Operators: a <= b >= c != d != e ~ f, g -> h -> i |-> j.',
      },
      {
        input:
          'Algebra: $a \\cdot b \\times c \\pm d$, $V \\otimes W \\oplus U$, $A \\subset B \\subseteq C \\cup D \\cap E$.',
        expected: 'Algebra: a * b x c +/- d, V x W + U, A subset B subset C U D intersect E.',
      },
      {
        input: 'Calculus: $\\nabla f = \\frac{\\partial f}{\\partial x}$ as $x \\to \\infty$.',
        expected: 'Calculus: grad f = (d f)/(d x) as x -> infinity.',
      },
      {
        input:
          'Greek: $\\alpha, \\beta, \\gamma, \\delta, \\varepsilon, \\epsilon, \\theta, \\lambda, \\mu, \\pi, \\rho, \\sigma, \\tau, \\phi, \\varphi, \\psi, \\omega, \\Gamma, \\Delta, \\Sigma, \\Omega$.',
        expected:
          'Greek: alpha, beta, gamma, delta, epsilon, epsilon, theta, lambda, mu, pi, rho, sigma, tau, phi, phi, psi, omega, Gamma, Delta, Sigma, Omega.',
      },
      {
        input:
          'Spacing and sets: $\\left( \\frac{1}{2} \\, + \\; \\frac{1}{3} \\: - \\! \\quad 0 \\right)$ on $\\{0, 1\\}$.',
        expected: 'Spacing and sets: (1/2 + 1/3 - 0) on {0, 1}.',
      },
    ];

    for (const { input, expected } of cases) {
      const stripped = stripLatexForPlainText(input);
      expect(stripped).toBe(expected);
      expect(stripped).not.toContain('\\');
      expect(stripped).not.toContain('$');
    }
  });

  it('throws on unclosed delimiters, empty math spans, control characters, and oversized input', () => {
    const invalidInputs = [
      'Unclosed $x + 1',
      'Empty $$ delimiter',
      'Whitespace $   $ delimiter',
      'Control \u0000 char',
      'a'.repeat(MAX_MATH_PROSE_LENGTH + 1),
    ];

    for (const input of invalidInputs) {
      expect(() => stripLatexForPlainText(input)).toThrow();
    }
  });
});

describe('mdsvex build-time math integration', () => {
  it('compiles inline and display math to HTML+MathML using the hardened KaTeX renderer', () => {
    const inlineResult = compile('Compute $`x^2`$ now.', { math: renderMdsvexMath });
    expect(inlineResult.code).toContain('katex-html');
    expect(inlineResult.code).toContain('<math');

    const displayResult = compile('```math\nS(\\rho_{AB}) = 0\n```\n', {
      math: renderMdsvexMath,
    });
    expect(displayResult.code).toContain('katex-display');
    expect(displayResult.code).toContain('katex-html');
    expect(displayResult.code).toContain('<math');
  });

  it('throws during mdsvex compilation on untrusted LaTeX commands', () => {
    expect(() =>
      compile('Unsafe $`\\href{javascript:alert(1)}{x}`$', { math: renderMdsvexMath }),
    ).toThrow();

    expect(() =>
      compile('```math\n\\htmlClass{x}{y}\n```\n', { math: renderMdsvexMath }),
    ).toThrow();
  });
});
