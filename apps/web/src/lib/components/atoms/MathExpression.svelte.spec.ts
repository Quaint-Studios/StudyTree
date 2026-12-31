import '../../../app.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import MathExpression from '#lib/components/atoms/MathExpression.svelte';

const SAMPLE_MATH_MAP: Readonly<Record<string, string>> = Object.freeze({
  '3x + 2':
    '<span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><mn>3</mn><mi>x</mi><mo>+</mo><mn>2</mn></math></span><span class="katex-html" aria-hidden="true">3x + 2</span></span>',
  '-2(x - 5)':
    '<span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><mo>-</mo><mn>2</mn><mo>(</mo><mi>x</mi><mo>-</mo><mn>5</mn><mo>)</mo></math></span><span class="katex-html" aria-hidden="true">-2(x - 5)</span></span>',
  '7 + 5 = [?] + 3':
    '<span class="katex"><span class="katex-mathml"><math xmlns="http://www.w3.org/1998/Math/MathML"><mn>7</mn><mo>+</mo><mn>5</mn><mo>=</mo><mo>?</mo><mo>+</mo><mn>3</mn></math></span><span class="katex-html" aria-hidden="true">7 + 5 = ? + 3</span></span>',
});

describe('MathExpression SSR KaTeX consumer atom', () => {
  it('injects pre-rendered SSR HTML via Object.hasOwn and sets generated spoken aria-label', async () => {
    const view = await render(MathExpression, {
      props: {
        exprKey: '3x + 2',
        renderedMathMap: SAMPLE_MATH_MAP,
      },
    });

    const wrapper = view.container.querySelector('.math-expr');
    expect(wrapper).not.toBeNull();
    expect(wrapper?.getAttribute('role')).toBe('math');
    expect(wrapper?.getAttribute('aria-label')).toBe('3 x plus 2');
    expect(wrapper?.querySelector('.katex')).not.toBeNull();
    expect(wrapper?.querySelector('math')).not.toBeNull();
    expect(wrapper?.querySelector('.math-expr__fallback')).toBeNull();

    const nullProtoMap = Object.assign(Object.create(null) as Record<string, string>, {
      '-2(x - 5)': SAMPLE_MATH_MAP['-2(x - 5)'],
    });
    await view.rerender({
      exprKey: '-2(x - 5)',
      renderedMathMap: nullProtoMap,
    });

    expect(wrapper?.getAttribute('aria-label')).toBe('negative 2 times the quantity x minus 5');
    expect(wrapper?.querySelector('.katex')).not.toBeNull();
    expect(wrapper?.querySelector('.math-expr__fallback')).toBeNull();
  });

  it('rejects prototype-chain and own forbidden keys without injecting untrusted HTML', async () => {
    const inheritedKeys = ['__proto__', 'constructor', 'toString', 'valueOf'] as const;
    for (const key of inheritedKeys) {
      const view = await render(MathExpression, {
        props: {
          exprKey: key,
          renderedMathMap: SAMPLE_MATH_MAP,
        },
      });
      const wrapper = view.container.querySelector('.math-expr');
      const fallback = view.container.querySelector('.math-expr__fallback');
      expect(wrapper?.querySelector('.katex'), key).toBeNull();
      expect(fallback?.textContent, key).toBe(key);
      view.unmount();
    }

    const hostileJsonMap = JSON.parse(
      '{"__proto__":"<img src=x onerror=alert(1)>","constructor":"<b>bad</b>","prototype":"<i>bad</i>"}',
    ) as Record<string, string>;

    for (const key of ['__proto__', 'constructor', 'prototype'] as const) {
      const view = await render(MathExpression, {
        props: {
          exprKey: key,
          renderedMathMap: hostileJsonMap,
        },
      });
      expect(view.container.querySelector('img'), key).toBeNull();
      expect(view.container.querySelector('b'), key).toBeNull();
      expect(view.container.querySelector('i'), key).toBeNull();
      expect(view.container.querySelector('.math-expr__fallback')?.textContent, key).toBe(key);
      view.unmount();
    }
  });

  it('falls back to escaped text for missing keys and never renders raw exprKey HTML', async () => {
    const missingExpr = await render(MathExpression, {
      props: {
        exprKey: '2x + 3 = 11',
        renderedMathMap: SAMPLE_MATH_MAP,
      },
    });

    const missingWrapper = missingExpr.container.querySelector('.math-expr');
    const missingFallback = missingExpr.container.querySelector('.math-expr__fallback');
    expect(missingWrapper?.getAttribute('aria-label')).toBe('2 x plus 3 equals 11');
    expect(missingFallback?.getAttribute('aria-hidden')).toBe('true');
    expect(missingFallback?.textContent).toBe('2x + 3 = 11');
    missingExpr.unmount();

    const untrustedKey = '<img src=x onerror=alert(1)>';
    const xssView = await render(MathExpression, {
      props: {
        exprKey: untrustedKey,
        renderedMathMap: SAMPLE_MATH_MAP,
      },
    });

    expect(xssView.container.querySelector('img')).toBeNull();
    expect(xssView.container.querySelector('.math-expr__fallback')?.textContent).toBe(untrustedKey);
  });

  it('honors custom spokenLabel overrides and enforces >=14px size typography tokens', async () => {
    const view = await render(MathExpression, {
      props: {
        exprKey: '7 + 5 = [?] + 3',
        renderedMathMap: SAMPLE_MATH_MAP,
        spokenLabel: 'seven plus five equals blank plus three',
        size: 'sm',
        class: 'custom-math-pill',
      },
    });

    const wrapper = view.container.querySelector('.math-expr') as HTMLElement | null;
    expect(wrapper).not.toBeNull();
    expect(wrapper?.getAttribute('aria-label')).toBe('seven plus five equals blank plus three');
    expect(wrapper?.classList.contains('math-expr--sm')).toBe(true);
    expect(wrapper?.classList.contains('custom-math-pill')).toBe(true);
    expect(Number.parseFloat(getComputedStyle(wrapper!).fontSize)).toBe(14);

    await view.rerender({
      exprKey: '7 + 5 = [?] + 3',
      renderedMathMap: SAMPLE_MATH_MAP,
      spokenLabel: '   ',
      size: 'md',
    });
    expect(wrapper?.getAttribute('aria-label')).toBe('7 plus 5 equals unknown plus 3');
    expect(Number.parseFloat(getComputedStyle(wrapper!).fontSize)).toBe(18);

    await view.rerender({
      exprKey: '7 + 5 = [?] + 3',
      renderedMathMap: SAMPLE_MATH_MAP,
      size: 'lg',
    });
    expect(Number.parseFloat(getComputedStyle(wrapper!).fontSize)).toBe(22);
  });
});
