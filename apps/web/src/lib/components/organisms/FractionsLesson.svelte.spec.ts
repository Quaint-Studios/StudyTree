import '../../../app.css';
import { tick } from 'svelte';
import { cdp, page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import rawL1Spec from '@curriculum/mathematics/stage-2/09-fractions-decimals-percentages/u1-l1-more-cuts-make-smaller-pieces.json';
import rawL2Spec from '@curriculum/mathematics/stage-2/09-fractions-decimals-percentages/u1-l2-fractions-on-the-number-line.json';
import rawL3Spec from '@curriculum/mathematics/stage-2/09-fractions-decimals-percentages/u2-l1-same-size-different-cuts.json';
import rawL4Spec from '@curriculum/mathematics/stage-2/09-fractions-decimals-percentages/u2-l2-benchmark-comparing.json';
import {
  collectFractionsSpecLatexKeys,
  getFractionsExampleCopy,
  initFractions,
  updateFractions,
  validateFractionsLessonSpec,
  type FractionsLessonSpec,
  type FractionsPuzzleKind,
  type FractionsState,
} from '#lib/domain/exercises/fractions/index.ts';
import FractionCutPicker from '#lib/components/molecules/FractionCutPicker.svelte';
import FractionsLesson from '#lib/components/organisms/FractionsLesson.svelte';

const L1_SPEC = validateFractionsLessonSpec(rawL1Spec);
const L2_SPEC = validateFractionsLessonSpec(rawL2Spec);
const L3_SPEC = validateFractionsLessonSpec(rawL3Spec);
const L4_SPEC = validateFractionsLessonSpec(rawL4Spec);

function buildTestRenderedMathMap(spec: FractionsLessonSpec): Readonly<Record<string, string>> {
  const latexKeys = collectFractionsSpecLatexKeys(spec);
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

const TEST_MATH_MAP = buildTestRenderedMathMap(L1_SPEC);
const L2_TEST_MATH_MAP = buildTestRenderedMathMap(L2_SPEC);
const L3_TEST_MATH_MAP = buildTestRenderedMathMap(L3_SPEC);
const L4_TEST_MATH_MAP = buildTestRenderedMathMap(L4_SPEC);

function skipExampleIfNeeded(state: FractionsState): FractionsState {
  if (state.phase === 'example') {
    const [next] = updateFractions(state, { type: 'SkipExample' });
    return next;
  }
  return state;
}

function createStateAtPuzzle(targetPuzzleIndex: number): FractionsState {
  let state = skipExampleIfNeeded(initFractions(L1_SPEC));
  const solvers: ReadonlyArray<() => void> = [
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: '1/4' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: 'no' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectCut', cuts: 3 });
      [state] = updateFractions(state, { type: 'SetShadedCount', shaded: 1 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectCut', cuts: 4 });
      [state] = updateFractions(state, { type: 'SetShadedCount', shaded: 1 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: '1/5' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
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

function assertNoHorizontalOverflow(): void {
  expect(
    document.documentElement.scrollWidth,
    'Document must have 0px horizontal overflow',
  ).toBeLessThanOrEqual(window.innerWidth + 0.5);
}

function assertTopLanePillsDoNotCollide(): void {
  const pills = Array.from(document.querySelectorAll('.nl-top-lane .proof-pill'))
    .map((el) => el.getBoundingClientRect())
    .sort((a, b) => a.left - b.left);
  for (let i = 1; i < pills.length; i += 1) {
    expect(
      pills[i - 1].right,
      'Number line callout pills must not collide horizontally',
    ).toBeLessThanOrEqual(pills[i].left + 0.5);
  }
}

function assertDockButtonsContained(): void {
  const dockEl = document.querySelector('.action-dock') as HTMLElement | null;
  expect(dockEl).not.toBeNull();
  const dockRect = dockEl!.getBoundingClientRect();
  const buttons = (
    Array.from(document.querySelectorAll('.action-dock button:not(:disabled)')) as HTMLElement[]
  ).filter(
    (btn) =>
      btn.getClientRects().length > 0 &&
      getComputedStyle(btn).display !== 'none' &&
      getComputedStyle(btn).visibility !== 'hidden',
  );
  expect(buttons.length).toBeGreaterThan(0);
  for (const btn of buttons) {
    const rect = btn.getBoundingClientRect();
    expect(rect.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(rect.bottom).toBeLessThanOrEqual(dockRect.bottom + 0.5);
  }
}

async function dispatchRailDrag(
  rail: HTMLElement,
  startRatio: number,
  endRatio: number,
): Promise<void> {
  const rect = rail.getBoundingClientRect();
  const startX = rect.left + rect.width * startRatio;
  const endX = rect.left + rect.width * endRatio;
  const clientY = rect.top + rect.height / 2;
  rail.dispatchEvent(
    new PointerEvent('pointerdown', {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      clientX: startX,
      clientY,
    }),
  );
  rail.dispatchEvent(
    new PointerEvent('pointermove', {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      clientX: endX,
      clientY,
    }),
  );
  rail.dispatchEvent(
    new PointerEvent('pointerup', {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      clientX: endX,
      clientY,
    }),
  );
  await tick();
}

function createL2StateAtPuzzle(targetPuzzleIndex: number): FractionsState {
  let state = skipExampleIfNeeded(initFractions(L2_SPEC));
  const solvers: ReadonlyArray<() => void> = [
    () => {
      [state] = updateFractions(state, { type: 'SetNumberLinePos', value: 0.5 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: 'no' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SetNumberLinePos', value: 0.75 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SetNumberLinePos', value: 0.4 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SetNumberLinePos', value: 1.25 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
  ];

  for (let i = 0; i < targetPuzzleIndex; i += 1) {
    solvers[i]?.();
  }
  return state;
}

function createL3StateAtPuzzle(targetPuzzleIndex: number): FractionsState {
  let state = skipExampleIfNeeded(initFractions(L3_SPEC));
  const solvers: ReadonlyArray<() => void> = [
    () => {
      [state] = updateFractions(state, { type: 'SelectCut', cuts: 4 });
      [state] = updateFractions(state, { type: 'SetShadedCount', shaded: 2 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectCut', cuts: 6 });
      [state] = updateFractions(state, { type: 'SetShadedCount', shaded: 4 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectCut', cuts: 6 });
      [state] = updateFractions(state, { type: 'SetShadedCount', shaded: 2 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectCut', cuts: 4 });
      [state] = updateFractions(state, { type: 'SetShadedCount', shaded: 3 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectCut', cuts: 3 });
      [state] = updateFractions(state, { type: 'SetShadedCount', shaded: 2 });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
  ];

  for (let i = 0; i < targetPuzzleIndex; i += 1) {
    solvers[i]?.();
  }
  return state;
}

function createL4StateAtPuzzle(targetPuzzleIndex: number): FractionsState {
  let state = skipExampleIfNeeded(initFractions(L4_SPEC));
  const solvers: ReadonlyArray<() => void> = [
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: '4/6' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: '5/8' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: '3/5' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: '7/8' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
    () => {
      [state] = updateFractions(state, { type: 'SelectChoice', value: 'equal' });
      [state] = updateFractions(state, { type: 'SubmitAnswer' });
      [state] = updateFractions(state, { type: 'AdvancePuzzle' });
      state = skipExampleIfNeeded(state);
    },
  ];

  for (let i = 0; i < targetPuzzleIndex; i += 1) {
    solvers[i]?.();
  }
  return state;
}

function assertDuelRulerAndCalloutClean(): void {
  const firstBar = document.querySelector('[data-duel-proof] .bar-track') as HTMLElement | null;
  expect(firstBar).not.toBeNull();
  const firstBarTop = firstBar!.getBoundingClientRect().top;

  const callout = document.querySelector('[data-duel-callout]') as HTMLElement | null;
  expect(callout).not.toBeNull();
  const calloutRect = callout!.getBoundingClientRect();

  const rulerLabels = Array.from(document.querySelectorAll('[data-duel-ruler-label]'));
  expect(rulerLabels).toHaveLength(3);
  for (const label of rulerLabels) {
    const rect = label.getBoundingClientRect();
    expect(
      calloutRect.bottom,
      `Duel callout pill must stay strictly above ruler label "${label.getAttribute('data-duel-ruler-label')}"`,
    ).toBeLessThanOrEqual(rect.top + 0.5);
    expect(
      rect.bottom,
      `Duel ruler label "${label.getAttribute('data-duel-ruler-label')}" must stay strictly above top bar`,
    ).toBeLessThanOrEqual(firstBarTop + 0.5);
  }
}

function assertResidualCalipersClean(): void {
  const stageVisual = document.querySelector('.stage-visual') as HTMLElement | null;
  expect(stageVisual).not.toBeNull();
  const stageRect = stageVisual!.getBoundingClientRect();

  const barTracks = Array.from(
    document.querySelectorAll('[data-duel-proof="residual-to-one"] .bar-track'),
  ) as HTMLElement[];
  expect(barTracks).toHaveLength(2);
  const topBarRect = barTracks[0].getBoundingClientRect();
  const botBarRect = barTracks[1].getBoundingClientRect();

  const residualBoxes = Array.from(
    document.querySelectorAll('[data-residual-box="true"]'),
  ) as HTMLElement[];
  expect(residualBoxes).toHaveLength(2);
  for (let i = 0; i < residualBoxes.length; i += 1) {
    const boxRect = residualBoxes[i].getBoundingClientRect();
    const trackRect = barTracks[i].getBoundingClientRect();
    expect(boxRect.width).toBeGreaterThan(8);
    expect(boxRect.left).toBeGreaterThanOrEqual(trackRect.left - 0.5);
    expect(boxRect.right).toBeLessThanOrEqual(trackRect.right + 0.5);
  }

  const leftLabel = document.querySelector('[data-residual-label="left"]') as HTMLElement | null;
  const rightLabel = document.querySelector('[data-residual-label="right"]') as HTMLElement | null;
  expect(leftLabel).not.toBeNull();
  expect(rightLabel).not.toBeNull();
  const leftLabelRect = leftLabel!.getBoundingClientRect();
  const rightLabelRect = rightLabel!.getBoundingClientRect();

  expect(leftLabelRect.bottom).toBeLessThanOrEqual(topBarRect.top + 0.5);
  expect(rightLabelRect.top).toBeGreaterThanOrEqual(botBarRect.bottom - 0.5);
  expect(leftLabelRect.left).toBeGreaterThanOrEqual(stageRect.left - 0.5);
  expect(leftLabelRect.right).toBeLessThanOrEqual(stageRect.right + 0.5);
  expect(rightLabelRect.left).toBeGreaterThanOrEqual(stageRect.left - 0.5);
  expect(rightLabelRect.right).toBeLessThanOrEqual(stageRect.right + 0.5);
  expect(leftLabelRect.top).toBeGreaterThanOrEqual(stageRect.top - 0.5);
  expect(rightLabelRect.bottom).toBeLessThanOrEqual(stageRect.bottom + 0.5);

  const oneGuide = document.querySelector('[data-duel-guide="one-whole"]') as HTMLElement | null;
  expect(oneGuide).not.toBeNull();
  expect(oneGuide?.style.left).toBe('100%');
}

function assertLockedCutSlashGeometry(cutValue: number): void {
  const lockedBtn = document.querySelector(
    `[data-cut-value="${cutValue}"]`,
  ) as HTMLButtonElement | null;
  expect(lockedBtn, `Locked cut ${cutValue} button must exist`).not.toBeNull();
  expect(lockedBtn?.disabled).toBe(true);
  expect(lockedBtn?.getAttribute('aria-disabled')).toBe('true');
  expect(lockedBtn?.getAttribute('data-cut-locked')).toBe('true');
  expect(parseFloat(getComputedStyle(lockedBtn!).opacity)).toBeGreaterThanOrEqual(0.94);

  const slashSvg = lockedBtn?.querySelector('.cut-key-slash');
  expect(slashSvg?.getAttribute('viewBox')).toBe('0 0 48 48');
  const slashLine = lockedBtn?.querySelector('.cut-key-slash line');
  expect(slashLine?.getAttribute('x1')).toBe('10');
  expect(slashLine?.getAttribute('y1')).toBe('10');
  expect(slashLine?.getAttribute('x2')).toBe('38');
  expect(slashLine?.getAttribute('y2')).toBe('38');
  expect(lockedBtn?.querySelector('.cut-key-lock')).not.toBeNull();
}

function assertMultiSelectProofRulerAboveFirstBar(): void {
  const firstProofBar = document.querySelector(
    '[data-ms-proof="true"] .bar-track',
  ) as HTMLElement | null;
  expect(firstProofBar).not.toBeNull();
  const firstBarTop = firstProofBar!.getBoundingClientRect().top;
  const rulerLabels = Array.from(document.querySelectorAll('[data-ms-ruler-label]'));
  expect(rulerLabels).toHaveLength(3);
  for (const label of rulerLabels) {
    expect(
      label.getBoundingClientRect().bottom,
      `Multi-select ruler label "${label.getAttribute('data-ms-ruler-label')}" must stay strictly above top proof bar`,
    ).toBeLessThanOrEqual(firstBarTop + 0.5);
  }
}

async function waitForMergingSeamsToSettleZero(expectedCount: number): Promise<void> {
  const seams = Array.from(document.querySelectorAll('[data-merging-seam="true"]'));
  expect(seams).toHaveLength(expectedCount);
  await Promise.all(
    seams.flatMap((seam) =>
      seam.getAnimations().map((anim) => anim.finished.catch(() => undefined)),
    ),
  );
  for (const seam of seams) {
    expect(
      parseFloat(getComputedStyle(seam).opacity),
      'Merging odd seam must settle to computed opacity 0',
    ).toBe(0);
  }
}

async function setReducedMotionEmulation(reduced: boolean): Promise<void> {
  await cdp().send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : '' }],
  });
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

    // Clean untimed header (no Flash/Steady controls) and first-visit example on L1-P1
    await expect.element(page.getByRole('radio', { name: 'Flash' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('radio', { name: 'Steady' })).not.toBeInTheDocument();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();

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

    // L1-P2: First-visit broken-claim example, then symmetric labels and Equal fourths reveal
    await expect.element(page.getByText('2 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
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

    // L1-P3: First-visit mystery-bar example, then Cut-Picker + slider keyboard parity + Attempt-1 guard
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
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

    // Attempt-1 miss (1/4 is too short for 1/3): target '?' stays hidden while learner's submitted 1/4 shows
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('A bit too short.')).toBeVisible();
    await expect.element(page.getByText('Too short')).toBeVisible();
    expect(document.querySelectorAll('.gap-bracket')).toHaveLength(1);
    expect(document.querySelector('[data-target-badge="true"]')?.textContent?.trim()).toBe('?');
    expect(document.querySelector('[data-user-badge="true"]')?.textContent?.trim()).not.toBe('?');
    expect(
      document.querySelector('[data-user-badge="true"] .fraction-expr')?.getAttribute('aria-label'),
    ).toBe('one fourth');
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

    // L1-P4: First-visit open-constraint example, then Open Constraint (1/6 < ? < 1/3)
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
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

    // L1-P5: Repeat veiled-compare auto-skips example directly into active stage
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    await expect.element(page.getByText('Example', { exact: true })).not.toBeInTheDocument();
    await expect.element(page.getByText('Which piece is bigger: 1/9 or 1/5?')).toBeVisible();
    expect(document.querySelectorAll('[data-veiled="true"]')).toHaveLength(2);
    expect(document.querySelectorAll('.bar-seg')).toHaveLength(0);

    await page.getByRole('radio', { name: '1/5 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Sharp eye.')).toBeVisible();
    await expect.element(page.getByText('1/5 is wider than 1/9')).toBeVisible();
    expect(document.querySelectorAll('[data-veiled="false"]')).toHaveLength(2);

    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P6: First-visit order-three example, then Boss order-three (1/8, 1/5, 1/3) via keyboard
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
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

    // P1: Skip example, solve 1/4 + verify Enter submission and Continue without double-triggering
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: '1/4 is bigger' }).click();
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('status').getByText('You got it.')).toBeVisible();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByText('2 of 6')).toBeVisible();

    // P2: No
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: 'No, it is not 1/4' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P3: Exact 1/3
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('button', { name: '3 equal pieces' }).click();
    const p3Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    p3Slider?.focus();
    await userEvent.keyboard('{ArrowRight}');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('Exact match: 1/3')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P4: 1/5
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('button', { name: '5 equal pieces' }).click();
    const p4Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    p4Slider?.focus();
    await userEvent.keyboard('{ArrowRight}');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('1/6 < 1/5 < 1/3')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P5: 1/5 (auto-skipped veiled-compare example)
    await page.getByRole('radio', { name: '1/5 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P6: 1/8, 1/5, 1/3
    await page.getByRole('button', { name: 'Skip Example' }).click();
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

    // Click Skip Example then top choice button directly to confirm header never overlaps or intercepts clicks
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: '1/4 is bigger' }).click();
    await expect
      .element(page.getByRole('radio', { name: '1/4 is bigger' }))
      .toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('You got it.')).toBeVisible();

    // Advance to L1-P2 on Mobile Landscape (844x390), skip example, and verify Continue stays inside 134px dock
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Skip Example' }).click();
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

  it('enforces bare pre-commit rails, keyboard-from-0 parity, Attempt-1 non-spoiling landmarks, tick-mistake counterexample, and 0..2 crossing across all 6 Unit 1 Lesson 2 puzzles', async () => {
    await page.viewport(1280, 900);
    render(FractionsLesson, {
      spec: L2_SPEC,
      renderedMathMap: L2_TEST_MATH_MAP,
      isGuest: true,
      exitHref: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
      courseHref: '/learn/math/fractions-decimals-percentages',
      courseTitle: 'Fractions, Decimals & Percentages',
    });

    // Clean untimed header and first-visit number-line example
    await expect.element(page.getByRole('radio', { name: 'Flash' })).not.toBeInTheDocument();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();

    // L2-P1: Bare 0..1 pre-commit has 0 ghost pins, 0 interior/proof ticks, 0 hop arcs, 0 numeric readout
    await expect.element(page.getByText('Place 1/2 on the number line.')).toBeVisible();
    expect(document.querySelectorAll('[data-nl-pin]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-nl-tick="major"]')).toHaveLength(2);
    expect(
      document.querySelectorAll(
        '[data-nl-tick="interior"], [data-nl-tick="proof"], [data-nl-tick="attempt1-landmark"], [data-nl-tick="target"]',
      ),
    ).toHaveLength(0);
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(0);
    expect(document.querySelectorAll('.nl-top-lane .proof-pill')).toHaveLength(0);
    await expect.element(page.getByRole('button', { name: 'Check' })).toBeDisabled();
    await expect.element(page.getByRole('button', { name: 'Start Over' })).toBeDisabled();
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();

    // Keyboard ArrowRight starts from 0 (NOT 50%), supports Shift fine steps, Home/End, and retains focus
    const p1Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(p1Slider).not.toBeNull();
    expect(p1Slider?.getAttribute('aria-valuemin')).toBe('0');
    expect(p1Slider?.getAttribute('aria-valuemax')).toBe('1');
    expect(p1Slider?.getAttribute('aria-valuenow')).toBe('0');
    expect(p1Slider?.getAttribute('aria-valuetext')).toBe('Pin not placed yet');

    p1Slider?.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(p1Slider);
    expect(p1Slider?.getAttribute('aria-valuenow')).toBe('0.05');
    expect(p1Slider?.getAttribute('aria-valuetext')).toBe('Pin placed on number line');
    expect(document.querySelectorAll('[data-nl-pin="user"]')).toHaveLength(1);

    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(document.activeElement).toBe(p1Slider);
    expect(p1Slider?.getAttribute('aria-valuenow')).toBe('0.06');

    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(p1Slider);
    expect(p1Slider?.getAttribute('aria-valuenow')).toBe('1');

    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(p1Slider);
    expect(p1Slider?.getAttribute('aria-valuenow')).toBe('0');

    // Step to 0.30 and press Enter directly on slider -> Attempt-1 non-spoiling miss
    for (let step = 0; step < 6; step += 1) {
      await userEvent.keyboard('{ArrowRight}');
      expect(document.activeElement).toBe(p1Slider);
    }
    expect(p1Slider?.getAttribute('aria-valuenow')).toBe('0.3');

    await userEvent.keyboard('{Enter}');
    await expect
      .element(page.getByRole('status').getByText('A little too far left.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-nl-span-highlight="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(0);
    expect(
      document.querySelectorAll('[data-nl-tick="proof"], [data-nl-tick="target"]'),
    ).toHaveLength(0);

    // Press Enter on slider in feedback -> Try Again without double-triggering
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('button', { name: 'Check' })).toBeVisible();
    expect(document.activeElement).toBe(p1Slider);

    // Step 0.30 -> 0.50 and press Enter -> Attempt-2 solve reveals 2 equal hop arcs
    for (let step = 0; step < 4; step += 1) {
      await userEvent.keyboard('{ArrowRight}');
    }
    expect(p1Slider?.getAttribute('aria-valuenow')).toBe('0.5');
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('status').getByText('Dead center.')).toBeVisible();
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(2);
    expect(document.querySelectorAll('[data-nl-tick="target"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-nl-proof-pill="target"]')).toHaveLength(1);
    assertZeroDuplicateSvgIds();

    // Press Enter on slider in correct feedback -> advances cleanly to 2 of 6 without skipping
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByText('2 of 6')).toBeVisible();

    // L2-P2: Leo's tick-mistake counterexample (after skipping first-visit tick-mistake example)
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect
      .element(page.getByText('Leo drew 4 ticks between 0 and 1 and put his pin on the 4th tick.'))
      .toBeVisible();
    await expect.element(page.getByText('Wait, is that really 1/4?')).toBeVisible();
    expect(document.querySelectorAll('[data-nl-tick="interior"]')).toHaveLength(4);
    expect(document.querySelectorAll('[data-nl-pin="leo"]')).toHaveLength(1);
    await expect.element(page.getByText('1/4 ?')).toBeVisible();
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(0);
    await expect.element(page.getByText('True 1/4')).not.toBeInTheDocument();
    assertTypographyAndTouchTargets();

    await page.getByRole('radio', { name: 'No, count equal spaces not ticks' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Great catch.')).toBeVisible();
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(5);
    expect(document.querySelectorAll('[data-hop-tone="amber"]')).toHaveLength(4);
    expect(document.querySelectorAll('[data-hop-tone="muted"]')).toHaveLength(1);
    await expect.element(page.getByText('True 1/4')).toBeVisible();
    await expect.element(page.getByText('Pin is 4/5 (5 spaces)')).toBeVisible();
    const truePin = document.querySelector('[data-nl-pin="true-target"]') as HTMLElement | null;
    expect(truePin?.style.left).toBe('25%');
    assertTopLanePillsDoNotCollide();

    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P3: Place 3/4 -> Attempt-1 miss far off shows 1/2 landmark without leaking hop arcs or 3/4 tick
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    const p3Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(p3Slider).not.toBeNull();
    p3Slider?.focus();
    for (let step = 0; step < 4; step += 1) {
      await userEvent.keyboard('{ArrowRight}');
    }
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Too far left.')).toBeVisible();
    const halfLandmarkTick = document.querySelector(
      '[data-nl-tick="attempt1-landmark"]',
    ) as HTMLElement | null;
    expect(halfLandmarkTick).not.toBeNull();
    expect(halfLandmarkTick?.style.left).toBe('50%');
    expect(document.querySelector('[data-nl-landmark-pill="true"]')).not.toBeNull();
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(0);
    expect(
      document.querySelectorAll('[data-nl-tick="proof"], [data-nl-tick="target"]'),
    ).toHaveLength(0);

    // Retry and solve 3/4 -> 3 equal hop arcs
    await page.getByRole('button', { name: 'Try Again' }).click();
    p3Slider?.focus();
    for (let step = 0; step < 11; step += 1) {
      await userEvent.keyboard('{ArrowRight}');
    }
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Right on target.')).toBeVisible();
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(3);

    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P4: Place 2/5 via pointer drag + Start Over reset + pointer placement
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    const p4Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(p4Slider).not.toBeNull();
    await dispatchRailDrag(p4Slider!, 0.1, 0.4);
    expect(document.querySelectorAll('[data-nl-pin="user"]')).toHaveLength(1);
    await page.getByRole('button', { name: 'Start Over' }).click();
    expect(document.querySelectorAll('[data-nl-pin="user"]')).toHaveLength(0);
    await expect.element(page.getByRole('button', { name: 'Check' })).toBeDisabled();

    await dispatchRailDrag(p4Slider!, 0.2, 0.4);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Spot on.')).toBeVisible();
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(2);

    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P5: Place 5/4 on bare 0..2 -> Attempt-1 miss below 1 shows 4/4 = 1 landmark, solve reveals 5 arcs crossing 1
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    expect(document.querySelectorAll('[data-nl-tick="major"]')).toHaveLength(3);
    const p5Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(p5Slider?.getAttribute('aria-valuemax')).toBe('2');

    await dispatchRailDrag(p5Slider!, 0.2, 0.4);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Keep going past 1.')).toBeVisible();
    await expect.element(page.getByText('4/4 = 1')).toBeVisible();
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(0);

    await page.getByRole('button', { name: 'Try Again' }).click();
    await dispatchRailDrag(p5Slider!, 0.4, 0.625);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Well done.')).toBeVisible();
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(5);
    expect(document.querySelectorAll('[data-hop-tone="leaf"]')).toHaveLength(4);
    expect(document.querySelectorAll('[data-hop-tone="sky"]')).toHaveLength(1);
    await expect.element(page.getByText('4/4 = 1')).toBeVisible();
    assertTopLanePillsDoNotCollide();

    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P6: 3/2 on 0..2
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    const p6Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    await dispatchRailDrag(p6Slider!, 0.5, 0.75);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Right past 1 whole.')).toBeVisible();
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(3);
    expect(document.querySelectorAll('[data-hop-tone="leaf"]')).toHaveLength(2);
    expect(document.querySelectorAll('[data-hop-tone="sky"]')).toHaveLength(1);
    await expect.element(page.getByText('2/2 = 1')).toBeVisible();
    assertTopLanePillsDoNotCollide();
    assertZeroDuplicateSvgIds();

    await page.getByRole('button', { name: 'Continue' }).click();

    // 3 of 6 first-try -> Growing completion with zero raw numeric scores
    await expect.element(page.getByRole('heading', { name: 'Good practice!' })).toBeVisible();
    await expect.element(page.getByText(/%|\/\s*6/)).not.toBeInTheDocument();
    assertTypographyAndTouchTargets();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('solves all 6 Unit 1 Lesson 2 puzzles on first try into Strong completion with zero raw percentages', async () => {
    await page.viewport(1280, 900);
    render(FractionsLesson, {
      spec: L2_SPEC,
      renderedMathMap: L2_TEST_MATH_MAP,
      isGuest: true,
      exitHref: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
      courseHref: '/learn/math/fractions-decimals-percentages',
      courseTitle: 'Fractions, Decimals & Percentages',
    });

    // L2-P1: Skip first-visit number-line example, place 1/2
    await page.getByRole('button', { name: 'Skip Example' }).click();
    const p1 = document.querySelector('[role="slider"]') as HTMLElement;
    await dispatchRailDrag(p1, 0.2, 0.5);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Dead center.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P2: Skip first-visit tick-mistake example, answer No
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: 'No, count equal spaces not ticks' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Great catch.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P3: 3/4
    const p3 = document.querySelector('[role="slider"]') as HTMLElement;
    await dispatchRailDrag(p3, 0.5, 0.75);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Right on target.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P4: 2/5
    const p4 = document.querySelector('[role="slider"]') as HTMLElement;
    await dispatchRailDrag(p4, 0.2, 0.4);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Spot on.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P5: 5/4 (0.625 of 0..2)
    const p5 = document.querySelector('[role="slider"]') as HTMLElement;
    await dispatchRailDrag(p5, 0.5, 0.625);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Well done.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P6: 3/2 (0.75 of 0..2)
    const p6 = document.querySelector('[role="slider"]') as HTMLElement;
    await dispatchRailDrag(p6, 0.5, 0.75);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Right past 1 whole.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Strong completion with zero raw percentages and course return link
    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect
      .element(
        page.getByText(
          'You counted equal spaces instead of tick marks and placed fractions cleanly past 1.',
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

  it('maintains >= 44px rail hit targets, non-colliding pills, 0px overflow, and Mobile Landscape dock containment across Lesson 2 in Light and Dark themes', async () => {
    // Mobile Portrait (390x844) in Dark theme on L2-P2 and L2-P5
    document.documentElement.dataset.theme = 'dark';
    await page.viewport(390, 844);

    const p2Portrait = await render(FractionsLesson, {
      spec: L2_SPEC,
      initialState: createL2StateAtPuzzle(1),
      renderedMathMap: L2_TEST_MATH_MAP,
      isGuest: true,
    });
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    await page.getByRole('radio', { name: 'No, count equal spaces not ticks' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('True 1/4')).toBeVisible();
    await expect.element(page.getByText('Pin is 4/5 (5 spaces)')).toBeVisible();
    assertTopLanePillsDoNotCollide();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await p2Portrait.unmount();

    const p5Portrait = await render(FractionsLesson, {
      spec: L2_SPEC,
      initialState: createL2StateAtPuzzle(4),
      renderedMathMap: L2_TEST_MATH_MAP,
      isGuest: true,
    });
    const portraitRail = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(portraitRail).not.toBeNull();
    expect(portraitRail!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44 - 0.5);
    await dispatchRailDrag(portraitRail!, 0.5, 0.625);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('4/4 = 1')).toBeVisible();
    assertTopLanePillsDoNotCollide();
    assertNoHorizontalOverflow();
    await p5Portrait.unmount();

    // Mobile Landscape (844x390) in Light theme across L2-P1 (Attempt-2 reveal-miss) and L2-P2 (longest copy)
    document.documentElement.dataset.theme = 'light';
    await page.viewport(844, 390);

    const landscapeView = await render(FractionsLesson, {
      spec: L2_SPEC,
      renderedMathMap: L2_TEST_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: 'Skip Example' }).click();

    const landscapeRail = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(landscapeRail).not.toBeNull();
    expect(landscapeRail!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44 - 0.5);
    assertNoHorizontalOverflow();

    // Attempt-1 miss + Attempt-2 reveal-miss on L2-P1 confirms target marker + dock containment
    await dispatchRailDrag(landscapeRail!, 0.1, 0.2);
    await page.getByRole('button', { name: 'Check' }).click();
    assertDockButtonsContained();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    expect(document.querySelectorAll('[data-hop-arc]')).toHaveLength(2);
    expect(document.querySelectorAll('[data-nl-pin="target"]')).toHaveLength(1);
    assertDockButtonsContained();
    assertNoHorizontalOverflow();

    // Advance to L2-P2 on Mobile Landscape and verify longest feedback copy keeps Continue inside dock
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: 'No, count equal spaces not ticks' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Great catch.')).toBeVisible();
    assertDockButtonsContained();
    assertTopLanePillsDoNotCollide();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();

    await landscapeView.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('enforces anti-spoiler equiv-bar guards, locked-cut slash and keyboard skip, overlay cuts, simplification seam merge, and multi-select 1/2 boss proof across all 6 Unit 2 Lesson 1 puzzles', async () => {
    await page.viewport(1280, 900);
    render(FractionsLesson, {
      spec: L3_SPEC,
      renderedMathMap: L3_TEST_MATH_MAP,
      isGuest: true,
      exitHref: '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
      courseHref: '/learn/math/fractions-decimals-percentages',
      courseTitle: 'Fractions, Decimals & Percentages',
    });

    // Clean untimed header and first-visit equiv-bar example
    await expect.element(page.getByRole('radio', { name: 'Flash' })).not.toBeInTheDocument();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();

    // L3-P1 (1/2 = 2/4): zero pre-commit alignment laser, zero overlay cuts, zero auto-shading on cut change
    await expect
      .element(page.getByText('Cut the bottom bar into fourths and shade the same amount as 1/2.'))
      .toBeVisible();
    expect(document.querySelectorAll('[data-lock-line="true"]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-overlay-seam="true"]')).toHaveLength(0);
    expect(document.querySelectorAll('.gap-bracket')).toHaveLength(0);
    await expect.element(page.getByRole('button', { name: 'Check' })).toBeDisabled();
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();

    // Attempt-1 wrong-cuts (cuts=2, shaded=1): bars stay separated without lock line or gap bracket
    const p1Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(p1Slider).not.toBeNull();
    p1Slider?.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(p1Slider);
    expect(p1Slider?.getAttribute('aria-valuenow')).toBe('1');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Check the cuts.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(document.querySelector('.bar-row--user.is-slid-row')).toBeNull();
    expect(document.querySelectorAll('[data-lock-line="true"]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-overlay-seam="true"]')).toHaveLength(0);
    expect(document.querySelectorAll('.gap-bracket')).toHaveLength(0);

    // Retry -> pick 4 cuts (zero auto-shading: remains 1), submit Attempt-2 miss -> auto-reveals 2/4 proof bar + top overlay cuts
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: '4 equal pieces' }).click();
    const p1SliderAfterCut = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(p1SliderAfterCut?.getAttribute('aria-valuenow')).toBe('1');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Here is the equal match: 2/4.'))
      .toBeVisible();
    await expect.element(page.getByText('1/2 = 2/4')).toBeVisible();
    expect(document.querySelector('.bar-row--user.is-slid-row')).not.toBeNull();
    expect(document.querySelectorAll('.gap-bracket')).toHaveLength(0);
    expect(document.querySelectorAll('[data-lock-line="true"]')).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-equiv-ref-row="true"] [data-overlay-seam="true"]'),
    ).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-equiv-user-row="true"] [data-overlay-seam="true"]'),
    ).toHaveLength(0);

    // Retry -> shade to 2/4 -> solve reveals Leaf lock line + 1/2 = 2/4 callout + 2 dashed overlay cuts on top bar
    await page.getByRole('button', { name: 'Try Again' }).click();
    const p1SliderSolve = document.querySelector('[role="slider"]') as HTMLElement | null;
    p1SliderSolve?.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(p1SliderSolve?.getAttribute('aria-valuenow')).toBe('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Same length.')).toBeVisible();
    await expect.element(page.getByText('1/2 = 2/4')).toBeVisible();
    expect(document.querySelectorAll('[data-lock-line="true"]')).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-equiv-ref-row="true"] [data-overlay-seam="true"]'),
    ).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-equiv-user-row="true"] [data-overlay-seam="true"]'),
    ).toHaveLength(0);
    assertZeroDuplicateSvgIds();

    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P2 (2/3 without thirds): locked 3 slash + Arrow skip without focus loss + zero auto-shading + solve via 4/6
    await expect.element(page.getByText('2 of 6')).toBeVisible();
    assertLockedCutSlashGeometry(3);
    expect(document.querySelectorAll('[data-lock-line="true"]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-overlay-seam="true"]')).toHaveLength(0);

    const p2Cut2 = document.querySelector('[data-cut-value="2"]') as HTMLButtonElement | null;
    p2Cut2?.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('data-cut-value')).toBe('4');
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement?.getAttribute('data-cut-value')).toBe('2');
    await page.getByRole('button', { name: '6 equal pieces' }).click();
    const p2Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(p2Slider?.getAttribute('aria-valuenow')).toBe('0');
    p2Slider?.focus();
    await userEvent.keyboard('4');
    expect(document.activeElement).toBe(p2Slider);
    expect(p2Slider?.getAttribute('aria-valuenow')).toBe('4');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Great discovery.')).toBeVisible();
    await expect.element(page.getByText('2/3 = 4/6')).toBeVisible();
    expect(document.querySelectorAll('[data-lock-line="true"]')).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-equiv-ref-row="true"] [data-overlay-seam="true"]'),
    ).toHaveLength(3);
    expect(
      document.querySelectorAll('[data-equiv-user-row="true"] [data-overlay-seam="true"]'),
    ).toHaveLength(0);

    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P3 (1/3 without thirds): locked 3 slash + Arrow skip + solve via 2/6
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    assertLockedCutSlashGeometry(3);
    const p3Cut2 = document.querySelector('[data-cut-value="2"]') as HTMLButtonElement | null;
    p3Cut2?.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('data-cut-value')).toBe('4');

    await page.getByRole('button', { name: '6 equal pieces' }).click();
    const p3Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    p3Slider?.focus();
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Great discovery.')).toBeVisible();
    await expect.element(page.getByText('1/3 = 2/6')).toBeVisible();
    expect(document.querySelectorAll('[data-lock-line="true"]')).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-equiv-ref-row="true"] [data-overlay-seam="true"]'),
    ).toHaveLength(3);
    expect(
      document.querySelectorAll('[data-equiv-user-row="true"] [data-overlay-seam="true"]'),
    ).toHaveLength(0);

    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P4 (6/8 -> 3/4): locked 8 slash + End skips 8 to 7 + standard-motion odd-seam merge settles to opacity 0
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    assertLockedCutSlashGeometry(8);
    const p4Cut2 = document.querySelector('[data-cut-value="2"]') as HTMLButtonElement | null;
    p4Cut2?.focus();
    await userEvent.keyboard('{End}');
    expect(document.activeElement?.getAttribute('data-cut-value')).toBe('7');

    await page.getByRole('button', { name: '4 equal pieces' }).click();
    const p4Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    p4Slider?.focus();
    await userEvent.keyboard('3');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Clean simplification.')).toBeVisible();
    await expect.element(page.getByText('6/8 = 3/4')).toBeVisible();
    expect(document.querySelectorAll('[data-lock-line="true"]')).toHaveLength(1);
    await waitForMergingSeamsToSettleZero(4);

    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P5 (4/6 -> 2/3): locked 6 slash + End skips 6 to 5 + odd-seam merge settles to opacity 0
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    assertLockedCutSlashGeometry(6);
    const p5Cut2 = document.querySelector('[data-cut-value="2"]') as HTMLButtonElement | null;
    p5Cut2?.focus();
    await userEvent.keyboard('{End}');
    expect(document.activeElement?.getAttribute('data-cut-value')).toBe('5');

    await page.getByRole('button', { name: '3 equal pieces' }).click();
    const p5Slider = document.querySelector('[role="slider"]') as HTMLElement | null;
    p5Slider?.focus();
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Clean simplification.')).toBeVisible();
    await expect.element(page.getByText('4/6 = 2/3')).toBeVisible();
    await waitForMergingSeamsToSettleZero(3);

    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P6 Boss (multi-select-equiv): first-visit example, then zero proof bars pre-commit & on Attempt-1 retry
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect.element(page.getByText('Pick every fraction equal to 1/2.')).toBeVisible();
    expect(document.querySelectorAll('[data-ms-proof="true"]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-ms-proof-row]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-shortfall-box="true"]')).toHaveLength(0);
    await expect.element(page.getByRole('button', { name: 'Check' })).toBeDisabled();
    await expect.element(page.getByRole('button', { name: 'Start Over' })).toBeDisabled();

    const msCards = Array.from(document.querySelectorAll('[data-ms-option]')) as HTMLElement[];
    expect(msCards).toHaveLength(4);
    for (const card of msCards) {
      expect(card.getBoundingClientRect().height).toBeGreaterThanOrEqual(56 - 0.5);
      expect(card.getAttribute('aria-pressed')).toBe('false');
    }
    assertTypographyAndTouchTargets();
    assertZeroDuplicateSvgIds();

    // Attempt-1 miss (2/4 only) keeps proof bars completely absent from DOM
    await page.getByRole('button', { name: 'two fourths' }).click();
    expect(document.querySelector('[data-ms-option="2/4"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Keep looking.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-ms-proof="true"]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-ms-proof-row]')).toHaveLength(0);

    // Retry -> test Arrow/Space/1..4 keyboard parity + Start Over -> solve with 2/4, 4/8, 3/6
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Start Over' }).click();
    expect(document.querySelector('[data-ms-option="2/4"]')?.getAttribute('aria-pressed')).toBe(
      'false',
    );

    const tile0 = document.querySelector('[data-ms-option="2/4"]') as HTMLButtonElement | null;
    tile0?.focus();
    await userEvent.keyboard('{Space}');
    expect(document.activeElement).toBe(tile0);
    expect(tile0?.getAttribute('aria-pressed')).toBe('true');

    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('data-ms-option')).toBe('3/8');
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('data-ms-option')).toBe('4/8');
    await userEvent.keyboard('{Enter}');
    expect(document.activeElement?.getAttribute('data-ms-option')).toBe('4/8');
    expect(document.querySelector('[data-ms-option="4/8"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );

    await userEvent.keyboard('4');
    expect(document.activeElement?.getAttribute('data-ms-option')).toBe('3/6');
    expect(document.querySelector('[data-ms-option="3/6"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );

    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('All matches found.')).toBeVisible();
    expect(document.querySelectorAll('[data-ms-proof="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-ms-proof-row]')).toHaveLength(4);
    expect(document.querySelectorAll('[data-half-landmark-line="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-shortfall-box="true"]')).toHaveLength(1);
    expect(
      document.querySelector('[data-ms-proof-row="3/8"] [data-shortfall-box="true"]'),
    ).not.toBeNull();
    assertMultiSelectProofRulerAboveFirstBar();
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();

    await page.getByRole('button', { name: 'Continue' }).click();

    // 4 of 6 first-try -> Growing completion with zero raw percentages
    await expect.element(page.getByRole('heading', { name: 'Good practice!' })).toBeVisible();
    await expect.element(page.getByText(/%|\/\s*6/)).not.toBeInTheDocument();
    assertTypographyAndTouchTargets();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('completes all 6 Unit 2 Lesson 1 puzzles on first try into Strong completion including 6/9 on L3-P2 and keyboard 1-3-4 on L3-P6', async () => {
    await page.viewport(1280, 900);
    render(FractionsLesson, {
      spec: L3_SPEC,
      renderedMathMap: L3_TEST_MATH_MAP,
      isGuest: true,
      exitHref: '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
      courseHref: '/learn/math/fractions-decimals-percentages',
      courseTitle: 'Fractions, Decimals & Percentages',
    });

    // L3-P1: Skip example, solve 2/4
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('button', { name: '4 equal pieces' }).click();
    (document.querySelector('[role="slider"]') as HTMLElement).focus();
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('1/2 = 2/4')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P2: 6/9 (alternate valid refinement without thirds)
    await page.getByRole('button', { name: '9 equal pieces' }).click();
    (document.querySelector('[role="slider"]') as HTMLElement).focus();
    await userEvent.keyboard('6');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('2/3 = 6/9')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P3: 2/6
    await page.getByRole('button', { name: '6 equal pieces' }).click();
    (document.querySelector('[role="slider"]') as HTMLElement).focus();
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('1/3 = 2/6')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P4: 3/4
    await page.getByRole('button', { name: '4 equal pieces' }).click();
    (document.querySelector('[role="slider"]') as HTMLElement).focus();
    await userEvent.keyboard('3');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('6/8 = 3/4')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P5: 2/3
    await page.getByRole('button', { name: '3 equal pieces' }).click();
    (document.querySelector('[role="slider"]') as HTMLElement).focus();
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('4/6 = 2/3')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P6: Skip example, solve 2/4, 4/8, 3/6 via number keys 1, 3, 4
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await userEvent.keyboard('1');
    await userEvent.keyboard('3');
    await userEvent.keyboard('4');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('All matches found.')).toBeVisible();
    assertMultiSelectProofRulerAboveFirstBar();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Strong completion with zero raw percentages and course return link
    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect
      .element(
        page.getByText(
          'You split, simplified, and matched equivalent fractions without relying on hints.',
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

  it('settles simplification odd-seam merge to opacity 0 under prefers-reduced-motion: reduce and preserves responsive Light/Dark Mobile Portrait & Landscape containment for Unit 2 Lesson 1', async () => {
    // Verify prefers-reduced-motion: reduce immediately ends odd merging seams at opacity 0 on L3-P4 and L3-P5
    await page.viewport(1280, 900);
    await setReducedMotionEmulation(true);
    try {
      expect(window.matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);

      const p4Reduced = await render(FractionsLesson, {
        spec: L3_SPEC,
        initialState: createL3StateAtPuzzle(3),
        renderedMathMap: L3_TEST_MATH_MAP,
        isGuest: true,
      });

      await page.getByRole('button', { name: '4 equal pieces' }).click();
      (document.querySelector('[role="slider"]') as HTMLElement).focus();
      await userEvent.keyboard('3');
      await page.getByRole('button', { name: 'Check' }).click();
      await expect.element(page.getByText('6/8 = 3/4')).toBeVisible();

      const p4Seams = Array.from(document.querySelectorAll('[data-merging-seam="true"]'));
      expect(p4Seams).toHaveLength(4);
      for (const seam of p4Seams) {
        const style = getComputedStyle(seam);
        expect(style.animationName).toBe('none');
        expect(parseFloat(style.opacity)).toBe(0);
      }
      const p4LockLine = document.querySelector('[data-lock-line="true"]') as HTMLElement | null;
      expect(p4LockLine).not.toBeNull();
      expect(getComputedStyle(p4LockLine!).animationName).toBe('none');

      // Advance to L3-P5 under reduced motion and verify 3 odd seams immediately have opacity 0
      await page.getByRole('button', { name: 'Continue' }).click();
      await page.getByRole('button', { name: '3 equal pieces' }).click();
      (document.querySelector('[role="slider"]') as HTMLElement).focus();
      await userEvent.keyboard('2');
      await page.getByRole('button', { name: 'Check' }).click();
      await expect.element(page.getByText('4/6 = 2/3')).toBeVisible();

      const p5Seams = Array.from(document.querySelectorAll('[data-merging-seam="true"]'));
      expect(p5Seams).toHaveLength(3);
      for (const seam of p5Seams) {
        const style = getComputedStyle(seam);
        expect(style.animationName).toBe('none');
        expect(parseFloat(style.opacity)).toBe(0);
      }
      await p4Reduced.unmount();
    } finally {
      await setReducedMotionEmulation(false);
    }

    // Dark theme Mobile Portrait (390x844): L3-P2 locked cut + slider >= 44px & L3-P6 4-bar proof ruler clearance
    document.documentElement.dataset.theme = 'dark';
    await page.viewport(390, 844);

    const p2Portrait = await render(FractionsLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(1),
      renderedMathMap: L3_TEST_MATH_MAP,
      isGuest: true,
    });
    assertLockedCutSlashGeometry(3);
    const p2PortraitSlider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(p2PortraitSlider?.getBoundingClientRect().height ?? 0).toBeGreaterThanOrEqual(44 - 0.5);
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await p2Portrait.unmount();

    const p6Portrait = await render(FractionsLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(5),
      renderedMathMap: L3_TEST_MATH_MAP,
      isGuest: true,
    });
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    await userEvent.keyboard('1');
    await userEvent.keyboard('3');
    await userEvent.keyboard('4');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('All matches found.')).toBeVisible();
    assertMultiSelectProofRulerAboveFirstBar();
    expect(document.querySelectorAll('[data-shortfall-box="true"]')).toHaveLength(1);
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await p6Portrait.unmount();

    // Light theme Mobile Landscape (844x390): L3-P2 slider >= 44px & L3-P6 4-bar proof + dock containment
    document.documentElement.dataset.theme = 'light';
    await page.viewport(844, 390);

    const p2Landscape = await render(FractionsLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(1),
      renderedMathMap: L3_TEST_MATH_MAP,
      isGuest: true,
    });
    assertLockedCutSlashGeometry(3);
    const p2LandscapeSlider = document.querySelector('[role="slider"]') as HTMLElement | null;
    expect(p2LandscapeSlider?.getBoundingClientRect().height ?? 0).toBeGreaterThanOrEqual(44 - 0.5);
    assertNoHorizontalOverflow();
    await page.getByRole('button', { name: '6 equal pieces' }).click();
    p2LandscapeSlider?.focus();
    await userEvent.keyboard('4');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Great discovery.')).toBeVisible();
    assertDockButtonsContained();
    assertNoHorizontalOverflow();
    await p2Landscape.unmount();

    const p6Landscape = await render(FractionsLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(5),
      renderedMathMap: L3_TEST_MATH_MAP,
      isGuest: true,
    });
    for (const card of Array.from(document.querySelectorAll('[data-ms-option]'))) {
      expect(card.getBoundingClientRect().height).toBeGreaterThanOrEqual(56 - 0.5);
    }
    assertNoHorizontalOverflow();
    await userEvent.keyboard('1');
    await userEvent.keyboard('3');
    await userEvent.keyboard('4');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('All matches found.')).toBeVisible();
    assertMultiSelectProofRulerAboveFirstBar();
    expect(document.querySelectorAll('[data-shortfall-box="true"]')).toHaveLength(1);
    assertDockButtonsContained();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await p6Landscape.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('enforces anti-spoiler duel cards, half-landmark splits, veiled fifths vs eighths, residual-to-1 calipers, equal-half lock, and Boss ordering across all 6 Unit 2 Lesson 2 puzzles', async () => {
    await page.viewport(1280, 900);
    render(FractionsLesson, {
      spec: L4_SPEC,
      renderedMathMap: L4_TEST_MATH_MAP,
      isGuest: true,
      exitHref: '/learn/math/fractions-decimals-percentages/benchmark-comparing',
      courseHref: '/learn/math/fractions-decimals-percentages',
      courseTitle: 'Fractions, Decimals & Percentages',
      nextLesson: null,
    });

    // Clean untimed header and first-visit duel-compare example
    await expect.element(page.getByRole('radio', { name: 'Flash' })).not.toBeInTheDocument();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();

    // L4-P1 (3/8 vs 4/6): 2 duel cards with "vs", SSR KaTeX, and ZERO bars pre-commit
    await expect.element(page.getByText('Which fraction is bigger: 3/8 or 4/6?')).toBeVisible();
    expect(document.querySelectorAll('[data-duel-cards="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-duel-card]')).toHaveLength(2);
    expect(document.querySelector('[data-duel-vs="true"]')?.textContent?.trim()).toBe('vs');
    expect(document.querySelectorAll('[data-duel-proof]')).toHaveLength(0);
    expect(document.querySelectorAll('.bar-track')).toHaveLength(0);
    expect(document.querySelectorAll('.bar-seg')).toHaveLength(0);
    expect(document.querySelectorAll('.residual-box')).toHaveLength(0);
    await expect.element(page.getByRole('button', { name: 'Check' })).toBeDisabled();
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();

    // Keyboard '1' selects 3/8 without losing focus; Enter submits Attempt-1 miss with ZERO bars leaked
    await userEvent.keyboard('1');
    expect(document.activeElement?.textContent?.trim()).toBe('3/8 is bigger');
    expect(document.activeElement?.getAttribute('aria-checked')).toBe('true');

    await userEvent.keyboard('{Enter}');
    await expect
      .element(page.getByRole('status').getByText('Try using 1/2 as a landmark.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-duel-cards="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-duel-proof]')).toHaveLength(0);
    expect(document.querySelectorAll('.bar-track')).toHaveLength(0);

    // Retry -> keyboard '1' + ArrowRight selects 4/6 without focus loss -> Enter solves and reveals half-landmark proof
    await page.getByRole('button', { name: 'Try Again' }).click();
    await userEvent.keyboard('1');
    expect(document.activeElement?.textContent?.trim()).toBe('3/8 is bigger');
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.textContent?.trim()).toBe('4/6 is bigger');
    expect(document.activeElement?.getAttribute('aria-checked')).toBe('true');

    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('status').getByText('Smart landmark check.')).toBeVisible();
    expect(document.querySelectorAll('[data-duel-cards="true"]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-duel-proof="half-landmark"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-duel-proof="half-landmark"] .bar-track')).toHaveLength(
      2,
    );
    expect(document.querySelectorAll('[data-duel-guide="half-landmark"]')).toHaveLength(1);
    await expect.element(page.getByText('3/8 < 1/2 < 4/6')).toBeVisible();
    assertDuelRulerAndCalloutClean();
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();

    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P2 (5/8 vs 2/5): 0 bars pre-commit, keyboard '1' + Enter solves with 2/5 < 1/2 < 5/8 and non-overlapping ruler
    await expect.element(page.getByText('2 of 6')).toBeVisible();
    await expect.element(page.getByText('Which fraction is bigger: 5/8 or 2/5?')).toBeVisible();
    expect(document.querySelectorAll('[data-duel-cards="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('.bar-track')).toHaveLength(0);

    await userEvent.keyboard('1');
    expect(document.activeElement?.textContent?.trim()).toBe('5/8 is bigger');
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('status').getByText('Clean split.')).toBeVisible();
    expect(document.querySelectorAll('[data-duel-proof="half-landmark"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-duel-guide="half-landmark"]')).toHaveLength(1);
    await expect.element(page.getByText('2/5 < 1/2 < 5/8')).toBeVisible();
    assertDuelRulerAndCalloutClean();
    assertZeroDuplicateSvgIds();

    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P3 (veiled-compare 3/5 vs 3/8): first-visit example, then 0 pre-commit shutter segments/cuts
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect
      .element(page.getByText('Both have 3 pieces. Which is bigger: 3/5 or 3/8?'))
      .toBeVisible();
    expect(document.querySelectorAll('[data-veiled="true"]')).toHaveLength(2);
    expect(document.querySelectorAll('.bar-seg')).toHaveLength(0);
    expect(document.querySelectorAll('.cut-seam')).toHaveLength(0);
    assertZeroDuplicateSvgIds();

    // Attempt-1 miss keeps shutters closed with 0 segments/cuts
    await page.getByRole('radio', { name: '3/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Compare the piece sizes.'))
      .toBeVisible();
    expect(document.querySelectorAll('[data-veiled="true"]')).toHaveLength(2);
    expect(document.querySelectorAll('.bar-seg')).toHaveLength(0);
    expect(document.querySelectorAll('.cut-seam')).toHaveLength(0);

    // Retry and solve reveals 5 fifths (3 shaded) vs 8 eighths (3 shaded)
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: '3/5 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Same count, bigger pieces.'))
      .toBeVisible();
    await expect.element(page.getByText('3 wider fifths beat 3 eighths')).toBeVisible();
    expect(document.querySelectorAll('[data-veiled="false"]')).toHaveLength(2);
    expect(document.querySelectorAll('.bar-seg')).toHaveLength(13);
    expect(document.querySelectorAll('.bar-seg--leaf')).toHaveLength(3);
    expect(document.querySelectorAll('.bar-seg--sky')).toHaveLength(3);
    assertZeroDuplicateSvgIds();

    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P4 (residual-to-one 5/6 vs 7/8): 0 bars pre-commit & Attempt-1 retry; Solve reveals 1/6 left & 1/8 left calipers
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    await expect
      .element(page.getByText('Both are 1 piece short of 1 whole. Which is bigger: 5/6 or 7/8?'))
      .toBeVisible();
    expect(document.querySelectorAll('[data-duel-cards="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('.bar-track')).toHaveLength(0);
    expect(document.querySelectorAll('[data-residual-box="true"]')).toHaveLength(0);

    await page.getByRole('radio', { name: '5/6 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Compare the missing piece.'))
      .toBeVisible();
    expect(document.querySelectorAll('.bar-track')).toHaveLength(0);
    expect(document.querySelectorAll('[data-residual-box="true"]')).toHaveLength(0);

    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: '7/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Sharp reasoning.')).toBeVisible();
    expect(document.querySelectorAll('[data-duel-proof="residual-to-one"]')).toHaveLength(1);
    await expect.element(page.getByText('1/6 left')).toBeVisible();
    await expect.element(page.getByText('1/8 left')).toBeVisible();
    assertResidualCalipersClean();
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();

    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P5 (equal-half-lock 4/8 vs 3/6): 0 bars pre-commit; 'They are equal' locks both dead-on 1/2
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    await expect.element(page.getByText('Which fraction is bigger: 4/8 or 3/6?')).toBeVisible();
    expect(document.querySelectorAll('[data-duel-cards="true"]')).toHaveLength(1);
    expect(document.querySelectorAll('.bar-track')).toHaveLength(0);

    await userEvent.keyboard('3');
    expect(document.activeElement?.textContent?.trim()).toBe('They are equal');
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('status').getByText('Spotted the tie.')).toBeVisible();
    expect(document.querySelectorAll('[data-duel-proof="equal-half-lock"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-duel-guide="equal-half"]')).toHaveLength(1);
    expect(
      (document.querySelector('[data-duel-guide="equal-half"]') as HTMLElement | null)?.style.left,
    ).toBe('50%');
    await expect.element(page.getByText('Both equal 1/2')).toBeVisible();
    assertDuelRulerAndCalloutClean();
    assertZeroDuplicateSvgIds();

    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P6 Boss (order-three 4/9, 1/2, 7/8): first-visit example, then 0 pre-commit race bars
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    expect(document.querySelectorAll('[data-order-race="true"]')).toHaveLength(0);

    const firstTile = document.querySelector('[data-tile-id="7/8"]') as HTMLElement | null;
    firstTile?.focus();
    await userEvent.keyboard('3');
    expect(document.activeElement).not.toBe(document.body);
    await userEvent.keyboard('1');
    expect(document.activeElement).not.toBe(document.body);
    await userEvent.keyboard('2');
    expect(document.activeElement).not.toBe(document.body);

    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Perfect order.')).toBeVisible();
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

    // 3 of 6 first-try as guest -> honest single-lesson Growing completion (no course-complete kicker)
    await expect.element(page.getByRole('heading', { name: 'Good practice!' })).toBeVisible();
    await expect.element(page.getByText('All 4 Lessons Finished')).not.toBeInTheDocument();
    await expect.element(page.getByText(/%|\/\s*6/)).not.toBeInTheDocument();
    await expect.element(page.getByRole('link', { name: /Next Lesson/ })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('link', { name: 'Back to Fractions, Decimals & Percentages' }))
      .toHaveAttribute('href', '/learn/math/fractions-decimals-percentages');
    assertTypographyAndTouchTargets();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('completes all 6 Unit 2 Lesson 2 puzzles on first try into Strong Course Finale completion and syncs /learn/progress with practiceMode standard', async () => {
    await page.viewport(1280, 900);
    const originalFetch = globalThis.fetch.bind(globalThis);
    const progressSyncCalls: Array<{
      readonly url: string;
      readonly method: string;
      readonly body: unknown;
    }> = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url =
        typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
      if (url.endsWith('/learn/progress')) {
        progressSyncCalls.push({
          url,
          method: init?.method ?? 'GET',
          body: init?.body ? JSON.parse(String(init.body)) : null,
        });
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return originalFetch(input, init);
    });

    render(FractionsLesson, {
      spec: L4_SPEC,
      renderedMathMap: L4_TEST_MATH_MAP,
      isGuest: false,
      activeChildName: 'Maya',
      priorCourseLessonsCompleted: true,
      exitHref: '/learn/math/fractions-decimals-percentages/benchmark-comparing',
      courseHref: '/learn/math/fractions-decimals-percentages',
      courseTitle: 'Fractions, Decimals & Percentages',
      nextLesson: null,
    });

    // L4-P1: Skip example, solve 4/6
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await userEvent.keyboard('2');
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('status').getByText('Smart landmark check.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P2: 5/8
    await userEvent.keyboard('1');
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('status').getByText('Clean split.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P3: Skip example, solve 3/5
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await userEvent.keyboard('1');
    await userEvent.keyboard('{Enter}');
    await expect
      .element(page.getByRole('status').getByText('Same count, bigger pieces.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P4: 7/8
    await userEvent.keyboard('2');
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('status').getByText('Sharp reasoning.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P5: equal
    await userEvent.keyboard('3');
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('status').getByText('Spotted the tie.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P6: Skip example, solve 4/9, 1/2, 7/8
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await userEvent.keyboard('3');
    await userEvent.keyboard('1');
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Perfect order.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Strong Course Finale completion with zero raw scores, Next Lesson omitted, and /learn/progress sync
    await expect
      .element(page.getByRole('heading', { name: 'Stage 2 Fractions complete!' }))
      .toBeVisible();
    await expect.element(page.getByText('All 4 Lessons Finished')).toBeVisible();
    await expect
      .element(
        page.getByText(
          'You used 1/2 landmarks, same-numerator width, and missing-piece gaps to compare fractions without guessing.',
        ),
      )
      .toBeVisible();
    await expect.element(page.getByText(/100%|6\s*\/\s*6/)).not.toBeInTheDocument();
    await expect.element(page.getByRole('link', { name: /Next Lesson/ })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('link', { name: 'Back to Fractions, Decimals & Percentages' }))
      .toHaveAttribute('href', '/learn/math/fractions-decimals-percentages');

    await expect
      .element(
        page.getByText("Saved to Maya's profile. Your parent or guardian can see your progress."),
      )
      .toBeVisible();
    expect(progressSyncCalls).toHaveLength(1);
    expect(progressSyncCalls[0]?.url).toBe('/learn/progress');
    expect(progressSyncCalls[0]?.method).toBe('POST');
    expect(progressSyncCalls[0]?.body).toEqual({
      lessonId: 'math-s2-09-u2-benchmark-comparing',
      completionTier: 'strong',
      practiceMode: 'standard',
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('honors prefers-reduced-motion on benchmark split, residual calipers, and equal-half lock and preserves Dark Mobile Portrait and Mobile Landscape containment for Unit 2 Lesson 2', async () => {
    await page.viewport(1280, 900);
    await setReducedMotionEmulation(true);
    try {
      expect(window.matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);

      // L4-P1 half-landmark split line static under reduced motion
      const p1Reduced = await render(FractionsLesson, {
        spec: L4_SPEC,
        renderedMathMap: L4_TEST_MATH_MAP,
        isGuest: true,
      });
      await page.getByRole('button', { name: 'Skip Example' }).click();
      await page.getByRole('radio', { name: '4/6 is bigger' }).click();
      await page.getByRole('button', { name: 'Check' }).click();
      const halfGuide = document.querySelector(
        '[data-duel-guide="half-landmark"]',
      ) as HTMLElement | null;
      expect(halfGuide).not.toBeNull();
      expect(getComputedStyle(halfGuide!).animationName).toBe('none');
      expect(parseFloat(getComputedStyle(halfGuide!).opacity)).toBe(1);
      await p1Reduced.unmount();

      // L4-P4 residual calipers static under reduced motion
      const p4Reduced = await render(FractionsLesson, {
        spec: L4_SPEC,
        initialState: createL4StateAtPuzzle(3),
        renderedMathMap: L4_TEST_MATH_MAP,
        isGuest: true,
      });
      await page.getByRole('radio', { name: '7/8 is bigger' }).click();
      await page.getByRole('button', { name: 'Check' }).click();
      const residualBoxes = Array.from(document.querySelectorAll('[data-residual-box="true"]'));
      expect(residualBoxes).toHaveLength(2);
      for (const box of residualBoxes) {
        const style = getComputedStyle(box);
        expect(style.animationName).toBe('none');
        expect(parseFloat(style.opacity)).toBe(1);
      }
      await p4Reduced.unmount();

      // L4-P5 equal-half lock line static under reduced motion
      const p5Reduced = await render(FractionsLesson, {
        spec: L4_SPEC,
        initialState: createL4StateAtPuzzle(4),
        renderedMathMap: L4_TEST_MATH_MAP,
        isGuest: true,
      });
      await page.getByRole('radio', { name: 'They are equal' }).click();
      await page.getByRole('button', { name: 'Check' }).click();
      const equalGuide = document.querySelector(
        '[data-duel-guide="equal-half"]',
      ) as HTMLElement | null;
      expect(equalGuide).not.toBeNull();
      expect(getComputedStyle(equalGuide!).animationName).toBe('none');
      expect(parseFloat(getComputedStyle(equalGuide!).opacity)).toBe(1);
      await p5Reduced.unmount();
    } finally {
      await setReducedMotionEmulation(false);
    }

    // Dark theme Mobile Portrait (390x844): L4-P1, L4-P4, L4-P5, L4-P6
    document.documentElement.dataset.theme = 'dark';
    await page.viewport(390, 844);

    const p1Portrait = await render(FractionsLesson, {
      spec: L4_SPEC,
      renderedMathMap: L4_TEST_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: 'Skip Example' }).click();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await page.getByRole('radio', { name: '4/6 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    assertDuelRulerAndCalloutClean();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await p1Portrait.unmount();

    const p4Portrait = await render(FractionsLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(3),
      renderedMathMap: L4_TEST_MATH_MAP,
      isGuest: true,
    });
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    await page.getByRole('radio', { name: '7/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('1/6 left')).toBeVisible();
    await expect.element(page.getByText('1/8 left')).toBeVisible();
    assertResidualCalipersClean();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await p4Portrait.unmount();

    const p5Portrait = await render(FractionsLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(4),
      renderedMathMap: L4_TEST_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('radio', { name: 'They are equal' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByText('Both equal 1/2')).toBeVisible();
    assertDuelRulerAndCalloutClean();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await p5Portrait.unmount();

    // Mobile Landscape (844x390) in Dark theme: L4-P1 reveal-miss, L4-P4 residual calipers, L4-P6 Boss staircase
    await page.viewport(844, 390);

    const p1Landscape = await render(FractionsLesson, {
      spec: L4_SPEC,
      renderedMathMap: L4_TEST_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: 'Skip Example' }).click();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    await page.getByRole('radio', { name: '3/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    assertDockButtonsContained();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: '3/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Use 1/2 as a landmark.'))
      .toBeVisible();
    assertDuelRulerAndCalloutClean();
    assertDockButtonsContained();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await p1Landscape.unmount();

    const p4Landscape = await render(FractionsLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(3),
      renderedMathMap: L4_TEST_MATH_MAP,
      isGuest: true,
    });
    assertNoHorizontalOverflow();
    await page.getByRole('radio', { name: '7/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    assertResidualCalipersClean();
    assertDockButtonsContained();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await p4Landscape.unmount();

    const p6Landscape = await render(FractionsLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(5),
      renderedMathMap: L4_TEST_MATH_MAP,
      isGuest: true,
    });
    await userEvent.keyboard('3');
    await userEvent.keyboard('1');
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Perfect order.')).toBeVisible();
    const firstRaceBar = document.querySelector('[data-bar-variant="race"]') as HTMLElement | null;
    expect(firstRaceBar).not.toBeNull();
    const firstRaceTop = firstRaceBar!.getBoundingClientRect().top;
    for (const rulerLabel of Array.from(document.querySelectorAll('.race-ruler-label'))) {
      expect(rulerLabel.getBoundingClientRect().bottom).toBeLessThanOrEqual(firstRaceTop + 0.5);
    }
    assertDockButtonsContained();
    assertNoHorizontalOverflow();
    assertZeroDuplicateSvgIds();
    await p6Landscape.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('applies amber miss states on wrong MC and multi-select picks, auto-reveals equiv-bar proofs with top-bar split cuts, unifies Attempt-2 dock controls, hides locked captions, labels the 1/2 tick, and gates finale completion', async () => {
    await page.viewport(1280, 900);

    // Wrong multiple-choice pick uses amber btn--miss and clears cleanly on Try Again.
    const mcView = await render(FractionsLesson, {
      spec: L1_SPEC,
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: 'Skip Example' }).click();
    const wrongChoice = page.getByRole('radio', { name: '1/8 is bigger' });
    await wrongChoice.click();
    await expect.element(wrongChoice).toHaveClass(/btn--selected/);
    await expect.element(wrongChoice).not.toHaveClass(/btn--miss/);

    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(wrongChoice).toHaveClass(/btn--miss/);
    await expect.element(wrongChoice).not.toHaveClass(/btn--selected/);

    await page.getByRole('button', { name: 'Try Again' }).click();
    await expect.element(wrongChoice).not.toHaveClass(/btn--miss/);
    await expect.element(wrongChoice).not.toHaveClass(/btn--selected/);

    const rightChoice = page.getByRole('radio', { name: '1/4 is bigger' });
    await rightChoice.click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(rightChoice).toHaveClass(/btn--selected/);
    await expect.element(rightChoice).not.toHaveClass(/btn--miss/);
    await mcView.unmount();

    // L1-P3 mystery-bar Attempt-2 reveal shows learner fraction on bottom bar, revealed 1/3 on top bar,
    // post-reveal explanation copy, and standardized [Try Again | Continue] dock order.
    const mysteryView = await render(FractionsLesson, {
      spec: L1_SPEC,
      initialState: createStateAtPuzzle(2),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: '4 equal pieces' }).click();
    (document.querySelector('[role="slider"]') as HTMLElement).focus();
    await userEvent.keyboard('1');
    await page.getByRole('button', { name: 'Check' }).click();
    expect(document.querySelector('[data-target-badge="true"]')?.textContent?.trim()).toBe('?');
    expect(
      document.querySelector('[data-user-badge="true"] .fraction-expr')?.getAttribute('aria-label'),
    ).toBe('one fourth');

    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Target revealed: 1/3.')).toBeVisible();
    expect(
      document
        .querySelector('[data-target-badge="true"] .fraction-expr')
        ?.getAttribute('aria-label'),
    ).toBe('one third');
    expect(
      document.querySelector('[data-user-badge="true"] .fraction-expr')?.getAttribute('aria-label'),
    ).toBe('one fourth');

    const mysteryDockButtons = Array.from(
      document.querySelectorAll('.dock-actions button'),
    ) as HTMLButtonElement[];
    expect(mysteryDockButtons.map((btn) => btn.textContent?.trim())).toEqual([
      'Try Again',
      'Continue',
    ]);
    expect(mysteryDockButtons[0]?.classList.contains('btn--outline')).toBe(true);
    expect(mysteryDockButtons[1]?.classList.contains('btn--primary')).toBe(true);
    await mysteryView.unmount();

    // L2-P4 number line: zero 2.5 decimal leak, 1/2 amber pill anchored right above tick, hidden live-action caption while locked, and post-reveal Attempt-2 copy.
    const nlView = await render(FractionsLesson, {
      spec: L2_SPEC,
      initialState: createL2StateAtPuzzle(3),
      renderedMathMap: L2_TEST_MATH_MAP,
      isGuest: true,
    });
    const nlCaption = document.querySelector('.nl-caption') as HTMLElement | null;
    expect(nlCaption).not.toBeNull();
    expect(getComputedStyle(nlCaption!).visibility).toBe('visible');

    const p4Rail = document.querySelector('[role="slider"]') as HTMLElement;
    await dispatchRailDrag(p4Rail, 0.2, 0.7);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Past halfway.')).toBeVisible();
    const nlStatusText = document.querySelector('[role="status"]')?.textContent ?? '';
    expect(nlStatusText).toContain('2 and 2 make 4');
    expect(nlStatusText).not.toContain('2.5');
    expect(getComputedStyle(nlCaption!).visibility).toBe('hidden');

    const landmarkTick = document.querySelector(
      '[data-nl-tick="attempt1-landmark"]',
    ) as HTMLElement | null;
    const landmarkPill = document.querySelector(
      '[data-nl-landmark-pill="true"]',
    ) as HTMLElement | null;
    expect(landmarkTick).not.toBeNull();
    expect(landmarkPill).not.toBeNull();
    expect(landmarkPill?.querySelector('.fraction-expr')?.getAttribute('aria-label')).toBe(
      'one half',
    );
    const tickRect = landmarkTick!.getBoundingClientRect();
    const pillRect = landmarkPill!.getBoundingClientRect();
    expect(pillRect.bottom).toBeLessThanOrEqual(tickRect.top + 1);
    expect(tickRect.top - pillRect.bottom).toBeLessThan(28);

    await page.getByRole('button', { name: 'Try Again' }).click();
    expect(getComputedStyle(nlCaption!).visibility).toBe('visible');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('See the jump proof.')).toBeVisible();
    expect(getComputedStyle(nlCaption!).visibility).toBe('hidden');
    const nlDockButtons = Array.from(
      document.querySelectorAll('.dock-actions button'),
    ) as HTMLButtonElement[];
    expect(nlDockButtons.map((btn) => btn.textContent?.trim())).toEqual(['Try Again', 'Continue']);
    await nlView.unmount();

    // L3-P2 Attempt-2 auto-reveal equivalent proof bar (4/6) + top-bar dashed split cuts + L3-P4 auto-reveal merge (3/4).
    const equivP2View = await render(FractionsLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(1),
      renderedMathMap: L3_TEST_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: '4 equal pieces' }).click();
    (document.querySelector('[role="slider"]') as HTMLElement).focus();
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Slightly too short.')).toBeVisible();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Here is one equal match: 4/6.'))
      .toBeVisible();
    await expect.element(page.getByText('2/3 = 4/6')).toBeVisible();
    expect(
      document.querySelector('[data-user-badge="true"] .fraction-expr')?.getAttribute('aria-label'),
    ).toBe('four sixths');
    expect(
      document.querySelectorAll('[data-equiv-ref-row="true"] [data-overlay-seam="true"]'),
    ).toHaveLength(3);
    expect(
      document.querySelectorAll('[data-equiv-user-row="true"] [data-overlay-seam="true"]'),
    ).toHaveLength(0);
    expect(document.querySelectorAll('.gap-bracket')).toHaveLength(0);
    await equivP2View.unmount();

    const equivP4View = await render(FractionsLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(3),
      renderedMathMap: L3_TEST_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: '5 equal pieces' }).click();
    (document.querySelector('[role="slider"]') as HTMLElement).focus();
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Here is the simplified match: 3/4.'))
      .toBeVisible();
    await expect.element(page.getByText('6/8 = 3/4')).toBeVisible();
    expect(
      document.querySelector('[data-user-badge="true"] .fraction-expr')?.getAttribute('aria-label'),
    ).toBe('three fourths');
    await waitForMergingSeamsToSettleZero(4);
    await equivP4View.unmount();

    // L3-P6 multi-select wrong pick applies non-spoiling amber is-miss to ALL selected cards (zero green check on 3/8)
    // and hides the live-action caption while locked.
    const msView = await render(FractionsLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(5),
      renderedMathMap: L3_TEST_MATH_MAP,
      isGuest: true,
    });
    const card24 = document.querySelector('[data-ms-option="2/4"]') as HTMLButtonElement;
    const card38 = document.querySelector('[data-ms-option="3/8"]') as HTMLButtonElement;
    const card48 = document.querySelector('[data-ms-option="4/8"]') as HTMLButtonElement;
    await page.getByRole('button', { name: 'two fourths' }).click();
    await page.getByRole('button', { name: 'three eighths' }).click();
    expect(card24.classList.contains('is-selected')).toBe(true);
    expect(card38.classList.contains('is-selected')).toBe(true);

    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Check each tile closely.'))
      .toBeVisible();
    expect(card24.classList.contains('is-miss')).toBe(true);
    expect(card38.classList.contains('is-miss')).toBe(true);
    expect(card24.classList.contains('is-selected')).toBe(false);
    expect(card38.classList.contains('is-selected')).toBe(false);
    expect(card48.classList.contains('is-miss')).toBe(false);
    const msCaption = document.querySelector('.nl-caption') as HTMLElement | null;
    expect(msCaption).not.toBeNull();
    expect(getComputedStyle(msCaption!).visibility).toBe('hidden');

    await page.getByRole('button', { name: 'Try Again' }).click();
    expect(card24.classList.contains('is-miss')).toBe(false);
    expect(card38.classList.contains('is-miss')).toBe(false);
    expect(card24.classList.contains('is-selected')).toBe(true);
    expect(card38.classList.contains('is-selected')).toBe(true);
    expect(getComputedStyle(msCaption!).visibility).toBe('visible');
    await msView.unmount();

    // L4 Strong completion without verified prior lessons renders honest "Nice work!" and omits "All 4 Lessons Finished".
    const l4GuestView = await render(FractionsLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(5),
      renderedMathMap: L4_TEST_MATH_MAP,
      isGuest: true,
      priorCourseLessonsCompleted: false,
    });
    await userEvent.keyboard('3');
    await userEvent.keyboard('1');
    await userEvent.keyboard('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect
      .element(page.getByRole('heading', { name: 'Stage 2 Fractions complete!' }))
      .not.toBeInTheDocument();
    await expect.element(page.getByText('All 4 Lessons Finished')).not.toBeInTheDocument();

    // RestartLesson remounts session chrome cleanly to 1 of 6 and auto-skips examples on repeat session.
    await page.getByRole('button', { name: 'Practice Again' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Example', { exact: true })).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'See Example' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Check' })).toBeDisabled();
    await l4GuestView.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('supports full-size 2-step in-stage worked examples for all 10 formats, Step Back, Escape/Enter shortcuts, mid-puzzle input preservation, zero modals, and responsive touch targets', async () => {
    await page.viewport(1280, 900);

    // 1. First-visit 2-step progression, Step Back, Skip Example hiding on Step 2, zero modals, crisp demo controls, and Escape/Enter keyboard controls.
    const l1View = await render(FractionsLesson, {
      spec: L1_SPEC,
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await expect
      .element(page.getByText('1/2 vs 1/6: more cuts make each piece smaller.'))
      .toBeVisible();
    await expect.element(page.getByText('Step 1 of 2')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Skip Example' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Step Back' })).not.toBeInTheDocument();
    expect(document.querySelector('.stage-shell--example')).not.toBeNull();
    expect(document.querySelectorAll('.fraction-expr__fallback')).toHaveLength(0);
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();

    const highlightedChoice = document.querySelector(
      '[data-example-highlighted="true"]',
    ) as HTMLElement | null;
    expect(highlightedChoice).not.toBeNull();
    expect(parseFloat(getComputedStyle(highlightedChoice!).opacity)).toBe(1);

    // Advance Step 1 -> Step 2, verify Skip Example is hidden on first-visit Step 2 and Step Back returns to Step 1.
    await page.getByRole('button', { name: 'Reveal Both Bars' }).click();
    await expect
      .element(page.getByText('1/2 is wider than 1/6 because 2 cuts are larger than 6 cuts.'))
      .toBeVisible();
    await expect.element(page.getByText('Step 2 of 2')).toBeVisible();
    const promptActionOnStep2 = document.querySelector(
      '.unified-prompt-action-btn',
    ) as HTMLElement | null;
    expect(promptActionOnStep2?.getAttribute('aria-hidden')).toBe('true');
    expect(getComputedStyle(promptActionOnStep2!).visibility).toBe('hidden');
    await expect.element(page.getByRole('button', { name: 'Start Practice' })).toBeVisible();

    await page.getByRole('button', { name: 'Step Back' }).click();
    await expect.element(page.getByText('Step 1 of 2')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Skip Example' })).toBeVisible();

    // Enter with no focused button advances Step 1 -> Step 2 -> Start Practice.
    (document.activeElement as HTMLElement | null)?.blur();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByText('Step 2 of 2')).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByText('Example', { exact: true })).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'See Example' })).toBeVisible();
    await expect.element(page.getByText('Which piece is bigger: 1/4 or 1/8?')).toBeVisible();

    // Mid-puzzle See Example -> Escape restores exact active choice without clearing it.
    await page.getByRole('radio', { name: '1/8 is bigger' }).click();
    await page.getByRole('button', { name: 'See Example' }).click();
    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Back to Practice' })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByText('Example', { exact: true })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('radio', { name: '1/8 is bigger' }))
      .toHaveAttribute('aria-checked', 'true');
    await l1View.unmount();

    // 2. Mid-puzzle See Example -> Back to Practice preserves cuts and shaded pieces on mystery-bar.
    const preserveBarView = await render(FractionsLesson, {
      spec: L1_SPEC,
      initialState: createStateAtPuzzle(2),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: '6 equal pieces' }).click();
    (document.querySelector('[role="slider"]') as HTMLElement).focus();
    await userEvent.keyboard('2');
    expect(document.querySelector('[role="slider"]')?.getAttribute('aria-valuenow')).toBe('2');

    await page.getByRole('button', { name: 'See Example' }).click();
    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Back to Practice' })).toBeVisible();
    const highlightedCut = document.querySelector(
      '.stage-shell--example .cut-key.kc-btn--selected',
    ) as HTMLElement | null;
    expect(highlightedCut).not.toBeNull();
    expect(parseFloat(getComputedStyle(highlightedCut!).opacity)).toBe(1);

    await page.getByRole('button', { name: 'Back to Practice' }).click();
    await expect.element(page.getByText('Example', { exact: true })).not.toBeInTheDocument();
    expect(document.querySelector('[data-cut-value="6"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    expect(document.querySelector('[role="slider"]')?.getAttribute('aria-valuenow')).toBe('2');
    await preserveBarView.unmount();

    // 3. Render every one of the 10 puzzle formats in Step 1 and Step 2 and verify exact copy,
    // zero SSR fallback text, zero modals, zero duplicate SVG IDs, and >=44px touch targets.
    const formatFixtures: ReadonlyArray<{
      readonly kind: FractionsPuzzleKind;
      readonly spec: FractionsLessonSpec;
      readonly mathMap: Readonly<Record<string, string>>;
      readonly state: FractionsState;
    }> = [
      {
        kind: 'veiled-compare',
        spec: L1_SPEC,
        mathMap: TEST_MATH_MAP,
        state: createStateAtPuzzle(0),
      },
      {
        kind: 'broken-claim',
        spec: L1_SPEC,
        mathMap: TEST_MATH_MAP,
        state: createStateAtPuzzle(1),
      },
      { kind: 'mystery-bar', spec: L1_SPEC, mathMap: TEST_MATH_MAP, state: createStateAtPuzzle(2) },
      {
        kind: 'open-constraint',
        spec: L1_SPEC,
        mathMap: TEST_MATH_MAP,
        state: createStateAtPuzzle(3),
      },
      { kind: 'order-three', spec: L1_SPEC, mathMap: TEST_MATH_MAP, state: createStateAtPuzzle(5) },
      {
        kind: 'number-line',
        spec: L2_SPEC,
        mathMap: L2_TEST_MATH_MAP,
        state: createL2StateAtPuzzle(0),
      },
      {
        kind: 'tick-mistake',
        spec: L2_SPEC,
        mathMap: L2_TEST_MATH_MAP,
        state: createL2StateAtPuzzle(1),
      },
      {
        kind: 'equiv-bar',
        spec: L3_SPEC,
        mathMap: L3_TEST_MATH_MAP,
        state: createL3StateAtPuzzle(0),
      },
      {
        kind: 'multi-select-equiv',
        spec: L3_SPEC,
        mathMap: L3_TEST_MATH_MAP,
        state: createL3StateAtPuzzle(5),
      },
      {
        kind: 'duel-compare',
        spec: L4_SPEC,
        mathMap: L4_TEST_MATH_MAP,
        state: createL4StateAtPuzzle(0),
      },
    ];

    for (const fixture of formatFixtures) {
      const copy = getFractionsExampleCopy(fixture.kind);
      const [exampleState] = updateFractions(fixture.state, { type: 'OpenExample' });
      const view = await render(FractionsLesson, {
        spec: fixture.spec,
        initialState: exampleState,
        renderedMathMap: fixture.mathMap,
        isGuest: true,
      });

      expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
      expect(
        document.querySelector('.stage-shell--example')?.getAttribute('data-example-stage'),
      ).toBe(fixture.kind);
      await expect.element(page.getByText(copy.step1Caption)).toBeVisible();
      expect(document.querySelectorAll('.fraction-expr__fallback')).toHaveLength(0);
      assertZeroDuplicateSvgIds();
      assertTypographyAndTouchTargets();
      assertNoHorizontalOverflow();
      assertDockButtonsContained();

      await page.getByRole('button', { name: copy.step1CtaLabel }).click();
      await expect.element(page.getByText(copy.step2Caption)).toBeVisible();
      expect(document.querySelectorAll('.fraction-expr__fallback')).toHaveLength(0);
      assertZeroDuplicateSvgIds();
      assertTypographyAndTouchTargets();
      assertNoHorizontalOverflow();
      assertDockButtonsContained();

      await view.unmount();
    }

    // 4. Verify Mobile Portrait (390x844) Dark and Mobile Landscape (844x390) Light example layouts.
    document.documentElement.dataset.theme = 'dark';
    await page.viewport(390, 844);
    const portraitEx = await render(FractionsLesson, {
      spec: L1_SPEC,
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertDockButtonsContained();
    await page.getByRole('button', { name: 'Reveal Both Bars' }).click();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertDockButtonsContained();
    await portraitEx.unmount();

    document.documentElement.dataset.theme = 'light';
    await page.viewport(844, 390);
    const landscapeEx = await render(FractionsLesson, {
      spec: L4_SPEC,
      renderedMathMap: L4_TEST_MATH_MAP,
      isGuest: true,
    });
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertDockButtonsContained();
    await page.getByRole('button', { name: 'Reveal Both Bars' }).click();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertDockButtonsContained();
    await landscapeEx.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
