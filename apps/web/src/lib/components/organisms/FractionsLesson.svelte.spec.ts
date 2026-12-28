import '../../../app.css';
import { page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import rawL1Spec from '@curriculum/mathematics/stage-2/09-fractions-decimals-percentages/u1-l1-more-cuts-make-smaller-pieces.json';
import {
  collectFractionsSpecLatexKeys,
  initFractions,
  updateFractions,
  validateFractionsLessonSpec,
  type FractionsState,
} from '#lib/domain/exercises/fractions/index.ts';
import FractionCutPicker from '#lib/components/molecules/FractionCutPicker.svelte';
import FractionsLesson from '#lib/components/organisms/FractionsLesson.svelte';

const L1_SPEC = validateFractionsLessonSpec(rawL1Spec);

function buildTestRenderedMathMap(): Readonly<Record<string, string>> {
  const latexKeys = collectFractionsSpecLatexKeys(L1_SPEC);
  const rendered: Record<string, string> = {};
  for (const key of Object.keys(latexKeys)) {
    if (key.includes('/')) {
      const [num, den] = key.split('/');
      rendered[key] =
        `<span class="test-math-frac"><math xmlns="http://www.w3.org/1998/Math/MathML"><mfrac><mn>${num}</mn><mn>${den}</mn></mfrac></math></span>`;
    } else {
      rendered[key] =
        `<span class="test-math-int"><math xmlns="http://www.w3.org/1998/Math/MathML"><mn>${key}</mn></math></span>`;
    }
  }
  return rendered;
}

const TEST_MATH_MAP = buildTestRenderedMathMap();

function createStateAtPuzzle(targetPuzzleIndex: number): FractionsState {
  let state = initFractions(L1_SPEC);
  const solvers: ReadonlyArray<() => void> = [
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: '1/4' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: 'no' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectCut', cuts: 3 });
      [state] = updateFractions(state, { type: 'SetShadedCount', shaded: 1 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectCut', cuts: 4 });
      [state] = updateFractions(state, { type: 'SetShadedCount', shaded: 1 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: '1/5' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
    },
  ];

  for (let i = 0; i < targetPuzzleIndex; i += 1) {
    solvers[i]?.();
  }
  return state;
}

function assertZeroDuplicateSvgIds(): void {
  const svgIds = Array.from(document.querySelectorAll('svg [id], svg[id]'))
    .map((el) => el.getAttribute('id'))
    .filter((id): id is string => typeof id === 'string' && id.length > 0);
  expect(svgIds.length, 'SVG IDs must be unique').toBe(new Set(svgIds).size);
}

function assertTypographyAndTouchTargets(): void {
  const root = document.querySelector('.practice-session-chrome');
  expect(root).not.toBeNull();
  if (!root) return;

  for (const el of Array.from(root.querySelectorAll('*'))) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.classList.contains('sr-only') || el.closest('.sr-only')) continue;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      continue;
    }
    const rect = el.getBoundingClientRect();
    if (rect.width <= 1 || rect.height <= 1) continue;

    const hasDirectText = Array.from(el.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && (node.textContent ?? '').trim().length > 0,
    );
    if (hasDirectText) {
      const fontSize = parseFloat(style.fontSize);
      expect(
        fontSize,
        `Text element "${(el.textContent ?? '').trim()}" (${el.className}) must be >= 14px`,
      ).toBeGreaterThanOrEqual(14 - 0.1);
    }

    const isInlineProseLink = el.tagName === 'A' && el.closest('p') !== null;
    const isInteractive =
      el.tagName === 'BUTTON' ||
      (el.tagName === 'A' && el.hasAttribute('href') && !isInlineProseLink) ||
      el.getAttribute('role') === 'slider';
    if (isInteractive && !(el instanceof HTMLButtonElement && el.disabled)) {
      expect(
        rect.height,
        `Interactive control "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim()}" height must be >= 44px`,
      ).toBeGreaterThanOrEqual(44 - 0.5);
      expect(
        rect.width,
        `Interactive control "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim()}" width must be >= 44px`,
      ).toBeGreaterThanOrEqual(44 - 0.5);
    }
  }
}

describe('FractionsLesson organism', () => {
  let consoleErrors: string[] = [];
  let pageErrors: string[] = [];
  let onWindowError: ((event: ErrorEvent) => void) | null = null;
  let onRejection: ((event: PromiseRejectionEvent) => void) | null = null;

  beforeEach(() => {
    consoleErrors = [];
    pageErrors = [];
    vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
      consoleErrors.push(args.map((arg) => String(arg)).join(' '));
    });
    onWindowError = (event: ErrorEvent) => {
      pageErrors.push(event.message || String(event.error));
    };
    onRejection = (event: PromiseRejectionEvent) => {
      pageErrors.push(String(event.reason));
    };
    window.addEventListener('error', onWindowError);
    window.addEventListener('unhandledrejection', onRejection);
    document.documentElement.dataset.theme = 'light';
  });

  afterEach(() => {
    if (onWindowError) {
      window.removeEventListener('error', onWindowError);
    }
    if (onRejection) {
      window.removeEventListener('unhandledrejection', onRejection);
    }
    vi.restoreAllMocks();
  });

  it('enforces anti-spoiler shutters on L1-P1, Equal fourths reveal on L1-P2, Attempt-1 mystery & open-constraint guards on L1-P3/L1-P4, and keyboard ordering through Strong completion', async () => {
    await page.viewport(1280, 900);
    render(FractionsLesson, {
      spec: L1_SPEC,
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
      exitHref: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
      courseHref: '/learn/math/fractions-decimals-percentages',
      courseTitle: 'Fractions, Decimals & Percentages',
    });

    // Clean untimed header (no Flash/Steady controls)
    await expect.element(page.getByRole('radio', { name: 'Flash' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('radio', { name: 'Steady' })).not.toBeInTheDocument();
    await expect.element(page.getByText('1 of 6')).toBeVisible();

    // L1-P1: Veiled Compare pre-commit has ZERO segment/cut DOM nodes
    await expect.element(page.getByText('Which piece is bigger: 1/4 or 1/8?')).toBeVisible();
    expect(document.querySelectorAll('[data-veiled="true"]')).toHaveLength(2);
    expect(document.querySelectorAll('.bar-seg')).toHaveLength(0);
    expect(document.querySelectorAll('.cut-seam')).toHaveLength(0);
    expect(document.querySelectorAll('.bar-shutter')).toHaveLength(2);
    await expect.element(page.getByRole('button', { name: 'Check' })).toBeDisabled();
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();

    // L1-P1 Attempt-1 miss stays veiled with Try Again and zero proof leak
    await page.getByRole('radio', { name: '1/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Picture the cuts first.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    await expect.element(page.getByText('2 pieces of 1/8 = 1/4')).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-veiled="true"]')).toHaveLength(2);
    expect(document.querySelectorAll('.bar-seg')).toHaveLength(0);
    expect(document.querySelectorAll('.cut-seam')).toHaveLength(0);

    // L1-P1 Attempt-2 solve sweeps shutters open with 2 pieces of 1/8 = 1/4
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: '1/4 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('You got it.')).toBeVisible();
    await expect.element(page.getByText('2 pieces of 1/8 = 1/4')).toBeVisible();
    expect(document.querySelectorAll('[data-veiled="false"]')).toHaveLength(2);
    expect(document.querySelectorAll('.bar-shutter.is-revealed')).toHaveLength(2);
    expect(document.querySelectorAll('.bar-seg').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('.cut-seam').length).toBeGreaterThan(0);
    assertZeroDuplicateSvgIds();

    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P2: Broken Claim symmetric labels and Equal fourths / Maya's 4 pieces reveal
    await expect.element(page.getByText('2 of 6')).toBeVisible();
    await expect.element(page.getByText('Is the shaded piece equal to 1/4?')).toBeVisible();
    await expect.element(page.getByRole('radio', { name: 'Yes, it is 1/4' })).toBeVisible();
    await expect.element(page.getByRole('radio', { name: 'No, it is not 1/4' })).toBeVisible();
    await expect.element(page.getByText('Equal fourths')).not.toBeInTheDocument();
    await expect.element(page.getByText("Maya's 4 pieces")).not.toBeInTheDocument();
    expect(document.querySelectorAll('.a2-piece')).toHaveLength(4);
    assertTypographyAndTouchTargets();

    await page.getByRole('radio', { name: 'No, it is not 1/4' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Good catch.')).toBeVisible();
    await expect.element(page.getByText('Equal fourths')).toBeVisible();
    await expect.element(page.getByText("Maya's 4 pieces")).toBeVisible();
    expect(
      document.querySelector('[aria-label="Reference whole bar split into 4 equal quarters"]'),
    ).not.toBeNull();
    expect(document.querySelectorAll('.a2-ref-cell')).toHaveLength(4);
    await expect.element(page.getByText('True 1/4')).not.toBeInTheDocument();
    expect(document.querySelectorAll('.a2-guide-line')).toHaveLength(0);

    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P3: Mystery bar Cut-Picker + slider keyboard parity without focus loss + Attempt-1 guard
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    const targetBadge = document.querySelector('[data-target-badge="true"]');
    expect(targetBadge?.textContent?.trim()).toBe('?');
    expect(document.querySelectorAll('[data-bar-variant="mystery"] .cut-seam')).toHaveLength(0);

    const cut2Btn = page.getByRole('button', { name: '2 equal pieces' });
    await cut2Btn.click();
    // ArrowRight navigates Cut-Picker 2 -> 3 -> 4 without losing focus
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('data-cut-value')).toBe('3');
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('data-cut-value')).toBe('4');

    const slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(slider).not.toBeNull();
    slider?.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(slider);
    expect(slider?.getAttribute('aria-valuenow')).toBe('1');
    expect(slider?.getAttribute('aria-valuemax')).toBe('4');
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();

    // Attempt-1 miss (1/4 is too short for 1/3): target '?' stays hidden
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('A bit too short.')).toBeVisible();
    await expect.element(page.getByText('Too short')).toBeVisible();
    expect(document.querySelectorAll('.gap-bracket')).toHaveLength(1);
    expect(document.querySelector('[data-target-badge="true"]')?.textContent?.trim()).toBe('?');
    expect(document.querySelectorAll('[data-bar-variant="mystery"] .cut-seam')).toHaveLength(0);
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();

    // Retry preserves workspace, then solve using equivalent 2/6
    await page.getByRole('button', { name: 'Try Again' }).click();
    expect(document.querySelector('[role="slider"]')?.getAttribute('aria-valuenow')).toBe('1');
    await page.getByRole('button', { name: '6 equal pieces' }).click();
    const sliderAfterRetry = document.querySelector('[role="slider"]') as HTMLElement | null;
    sliderAfterRetry?.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(sliderAfterRetry);
    expect(sliderAfterRetry?.getAttribute('aria-valuenow')).toBe('2');

    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Exact match.')).toBeVisible();
    await expect.element(page.getByText('2/6 = 1/3')).toBeVisible();
    expect(document.querySelector('[data-target-badge="true"]')?.textContent?.trim()).not.toBe('?');

    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P4: Open Constraint (1/6 < ? < 1/3)
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    expect(document.querySelector('[data-lower-bound-revealed="false"]')).not.toBeNull();

    // Attempt-1 miss with cuts=3 (<= 3), shaded=1: shows 1/3 guide while keeping 1/6 hidden
    await page.getByRole('button', { name: '3 equal pieces' }).click();
    const openSlider = document.querySelector('[role="slider"]') as HTMLElement | null;
    openSlider?.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(openSlider);
    await page.getByRole('button', { name: 'Check' }).click();

    await expect.element(page.getByRole('status').getByText('Too big.')).toBeVisible();
    await expect.element(page.getByText('Not smaller than 1/3')).toBeVisible();
    expect(document.querySelector('[data-guide="upper-bound"]')).not.toBeNull();
    expect(document.querySelector('[data-guide="lower-bound"]')).toBeNull();
    expect(document.querySelector('[data-lower-bound-revealed="false"]')).not.toBeNull();

    // Retry and solve with 1/4
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: '4 equal pieces' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Nice fit.')).toBeVisible();
    await expect.element(page.getByText('1/6 < 1/4 < 1/3')).toBeVisible();
    expect(document.querySelector('[data-lower-bound-revealed="true"]')).not.toBeNull();
    assertZeroDuplicateSvgIds();

    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P5: Veiled Compare 1/9 vs 1/5
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    await expect.element(page.getByText('Which piece is bigger: 1/9 or 1/5?')).toBeVisible();
    expect(document.querySelectorAll('[data-veiled="true"]')).toHaveLength(2);
    expect(document.querySelectorAll('.bar-seg')).toHaveLength(0);

    await page.getByRole('radio', { name: '1/5 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Sharp eye.')).toBeVisible();
    await expect.element(page.getByText('1/5 is wider than 1/9')).toBeVisible();
    expect(document.querySelectorAll('[data-veiled="false"]')).toHaveLength(2);

    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P6: Boss order-three (1/8, 1/5, 1/3) via keyboard without losing focus
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    expect(document.querySelectorAll('[data-order-race="true"]')).toHaveLength(0);
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();

    // Place 1/3 -> slot 3, 1/8 -> slot 1, 1/5 -> slot 2 using keys 3, 1, 2
    const firstTile = document.querySelector('[data-tile-id="1/3"]') as HTMLElement | null;
    firstTile?.focus();
    await userEvent.keyboard('3');
    expect(document.activeElement).not.toBe(document.body);

    await userEvent.keyboard('1');
    expect(document.activeElement).not.toBe(document.body);

    await userEvent.keyboard('2');
    expect(document.activeElement).not.toBe(document.body);

    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Clean staircase.')).toBeVisible();
    expect(document.querySelectorAll('[data-order-race="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-bar-variant="race"]')).toHaveLength(3);
    const firstRaceBar = document.querySelector('[data-bar-variant="race"]') as HTMLElement | null;
    expect(firstRaceBar).not.toBeNull();
    const firstRaceTop = firstRaceBar!.getBoundingClientRect().top;
    for (const rulerLabel of Array.from(document.querySelectorAll('.race-ruler-label'))) {
      expect(
        rulerLabel.getBoundingClientRect().bottom,
        'Order race ruler label must stay strictly above top race bar',
      ).toBeLessThanOrEqual(firstRaceTop + 0.5);
    }
    assertZeroDuplicateSvgIds();

    await page.getByRole('button', { name: 'Continue' }).click();

    // Completion screen (3 of 6 first-try -> Growing tier, zero raw numeric scores)
    await expect.element(page.getByRole('heading', { name: 'Good practice!' })).toBeVisible();
    await expect.element(page.getByText(/%|\/\s*6/)).not.toBeInTheDocument();
    assertTypographyAndTouchTargets();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('completes all 6 puzzles on first try into Strong completion and accepts 1/3 on L1-P3 and 1/5 on L1-P4', async () => {
    await page.viewport(1280, 900);
    render(FractionsLesson, {
      spec: L1_SPEC,
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
      exitHref: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
      courseHref: '/learn/math/fractions-decimals-percentages',
      courseTitle: 'Fractions, Decimals & Percentages',
    });

    // P1: 1/4 + verify Enter submission and Continue without double-triggering
    await page.getByRole('radio', { name: '1/4 is bigger' }).click();
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('status').getByText('You got it.')).toBeVisible();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByText('2 of 6')).toBeVisible();

    // P2: No
    await page.getByRole('radio', { name: 'No, it is not 1/4' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P3: Exact 1/3
    await page.getByRole('button', { name: '3 equal pieces' }).click();
    const p3Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    p3Slider?.focus();
    await userEvent.keyboard('{ArrowRight}');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('Exact match: 1/3')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P4: 1/5
    await page.getByRole('button', { name: '5 equal pieces' }).click();
    const p4Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    p4Slider?.focus();
    await userEvent.keyboard('{ArrowRight}');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('1/6 < 1/5 < 1/3')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P5: 1/5
    await page.getByRole('radio', { name: '1/5 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P6: 1/8, 1/5, 1/3
    await userEvent.keyboard('3');
    await userEvent.keyboard('1');
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect
      .element(
        page.getByText(
          'You sized unit pieces, spotted unequal cuts, and ordered fractions by piece width.',
        ),
      )
      .toBeVisible();
    await expect.element(page.getByText(/100%|6\s*\/\s*6/)).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('link', { name: 'Back to Fractions, Decimals & Percentages' }))
      .toHaveAttribute('href', '/learn/math/fractions-decimals-percentages');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('maintains >= 44px interactive bar height across Mobile Portrait and Mobile Landscape and skips locked cuts in FractionCutPicker', async () => {
    const p3State = createStateAtPuzzle(2);

    await page.viewport(390, 844);
    const mobileView = await render(FractionsLesson, {
      spec: L1_SPEC,
      initialState: p3State,
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    const portraitSlider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(portraitSlider).not.toBeNull();
    expect(portraitSlider?.getBoundingClientRect().height ?? 0).toBeGreaterThanOrEqual(44 - 0.5);
    assertTypographyAndTouchTargets();

    await page.viewport(844, 390);
    const landscapeSlider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(landscapeSlider?.getBoundingClientRect().height ?? 0).toBeGreaterThanOrEqual(44 - 0.5);
    assertZeroDuplicateSvgIds();

    await mobileView.unmount();

    // Verify real Mobile Landscape (844x390) 2-column grid layout & clickability on L1-P1
    await page.viewport(844, 390);
    const landscapeP1View = await render(FractionsLesson, {
      spec: L1_SPEC,
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    const headerEl = document.querySelector('.lesson-header') as HTMLElement | null;
    const visualEl = document.querySelector('.stage-visual') as HTMLElement | null;
    const controlsEl = document.querySelector('.stage-controls') as HTMLElement | null;
    expect(headerEl).not.toBeNull();
    expect(visualEl).not.toBeNull();
    expect(controlsEl).not.toBeNull();

    const headerRect = headerEl!.getBoundingClientRect();
    const visualRect = visualEl!.getBoundingClientRect();
    const controlsRect = controlsEl!.getBoundingClientRect();
    expect(visualRect.height).toBeGreaterThanOrEqual(120);
    expect(visualRect.right).toBeLessThanOrEqual(controlsRect.left + 1);
    expect(visualRect.top).toBeGreaterThanOrEqual(headerRect.bottom - 1);
    expect(controlsRect.top).toBeGreaterThanOrEqual(headerRect.bottom - 1);

    // Click top choice button directly to confirm header never overlaps or intercepts clicks
    await page.getByRole('radio', { name: '1/4 is bigger' }).click();
    await expect
      .element(page.getByRole('radio', { name: '1/4 is bigger' }))
      .toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('You got it.')).toBeVisible();

    // Advance to L1-P2 on Mobile Landscape (844x390) and verify Continue button stays inside 134px dock
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('radio', { name: 'No, it is not 1/4' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Good catch.')).toBeVisible();

    const dockEl = document.querySelector('.action-dock') as HTMLElement | null;
    const continueEl = document.querySelector(
      '.action-dock button:not(:disabled)',
    ) as HTMLElement | null;
    expect(dockEl).not.toBeNull();
    expect(continueEl).not.toBeNull();
    const dockRect = dockEl!.getBoundingClientRect();
    const continueRect = continueEl!.getBoundingClientRect();
    expect(continueRect.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(continueRect.bottom).toBeLessThanOrEqual(dockRect.bottom + 0.5);

    await landscapeP1View.unmount();

    // Verify reusable locked-denominator red slash geometry and Arrow skip in FractionCutPicker
    await page.viewport(1280, 900);
    let selectedCut = 2;
    const onSelectCut = vi.fn((next: number) => {
      selectedCut = next;
    });

    render(FractionCutPicker, {
      cutOptions: [2, 3, 4, 6],
      lockedCuts: [3],
      selectedCuts: selectedCut,
      onSelectCut,
      onStartOver: vi.fn(),
    });

    const lockedBtn = document.querySelector('[data-cut-value="3"]') as HTMLButtonElement | null;
    expect(lockedBtn).not.toBeNull();
    expect(lockedBtn?.disabled).toBe(true);
    expect(parseFloat(getComputedStyle(lockedBtn!).opacity)).toBeGreaterThanOrEqual(0.94);

    const slashLine = lockedBtn?.querySelector('.cut-key-slash line');
    expect(slashLine?.getAttribute('x1')).toBe('10');
    expect(slashLine?.getAttribute('y1')).toBe('10');
    expect(slashLine?.getAttribute('x2')).toBe('38');
    expect(slashLine?.getAttribute('y2')).toBe('38');

    const cut2 = document.querySelector('[data-cut-value="2"]') as HTMLButtonElement | null;
    cut2?.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(onSelectCut).toHaveBeenCalledWith(4);
    expect(document.activeElement?.getAttribute('data-cut-value')).toBe('4');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
