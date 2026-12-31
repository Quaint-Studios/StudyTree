import '../../../app.css';
import { tick } from 'svelte';
import { cdp, page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import rawL1Spec from '@curriculum/mathematics/stage-3/16-pre-algebra-expressions/u1-l1-variables-and-structure.json';
import rawL2Spec from '@curriculum/mathematics/stage-3/16-pre-algebra-expressions/u4-l1-like-terms-and-distributing.json';
import type { CurriculumLessonDetail } from '#lib/domain/curriculum/math-manifests.ts';
import {
  collectPreAlgebraSpecLatexKeys,
  initPreAlgebra,
  parsePreAlgebraLessonSpec,
  updatePreAlgebra,
  type PreAlgebraLessonSpec,
  type PreAlgebraState,
} from '#lib/domain/exercises/prealgebra/index.ts';
import PracticeShell from '#lib/components/organisms/PracticeShell.svelte';
import PreAlgebraLesson from '#lib/components/organisms/PreAlgebraLesson.svelte';

const L1_SPEC: PreAlgebraLessonSpec = parsePreAlgebraLessonSpec(rawL1Spec);
const L2_SPEC: PreAlgebraLessonSpec = parsePreAlgebraLessonSpec(rawL2Spec);

function escapeTestHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function buildTestRenderedMathMap(spec: PreAlgebraLessonSpec): Readonly<Record<string, string>> {
  const latexKeys = collectPreAlgebraSpecLatexKeys(spec);
  const rendered: Record<string, string> = {};
  for (const [key, latex] of Object.entries(latexKeys)) {
    const visualText = latex.replaceAll('\\ne', '!=').replaceAll('\\square', '?');
    rendered[key] =
      `<span class="katex"><span class="katex-html" aria-hidden="true">${escapeTestHtml(visualText)}</span></span>`;
  }
  return rendered;
}

const TEST_MATH_MAP = buildTestRenderedMathMap(L1_SPEC);
const TEST_L2_MATH_MAP = buildTestRenderedMathMap(L2_SPEC);

const MOCK_LESSON_DETAIL: CurriculumLessonDetail = {
  id: 'math-s3-16-u1-variables-and-structure',
  progressLessonId: 'math-s3-16-u1-variables-and-structure',
  slug: 'variables-and-structure',
  courseSlug: 'pre-algebra-expressions',
  unitNumber: 1,
  lessonNumber: 1,
  title: 'What a Variable Really Means',
  subtitle: 'Read variables as varying numbers and build structured terms.',
  description: 'Explore variables, substitution, and algebraic structure.',
  status: 'ready',
  engine: 'prealgebra',
  specId: 'variables-and-structure',
  overviewHref: '/learn/math/pre-algebra-expressions/variables-and-structure',
  practiceHref: '/learn/math/pre-algebra-expressions/variables-and-structure/practice',
  timeRequired: 'PT6M',
  educationalLevel: 'Grades 6 to 8 (UK KS3)',
};

function createL1StateAtPuzzle(targetPuzzleIndex: number): PreAlgebraState {
  let state = initPreAlgebra(L1_SPEC);
  [state] = updatePreAlgebra(state, { type: 'StartPractice' });

  const solvers: ReadonlyArray<() => void> = [
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: '12' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: 'no' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'ProbeInput', input: 5 });
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: '2x+1' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'x', delta: 1 });
      [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'x', delta: 1 });
      [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'x', delta: 1 });
      [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'one', delta: 1 });
      [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'one', delta: 1 });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectConstraintCoeff', coeff: 3 });
      [state] = updatePreAlgebra(state, { type: 'SelectConstraintConst', constant: 2 });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
  ];

  for (let i = 0; i < targetPuzzleIndex; i += 1) {
    solvers[i]?.();
  }
  return state;
}

function createL2StateAtPuzzle(targetPuzzleIndex: number): PreAlgebraState {
  let state = initPreAlgebra(L2_SPEC);
  [state] = updatePreAlgebra(state, { type: 'StartPractice' });

  const solvers: ReadonlyArray<() => void> = [
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: '3x+3' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: 'no' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectAreaChoice', choice: '3x', region: 'left' });
      [state] = updatePreAlgebra(state, {
        type: 'SelectAreaChoice',
        choice: '+6',
        region: 'right',
      });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, {
        type: 'SelectAreaChoice',
        choice: '-2x',
        region: 'left',
      });
      [state] = updatePreAlgebra(state, {
        type: 'SelectAreaChoice',
        choice: '+10',
        region: 'right',
      });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'CancelZeroPair' });
      for (let i = 0; i < 3; i += 1) {
        [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'x', delta: 1 });
      }
      for (let i = 0; i < 7; i += 1) {
        [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'one', delta: 1 });
      }
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
  ];

  for (let i = 0; i < targetPuzzleIndex; i += 1) {
    solvers[i]?.();
  }
  return state;
}

function createL1CompletedState(firstTryWins: number): PreAlgebraState {
  let state = initPreAlgebra(L1_SPEC);
  [state] = updatePreAlgebra(state, { type: 'StartPractice' });

  const solveRight = [
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: '12' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: 'no' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: '2x+1' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      for (let i = 0; i < 3; i += 1) {
        [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'x', delta: 1 });
      }
      for (let i = 0; i < 2; i += 1) {
        [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'one', delta: 1 });
      }
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectConstraintCoeff', coeff: 3 });
      [state] = updatePreAlgebra(state, { type: 'SelectConstraintConst', constant: 2 });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'ToggleMultiSelect', id: 'x+x+x' });
      [state] = updatePreAlgebra(state, { type: 'ToggleMultiSelect', id: 'x+2x' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
  ];

  const missThenResolve = [
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: '34' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: '7' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: 'yes' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: 'x+3' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: '3x-1' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'x', delta: 1 });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectConstraintCoeff', coeff: 1 });
      [state] = updatePreAlgebra(state, { type: 'SelectConstraintConst', constant: 0 });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'ToggleMultiSelect', id: '3+x' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
  ];

  for (let i = 0; i < L1_SPEC.puzzles.length; i += 1) {
    if (i < firstTryWins) {
      solveRight[i]();
    } else {
      missThenResolve[i]();
    }
    [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
  }

  return state;
}

function assertZeroDuplicateSvgIds(): void {
  const svgIds = Array.from(document.querySelectorAll('svg [id], svg[id]'))
    .map((el) => el.getAttribute('id'))
    .filter((id): id is string => typeof id === 'string' && id.length > 0);
  expect(svgIds.length, 'All SVG element IDs must be globally unique').toBe(new Set(svgIds).size);
}

function assertNoHorizontalOverflow(): void {
  expect(
    document.documentElement.scrollWidth,
    'Document must have zero horizontal overflow',
  ).toBeLessThanOrEqual(window.innerWidth + 0.5);
}

function assertZeroRawLatexDelimiters(): void {
  const root = document.querySelector('.practice-session-chrome') as HTMLElement | null;
  expect(root).not.toBeNull();
  const visibleText = root?.innerText ?? '';
  expect(visibleText).not.toContain('$');
  expect(visibleText).not.toContain('\\');
}

function assertTypographyAndTouchTargets(minPillHeightPx = 44): void {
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
      (el.tagName === 'A' && el.hasAttribute('href') && !isInlineProseLink);
    if (isInteractive && !(el instanceof HTMLButtonElement && el.disabled)) {
      const minH = el.classList.contains('see-example-pill') ? minPillHeightPx : 44;
      expect(
        rect.height,
        `Interactive control "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim()}" height must be >= ${minH}px`,
      ).toBeGreaterThanOrEqual(minH - 0.5);
      expect(
        rect.width,
        `Interactive control "${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim()}" width must be >= 44px`,
      ).toBeGreaterThanOrEqual(44 - 0.5);
    }
  }
}

async function setReducedMotionEmulation(reduced: boolean): Promise<void> {
  await cdp().send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : '' }],
  });
}

describe('PreAlgebraLesson organism', () => {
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

  afterEach(async () => {
    await setReducedMotionEmulation(false);
    if (onWindowError) {
      window.removeEventListener('error', onWindowError);
    }
    if (onRejection) {
      window.removeEventListener('unhandledrejection', onRejection);
    }
    vi.restoreAllMocks();
  });

  it('runs See it first intro through all 6 puzzles to Strong completion and auto-skips intro on Practice Again', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L1_SPEC,
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
      nextLesson: {
        title: 'Combining Like Terms & Distributing',
        href: '/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice',
      },
      exitHref: '/learn/math/pre-algebra-expressions/variables-and-structure',
      courseHref: '/learn/math/pre-algebra-expressions',
      courseTitle: 'Pre-Algebra: Expressions & Early Equations',
    });

    // Untimed header (no Flash/Steady controls) and intro phase at 0 of 6
    await expect.element(page.getByRole('radio', { name: 'Flash' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('radio', { name: 'Steady' })).not.toBeInTheDocument();
    await expect.element(page.getByText('0 of 6')).toBeVisible();
    await expect.element(page.getByText('See it first')).toBeVisible();
    await expect
      .element(page.getByRole('heading', { name: 'How the Rule Machine works' }))
      .toBeVisible();
    await expect
      .element(page.getByRole('button', { name: /See Example/i }))
      .not.toBeInTheDocument();

    // Interactive dummy 2x + 3 toggle switches from x = 5 (13) to x = 3 (9) and back
    expect(document.querySelector('[data-intro-output]')?.textContent?.trim()).toBe('13');
    await page.getByRole('button', { name: 'Try x = 3' }).click();
    expect(document.querySelector('[data-intro-output]')?.textContent?.trim()).toBe('9');
    await page.getByRole('button', { name: 'Try x = 5' }).click();
    expect(document.querySelector('[data-intro-output]')?.textContent?.trim()).toBe('13');

    const startBtn = document.querySelector('[id$="-dock-start"]') as HTMLButtonElement | null;
    expect(startBtn).not.toBeNull();
    expect(startBtn!.getBoundingClientRect().height).toBeGreaterThanOrEqual(52 - 0.5);
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertZeroRawLatexDelimiters();

    // Start Practice transitions to Puzzle 1 and moves focus to prompt heading
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('If x = 4, what is the value of 3x?')).toBeVisible();
    expect(document.activeElement?.classList.contains('prompt-heading')).toBe(true);

    // P1: Solve 3x at x = 4 as 12
    await page.getByRole('radio', { name: '12' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Exact reading.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P2: Solve broken claim with No
    await expect.element(page.getByText('2 of 6')).toBeVisible();
    await page.getByRole('radio', { name: 'No, 2x can be equal or bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Solid counterexample.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P3: Probe x = 5 and x = 10, select 2x + 1
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Test x = 5' }).click();
    await page.getByRole('button', { name: 'Test x = 10' }).click();
    await page.getByRole('radio', { name: '2 x plus 1' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Rule deduced.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P4: Build 3x + 2 with x-bars and 1-tiles
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: 'Add one x-bar' }).click();
    }
    for (let i = 0; i < 2; i += 1) {
      await page.getByRole('button', { name: 'Add one 1-tile' }).click();
    }
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Clean structure.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P5: Constrain rule hitting 14 at x = 4 using 3x + 2
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    await page.getByRole('button', { name: '3 x groups' }).click();
    await page.getByRole('button', { name: 'Extra ones +2' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Valid rule.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P6: Multi-select x + x + x and x + 2x
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'x plus x plus x' }).click();
    await page.getByRole('button', { name: 'x plus 2 x' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('All matches found.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Strong completion: zero raw numeric score / percentage / letter grade / raw LaTeX
    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect
      .element(page.getByRole('link', { name: /Next Lesson/i }))
      .toHaveAttribute(
        'href',
        '/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice',
      );
    const completeText =
      (document.querySelector('.complete-screen') as HTMLElement | null)?.innerText ?? '';
    expect(completeText).not.toMatch(/%|\b[A-F][+-]?\b|6\s*\/\s*6/);
    assertZeroRawLatexDelimiters();
    assertTypographyAndTouchTargets();

    // Practice Again auto-skips See it first intro straight to Puzzle 1
    await page.getByRole('button', { name: 'Practice Again' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('If x = 4, what is the value of 3x?')).toBeVisible();
    await expect.element(page.getByText('See it first')).not.toBeInTheDocument();
    expect(document.querySelector('[data-phase]')?.getAttribute('data-phase')).toBe('active');
    expect(
      document.querySelector('[data-session-number]')?.getAttribute('data-session-number'),
    ).toBe('2');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('opens labeled See Example modal with dummy visual, closes via Back to Practice, Escape, and scrim, and restores focus cleanly', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1StateAtPuzzle(0),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    // Verify labeled See Example pill (>=44px, text label, zero bare ? button)
    const triggerBtn = document.querySelector('.see-example-pill') as HTMLButtonElement | null;
    expect(triggerBtn).not.toBeNull();
    expect(triggerBtn?.textContent?.trim()).toBe('See Example');
    expect(triggerBtn!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44 - 0.5);
    const bareQuestionButtons = Array.from(document.querySelectorAll('button')).filter(
      (btn) => btn.textContent?.trim() === '?',
    );
    expect(bareQuestionButtons).toHaveLength(0);

    // Open modal and verify accessible dialog + unrelated dummy visual (2x + 3)
    await page.getByRole('button', { name: 'See example for this puzzle' }).click();
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(dialog?.getAttribute('data-example-format')).toBe('rule-machine');
    await expect
      .element(page.getByRole('heading', { name: 'Evaluating a Rule Machine' }))
      .toBeVisible();
    expect(dialog?.textContent).toContain('2(5) + 3 = 13');
    expect(document.activeElement?.textContent?.trim()).toBe('Back to Practice');
    assertZeroDuplicateSvgIds();

    // Dismiss via Back to Practice and verify focus returns to See Example trigger
    await page.getByRole('button', { name: 'Back to Practice' }).click();
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(triggerBtn);

    // Re-open, dismiss via Escape, and verify focus returns to See Example trigger
    await page.getByRole('button', { name: 'See example for this puzzle' }).click();
    await expect.element(page.getByRole('dialog')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(triggerBtn);

    // Re-open, dismiss via scrim click, and verify focus returns to See Example trigger
    await page.getByRole('button', { name: 'See example for this puzzle' }).click();
    const scrim = document.querySelector('.example-scrim') as HTMLElement | null;
    expect(scrim).not.toBeNull();
    scrim?.click();
    await tick();
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(triggerBtn);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('enforces anti-spoiler shutter on L1-P1 pre-commit and Attempt-1 miss, then reveals bars on Attempt-2 miss', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1StateAtPuzzle(0),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    // Pre-commit: shutter closed, zero proof bars or answer readout in DOM
    expect(
      document.querySelector('[data-output-shutter]')?.getAttribute('data-output-shutter'),
    ).toBe('closed');
    expect(document.querySelector('[data-bay-shutter]')?.getAttribute('data-bay-shutter')).toBe(
      'closed',
    );
    expect(document.querySelector('[data-proof-bars]')).toBeNull();
    expect(document.querySelector('[data-eval-proof-pill]')).toBeNull();
    expect(document.querySelector('[data-output-revealed]')).toBeNull();
    await expect.element(page.getByRole('button', { name: 'Check' })).toBeDisabled();

    // Attempt-1 miss (34): non-spoiling Try Again ONLY, shutter stays sealed
    await page.getByRole('radio', { name: '34' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Watch out for place value.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(document.querySelector('[data-proof-bars]')).toBeNull();
    expect(document.querySelector('[data-output-revealed]')).toBeNull();

    // Attempt-2 miss (7): shutter opens revealing 3 Leaf x-bars and proof pill, dock shows [Try Again | Continue]
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: '7' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Here is how 3x expands.'))
      .toBeVisible();
    expect(
      document.querySelector('[data-output-shutter]')?.getAttribute('data-output-shutter'),
    ).toBe('open');
    expect(document.querySelector('[data-bay-shutter]')?.getAttribute('data-bay-shutter')).toBe(
      'open',
    );
    expect(document.querySelector('[data-output-revealed]')?.textContent?.trim()).toBe('12');
    expect(document.querySelectorAll('[data-proof-bars] [data-tile-kind="x-pos"]')).toHaveLength(3);
    expect(document.querySelector('[data-eval-proof-pill]')?.textContent).toContain(
      '3 copies of 4 = 12',
    );
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).toBeVisible();
    assertZeroDuplicateSvgIds();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('reveals L1-P2 broken-claim counterexample table immediately on miss without pre-commit value leaks', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1StateAtPuzzle(1),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    // Pre-commit: only row 0 shown, rows 1-2 veiled with zero counterexample totals in DOM
    expect(document.querySelectorAll('[data-compare-row-state="revealed"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-compare-row-state="veiled"]')).toHaveLength(2);
    const preTableText = document.querySelector('[data-compare-table]')?.textContent ?? '';
    expect(preTableText).not.toContain('16');
    expect(preTableText).not.toContain('13');

    // Choice buttons are >=52px
    for (const btn of Array.from(document.querySelectorAll('.choice-btn'))) {
      expect(btn.getBoundingClientRect().height).toBeGreaterThanOrEqual(52 - 0.5);
    }

    // Wrong pick on binary broken-claim reveals counterexample immediately with [Try Again | Continue]
    await page.getByRole('radio', { name: 'Yes, x + 5 is always bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('One counterexample settles it.'))
      .toBeVisible();
    expect(document.querySelectorAll('[data-compare-row-state="revealed"]')).toHaveLength(3);
    expect(document.querySelectorAll('[data-compare-row-state="veiled"]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-counterexample-row="true"]')).toHaveLength(1);
    expect(document.querySelector('[data-counterexample-row="true"]')?.textContent).toContain('16');
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).toBeVisible();

    // Mobile Landscape (844x390): both Try Again and Continue stay visible side-by-side without overflow
    await page.viewport(844, 390);
    await tick();
    const retryBtn = document.querySelector('[id$="-dock-retry"]') as HTMLButtonElement | null;
    const continueBtn = document.querySelector(
      '[id$="-dock-continue"]',
    ) as HTMLButtonElement | null;
    const dockEl = document.querySelector('.action-dock') as HTMLElement | null;
    expect(retryBtn).not.toBeNull();
    expect(continueBtn).not.toBeNull();
    expect(dockEl).not.toBeNull();
    expect(getComputedStyle(retryBtn!).display).not.toBe('none');
    expect(getComputedStyle(continueBtn!).display).not.toBe('none');
    const retryRect = retryBtn!.getBoundingClientRect();
    const continueRect = continueBtn!.getBoundingClientRect();
    const dockRect = dockEl!.getBoundingClientRect();
    expect(retryRect.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(continueRect.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(retryRect.right).toBeLessThanOrEqual(continueRect.left + 0.5);
    expect(retryRect.bottom).toBeLessThanOrEqual(dockRect.bottom + 0.5);
    expect(continueRect.bottom).toBeLessThanOrEqual(dockRect.bottom + 0.5);
    assertNoHorizontalOverflow();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('updates L1-P3 live Rule Machine probe readout across inputs and keeps chamber veiled until commit', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1StateAtPuzzle(2),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    // Initial state: x = 2 outputs 5 logged, x = 5 and x = 10 untested, chamber closed
    expect(
      document.querySelector('[data-chamber-shutter]')?.getAttribute('data-chamber-shutter'),
    ).toBe('closed');
    expect(document.querySelector('[data-active-probe-input]')?.textContent?.trim()).toBe('2');
    expect(document.querySelector('[data-active-probe-output]')?.textContent?.trim()).toBe('5');
    expect(document.querySelectorAll('[data-probe-log-state="logged"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-probe-log-state="untested"]')).toHaveLength(2);

    // Probe buttons are >=44px and update live readout cleanly
    const probe5Btn = document.querySelector('[data-probe-input="5"]') as HTMLButtonElement | null;
    expect(probe5Btn).not.toBeNull();
    expect(probe5Btn!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44 - 0.5);

    await page.getByRole('button', { name: 'Test x = 5' }).click();
    expect(document.querySelector('[data-active-probe-input]')?.textContent?.trim()).toBe('5');
    expect(document.querySelector('[data-active-probe-output]')?.textContent?.trim()).toBe('11');
    expect(document.querySelectorAll('[data-probe-log-state="logged"]')).toHaveLength(2);

    await page.getByRole('button', { name: 'Test x = 10' }).click();
    expect(document.querySelector('[data-active-probe-input]')?.textContent?.trim()).toBe('10');
    expect(document.querySelector('[data-active-probe-output]')?.textContent?.trim()).toBe('21');
    expect(document.querySelectorAll('[data-probe-log-state="logged"]')).toHaveLength(3);

    // Keyboard parity: ArrowRight moves between expression choices
    await page.getByRole('radio', { name: 'x plus 3' }).click();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('data-choice-value')).toBe('2x+1');

    // Commit reveals chamber and all 3 equation proofs
    await page.getByRole('button', { name: 'Check' }).click();
    expect(
      document.querySelector('[data-chamber-shutter]')?.getAttribute('data-chamber-shutter'),
    ).toBe('open');
    expect(document.querySelector('[data-probe-log-input="10"]')?.textContent).toContain(
      '2(10) + 1 = 21',
    );

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('builds L1-P4 Dual-Cue tiles with canonical x-bars terminology, non-integer x-bar ratio, and zero duplicate SVG IDs with See Example open', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1StateAtPuzzle(3),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    // Canonical x-bars / 1-tiles terminology only (never x-bag)
    const rootText =
      (document.querySelector('.practice-session-chrome') as HTMLElement | null)?.innerText ?? '';
    expect(rootText).toContain('x-bars');
    expect(rootText).toContain('1-tiles');
    expect(rootText.toLowerCase()).not.toContain('x-bag');

    // Add 3 x-bars and 2 1-tiles
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: 'Add one x-bar' }).click();
    }
    for (let i = 0; i < 2; i += 1) {
      await page.getByRole('button', { name: 'Add one 1-tile' }).click();
    }

    const xBars = Array.from(document.querySelectorAll('[data-tile-kind="x-pos"]'));
    const oneTiles = Array.from(document.querySelectorAll('[data-tile-kind="one-pos"]'));
    expect(xBars).toHaveLength(3);
    expect(oneTiles).toHaveLength(2);

    // Non-integer ~2.39:1 aspect ratio on x-bars so they never look like an integer multiple of +1
    const xRect = xBars[0].getBoundingClientRect();
    const xAspect = xRect.width / xRect.height;
    expect(xAspect).toBeGreaterThanOrEqual(2.2);
    expect(xAspect).toBeLessThanOrEqual(2.6);
    expect(Math.abs(xAspect - Math.round(xAspect))).toBeGreaterThan(0.15);

    // Open See Example modal (which mounts a second AlgebraTileCanvas) and assert 0 duplicate SVG IDs
    await page.getByRole('button', { name: 'See example for this puzzle' }).click();
    await expect.element(page.getByRole('dialog')).toBeVisible();
    assertZeroDuplicateSvgIds();
    await page.getByRole('button', { name: 'Back to Practice' }).click();

    // Check solves 3x + 2
    expect(
      document.querySelector('[data-built-expr-key]')?.getAttribute('data-built-expr-key'),
    ).toBe('3x+2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Clean structure.')).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('enforces plain-English labels, locked 0 keycap, zero pre-commit eval, and alternate valid solutions on L1-P5', async () => {
    await page.viewport(1440, 900);
    const view = await render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1StateAtPuzzle(4),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    // Plain-English labels only (never Coefficient a / Constant b)
    await expect.element(page.getByText('x groups')).toBeVisible();
    await expect.element(page.getByText('Extra ones')).toBeVisible();
    const pageText =
      (document.querySelector('.practice-session-chrome') as HTMLElement | null)?.innerText ?? '';
    expect(pageText).not.toMatch(/Coefficient|Constant/i);

    // Locked 0 keycap geometry and attributes
    const lockedZero = document.querySelector('[data-coeff-value="0"]') as HTMLButtonElement | null;
    expect(lockedZero).not.toBeNull();
    expect(lockedZero?.disabled).toBe(true);
    expect(lockedZero?.getAttribute('aria-disabled')).toBe('true');
    expect(lockedZero?.getAttribute('data-coeff-locked')).toBe('true');
    expect(parseFloat(getComputedStyle(lockedZero!).opacity)).toBeGreaterThanOrEqual(0.94);
    expect(lockedZero?.querySelector('.cut-key-slash')?.getAttribute('viewBox')).toBe('0 0 48 48');
    const slashLine = lockedZero?.querySelector('.cut-key-slash line');
    expect(slashLine?.getAttribute('x1')).toBe('10');
    expect(slashLine?.getAttribute('y1')).toBe('10');
    expect(slashLine?.getAttribute('x2')).toBe('38');
    expect(slashLine?.getAttribute('y2')).toBe('38');
    expect(lockedZero?.querySelector('.cut-key-lock')).not.toBeNull();

    // Keyboard arrow navigation skips locked 0 keycap cleanly
    await page.getByRole('button', { name: '1 x groups' }).click();
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement?.getAttribute('data-coeff-value')).toBe('4');
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('data-coeff-value')).toBe('1');

    // Select alternate valid solution 2x + 6: zero evaluation readout pre-commit
    await page.getByRole('button', { name: '2 x groups' }).click();
    await page.getByRole('button', { name: 'Extra ones +6' }).click();
    expect(document.querySelector('[data-constrain-eval="hidden"]')).not.toBeNull();
    expect(document.querySelector('[data-constrain-eval="revealed"]')).toBeNull();
    expect(document.querySelector('.machine-chassis')?.textContent).not.toContain('2(4) + 6 = 14');

    // Commit accepts 2x + 6 and reveals substitution check
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Valid rule.')).toBeVisible();
    expect(document.querySelector('[data-constrain-eval="revealed"]')?.textContent).toContain(
      '2(4) + 6 = 14',
    );
    await view.unmount();

    // Verify a second alternate valid solution (4x - 2) is also accepted cleanly
    await render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1StateAtPuzzle(4),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: '4 x groups' }).click();
    await page.getByRole('button', { name: 'Extra ones -2' }).click();
    expect(document.querySelector('[data-constrain-eval="hidden"]')).not.toBeNull();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Valid rule.')).toBeVisible();
    expect(document.querySelector('[data-constrain-eval="revealed"]')?.textContent).toContain(
      '4(4) - 2 = 14',
    );

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('marks ALL selected L1-P6 cards neutral amber on Attempt-1 miss without spoilers, then reveals proof rows on solve', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1StateAtPuzzle(5),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    // Multi-select cards are >=56px tall
    const cards = Array.from(document.querySelectorAll('.ms-card'));
    expect(cards).toHaveLength(4);
    for (const card of cards) {
      expect(card.getBoundingClientRect().height).toBeGreaterThanOrEqual(56 - 0.5);
    }

    // Attempt-1 miss: pick one match (x+x+x) and one distractor (3+x)
    await page.getByRole('button', { name: 'x plus x plus x' }).click();
    await page.getByRole('button', { name: '3 plus x' }).click();
    await page.getByRole('button', { name: 'Check' }).click();

    // ALL selected cards turn neutral amber; ZERO green selected cards; ZERO proof rows
    await expect
      .element(page.getByRole('status').getByText('Check each selected card.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-ms-state="amber-miss"]')).toHaveLength(2);
    expect(document.querySelectorAll('[data-ms-state="selected"]')).toHaveLength(0);
    expect(document.querySelector('[data-ms-option="x+x+x"]')?.getAttribute('data-ms-state')).toBe(
      'amber-miss',
    );
    expect(document.querySelector('[data-ms-option="3+x"]')?.getAttribute('data-ms-state')).toBe(
      'amber-miss',
    );
    expect(document.querySelector('[data-ms-proof]')).toBeNull();

    // Retry preserves selection; swap 3+x for x+2x and solve
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: '3 plus x' }).click();
    await page.getByRole('button', { name: 'x plus 2 x' }).click();
    await page.getByRole('button', { name: 'Check' }).click();

    await expect.element(page.getByRole('status').getByText('All matches found.')).toBeVisible();
    expect(document.querySelector('[data-ms-proof="true"]')).not.toBeNull();
    expect(document.querySelectorAll('[data-ms-proof-row][data-is-match="true"]')).toHaveLength(2);
    expect(document.querySelectorAll('[data-ms-proof-row][data-is-match="false"]')).toHaveLength(2);
    expect(document.querySelector('[data-ms-proof-row="30+x"]')?.textContent).toContain('+30 ones');
    assertZeroDuplicateSvgIds();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('renders honest Growing and Tricky completion tiers, PracticeShell fail-closed gating, dark mode, responsive viewports, and reduced motion', async () => {
    await page.viewport(1440, 900);

    // Growing tier (3 of 6 first-try wins): Good practice!, Practice Again primary, Next Lesson secondary
    const growingView = await render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1CompletedState(3),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
      nextLesson: {
        title: 'Combining Like Terms & Distributing',
        href: '/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice',
      },
    });
    await expect.element(page.getByRole('heading', { name: 'Good practice!' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Practice Again' })).toBeVisible();
    await expect.element(page.getByRole('link', { name: /Next Lesson/i })).toBeVisible();
    const growingText =
      (document.querySelector('.complete-screen') as HTMLElement | null)?.innerText ?? '';
    expect(growingText).not.toMatch(/%|\b[A-F][+-]?\b|3\s*\/\s*6/);
    assertZeroRawLatexDelimiters();
    await growingView.unmount();

    // Tricky tier (1 of 6 first-try wins): That set was tricky., Try Again primary, Next Lesson omitted
    const trickyView = await render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1CompletedState(1),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
      nextLesson: {
        title: 'Combining Like Terms & Distributing',
        href: '/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice',
      },
    });
    await expect.element(page.getByRole('heading', { name: 'That set was tricky.' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('link', { name: /Next Lesson/i })).not.toBeInTheDocument();
    const trickyText =
      (document.querySelector('.complete-screen') as HTMLElement | null)?.innerText ?? '';
    expect(trickyText).not.toMatch(/%|\b[A-F][+-]?\b|1\s*\/\s*6/);
    await trickyView.unmount();

    // PracticeShell fail-closed when preAlgebraSpec is omitted
    const lessonHref =
      MOCK_LESSON_DETAIL.overviewHref ??
      '/learn/math/pre-algebra-expressions/variables-and-structure';
    const failClosedView = await render(PracticeShell, {
      lesson: MOCK_LESSON_DETAIL,
      lessonHref,
      renderedMathMap: TEST_MATH_MAP,
    });
    await expect
      .element(page.getByText('Interactive practice for this lesson is not available yet.'))
      .toBeVisible();
    await failClosedView.unmount();

    // PracticeShell live rendering + Dark theme + Mobile Portrait + Mobile Landscape + Reduced Motion
    document.documentElement.dataset.theme = 'dark';
    await setReducedMotionEmulation(true);
    const liveShellView = await render(PracticeShell, {
      lesson: MOCK_LESSON_DETAIL,
      lessonHref,
      preAlgebraSpec: L1_SPEC,
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    await expect.element(page.getByText('See it first')).toBeVisible();
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect.element(page.getByText('If x = 4, what is the value of 3x?')).toBeVisible();

    await page.viewport(390, 844);
    await tick();
    assertNoHorizontalOverflow();
    assertTypographyAndTouchTargets(44);
    assertZeroDuplicateSvgIds();

    await page.viewport(844, 390);
    await tick();
    assertNoHorizontalOverflow();
    assertTypographyAndTouchTargets(40);
    assertZeroDuplicateSvgIds();
    await liveShellView.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('runs Like Terms and Distributing intro through all 6 puzzles to Strong completion and auto-skips intro on Practice Again', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L2_SPEC,
      renderedMathMap: TEST_L2_MATH_MAP,
      isGuest: true,
      nextLesson: {
        title: 'Equations as Balanced Scales',
        href: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice',
      },
      exitHref: '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
      courseHref: '/learn/math/pre-algebra-expressions',
      courseTitle: 'Pre-Algebra: Expressions & Early Equations',
    });

    await expect.element(page.getByText('0 of 6')).toBeVisible();
    await expect.element(page.getByText('See it first')).toBeVisible();
    await expect
      .element(page.getByRole('heading', { name: 'How Tiles and Area Models work' }))
      .toBeVisible();
    expect(document.querySelector('[data-intro-variant="tiles-and-area"]')).not.toBeNull();
    expect(document.querySelector('[data-intro-variant="tiles-and-area"]')?.textContent).toContain(
      '2(x + 1) = 2x + 2',
    );
    await expect.element(page.getByText('Opposite tiles cancel to 0')).toBeVisible();
    await expect
      .element(page.getByRole('button', { name: /See Example/i }))
      .not.toBeInTheDocument();

    const startBtn = document.querySelector('[id$="-dock-start"]') as HTMLButtonElement | null;
    expect(startBtn).not.toBeNull();
    expect(startBtn!.getBoundingClientRect().height).toBeGreaterThanOrEqual(52 - 0.5);
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertZeroRawLatexDelimiters();

    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Simplify 2x + 3 + x.')).toBeVisible();
    expect(document.activeElement?.classList.contains('prompt-heading')).toBe(true);

    // Puzzle 1: group like terms 2x + 3 + x -> 3x + 3
    await page.getByRole('radio', { name: '3 x plus 3' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Grouped cleanly.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 2: broken claim 3x + 5 = 8x -> No
    await expect.element(page.getByText('2 of 6')).toBeVisible();
    await page.getByRole('radio', { name: 'No, they are not equivalent' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Good catch.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 3: area distribution 3(x + 2) -> 3x and +6
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    (document.querySelector('[data-area-option="3x"]') as HTMLButtonElement).click();
    await tick();
    (document.querySelector('[data-area-option="+6"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Full distribution.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 4: negative area distribution -2(x - 5) -> -2x and +10
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    (document.querySelector('[data-area-option="-2x"]') as HTMLButtonElement).click();
    await tick();
    (document.querySelector('[data-area-option="+10"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Sign flip caught.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 5: single-board zero-pair cancel + build 3x + 7
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Cancel +x / -x pair' }).click();
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: 'Add one x-bar' }).click();
    }
    for (let i = 0; i < 7; i += 1) {
      await page.getByRole('button', { name: 'Add one 1-tile' }).click();
    }
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Clean cancellation.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 6: multi-select equivalent to 2(x + 3) + x
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    (document.querySelector('[data-ms-option="3x+6"]') as HTMLButtonElement).click();
    (document.querySelector('[data-ms-option="3(x+2)"]') as HTMLButtonElement).click();
    (document.querySelector('[data-ms-option="2x+6+x"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Every equivalent form spotted.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Strong completion with zero percentages, raw scores, letter grades, or raw LaTeX
    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect
      .element(page.getByRole('link', { name: /Next Lesson/i }))
      .toHaveAttribute(
        'href',
        '/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice',
      );
    const completeText =
      (document.querySelector('.complete-screen') as HTMLElement | null)?.innerText ?? '';
    expect(completeText).not.toMatch(/%|\b[A-F][+-]?\b|6\s*\/\s*6/);
    assertZeroRawLatexDelimiters();
    assertTypographyAndTouchTargets();

    // Practice Again skips intro straight to puzzle 1
    await page.getByRole('button', { name: 'Practice Again' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Simplify 2x + 3 + x.')).toBeVisible();
    await expect.element(page.getByText('See it first')).not.toBeInTheDocument();
    expect(
      document.querySelector('[data-session-number]')?.getAttribute('data-session-number'),
    ).toBe('2');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('transitions scattered tiles to sorted lanes on tile-canvas-choice and restores focus on See Example Escape', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L2_SPEC,
      initialState: createL2StateAtPuzzle(0),
      renderedMathMap: TEST_L2_MATH_MAP,
      isGuest: true,
    });

    // Pre-commit: scattered tile clusters visible, sorted lanes absent
    expect(document.querySelector('[data-tile-choice-state="scattered"]')).not.toBeNull();
    expect(document.querySelectorAll('[data-tile-cluster]')).toHaveLength(3);
    expect(document.querySelector('[data-sorted-lanes]')).toBeNull();

    // Open See Example modal (tile-simplify-choice), verify dummy visual and Escape focus return
    const triggerBtn = document.querySelector('.see-example-pill') as HTMLButtonElement | null;
    expect(triggerBtn).not.toBeNull();
    await page.getByRole('button', { name: 'See example for this puzzle' }).click();
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog).not.toBeNull();
    expect(dialog?.getAttribute('data-example-format')).toBe('tile-simplify-choice');
    expect(dialog?.textContent).toContain('x + 2 + x = 2x + 2');
    assertZeroDuplicateSvgIds();

    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(triggerBtn);

    // Attempt-1 conjoining miss (6x): non-spoiling Try Again only, tiles stay scattered
    await page.getByRole('radio', { name: '6 x' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Do not merge x-bars with 1-tiles.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(document.querySelector('[data-tile-choice-state="scattered"]')).not.toBeNull();
    expect(document.querySelector('[data-sorted-lanes]')).toBeNull();

    // Solve as 3x + 3: tiles group cleanly into x-bars and 1-tiles lanes
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: '3 x plus 3' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Grouped cleanly.')).toBeVisible();
    expect(document.querySelector('[data-tile-choice-state="sorted"]')).not.toBeNull();
    expect(
      document.querySelectorAll('[data-sorted-lane="x-bars"] [data-tile-kind="x-pos"]'),
    ).toHaveLength(3);
    expect(
      document.querySelectorAll('[data-sorted-lane="one-tiles"] [data-tile-kind="one-pos"]'),
    ).toHaveLength(3);
    const boardText = document.querySelector('[data-tile-choice-state="sorted"]')?.textContent;
    expect(boardText).toContain('Like terms grouped');
    expect(boardText).toContain('x-bars');
    expect(boardText?.toLowerCase()).not.toContain('x-bag');
    assertZeroDuplicateSvgIds();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('reveals immediate tile counterexample proof on broken-claim miss and keeps landscape actions side-by-side', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L2_SPEC,
      initialState: createL2StateAtPuzzle(1),
      renderedMathMap: TEST_L2_MATH_MAP,
      isGuest: true,
    });

    // Pre-commit: zero counterexample proof pills
    expect(document.querySelector('[data-counterexample-proof]')).toBeNull();
    expect(document.querySelector('[data-counterexample-gap]')).toBeNull();

    // Wrong pick reveals substitution proof immediately with [Try Again | Continue]
    await page.getByRole('radio', { name: 'Yes, they are equivalent' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Testing x = 2 separates them.'))
      .toBeVisible();
    expect(document.querySelector('[data-counterexample-proof="left"]')?.textContent).toContain(
      '3(2) + 5 = 11',
    );
    expect(document.querySelector('[data-counterexample-proof="right"]')?.textContent).toContain(
      '8(2) = 16',
    );
    expect(document.querySelector('[data-counterexample-gap="true"]')?.textContent).toContain(
      '11 != 16',
    );
    assertZeroDuplicateSvgIds();

    // Mobile Landscape (844x390): Try Again and Continue stay side-by-side without overflow
    await page.viewport(844, 390);
    await tick();
    const retryBtn = document.querySelector('[id$="-dock-retry"]') as HTMLButtonElement | null;
    const continueBtn = document.querySelector(
      '[id$="-dock-continue"]',
    ) as HTMLButtonElement | null;
    expect(retryBtn).not.toBeNull();
    expect(continueBtn).not.toBeNull();
    const retryRect = retryBtn!.getBoundingClientRect();
    const continueRect = continueBtn!.getBoundingClientRect();
    expect(retryRect.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(continueRect.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(retryRect.right).toBeLessThanOrEqual(continueRect.left + 0.5);
    assertNoHorizontalOverflow();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('supports direct-click Area Canvas with auto-advance, neutral amber Attempt-1 cells, zero-CLS picker header lock, and negative sign-flip proof', async () => {
    await page.viewport(1440, 900);
    const posView = await render(PreAlgebraLesson, {
      spec: L2_SPEC,
      initialState: createL2StateAtPuzzle(2),
      renderedMathMap: TEST_L2_MATH_MAP,
      isGuest: true,
    });

    const leftCell = document.querySelector('[data-area-cell="left"]') as HTMLButtonElement | null;
    const rightCell = document.querySelector(
      '[data-area-cell="right"]',
    ) as HTMLButtonElement | null;
    const pickerHead = document.querySelector('[data-area-picker-head]') as HTMLElement | null;
    const pickerKeys = document.querySelector('.picker-keys') as HTMLElement | null;
    expect(leftCell).not.toBeNull();
    expect(rightCell).not.toBeNull();
    expect(pickerHead).not.toBeNull();
    expect(pickerKeys).not.toBeNull();

    // Area cells >=56px tall and picker buttons >=44px tall
    expect(leftCell!.getBoundingClientRect().height).toBeGreaterThanOrEqual(56 - 0.5);
    expect(rightCell!.getBoundingClientRect().height).toBeGreaterThanOrEqual(56 - 0.5);
    for (const btn of Array.from(document.querySelectorAll('[data-area-option]'))) {
      expect(btn.getBoundingClientRect().height).toBeGreaterThanOrEqual(44 - 0.5);
    }

    // Open See Example modal (area-distribute) and verify dummy visual + focus return
    const triggerBtn = document.querySelector('.see-example-pill') as HTMLButtonElement | null;
    await page.getByRole('button', { name: 'See example for this puzzle' }).click();
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog?.getAttribute('data-example-format')).toBe('area-distribute');
    expect(dialog?.textContent).toContain('2(x + 1) = 2x + 2');
    assertZeroDuplicateSvgIds();
    await page.getByRole('button', { name: 'Back to Practice' }).click();
    expect(document.activeElement).toBe(triggerBtn);

    // Keyboard ArrowRight / ArrowLeft switches active cell cleanly
    leftCell!.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(rightCell);
    expect(rightCell?.getAttribute('data-area-tone')).toBe('active');
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(leftCell);
    expect(leftCell?.getAttribute('data-area-tone')).toBe('active');

    // Picking left term 3x auto-advances selection to unfilled right cell
    (document.querySelector('[data-area-option="3x"]') as HTMLButtonElement).click();
    await tick();
    expect(rightCell?.getAttribute('data-area-tone')).toBe('active');
    expect(document.querySelector('[data-area-option="+6"]')).not.toBeNull();
    expect(pickerHead?.textContent).toContain('Right region');

    // Record vertical position before commit to assert 0.0px CLS on lock/reveal
    const pickerKeysTopBefore = pickerKeys!.getBoundingClientRect().top;

    // Attempt-1 miss with correct left (3x) and wrong right (+2): BOTH cells neutral amber
    (document.querySelector('[data-area-option="+2"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Multiply both terms inside.'))
      .toBeVisible();
    expect(leftCell?.getAttribute('data-area-tone')).toBe('miss');
    expect(rightCell?.getAttribute('data-area-tone')).toBe('miss');
    expect(leftCell?.classList.contains('area-cell--miss')).toBe(true);
    expect(rightCell?.classList.contains('area-cell--miss')).toBe(true);
    expect(leftCell?.classList.contains('area-cell--leaf')).toBe(false);
    expect(getComputedStyle(pickerHead!).visibility).toBe('hidden');
    expect(
      Math.abs(pickerKeys!.getBoundingClientRect().top - pickerKeysTopBefore),
    ).toBeLessThanOrEqual(0.5);
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();

    // Retry, click directly on right cell, pick +6, and solve
    await page.getByRole('button', { name: 'Try Again' }).click();
    rightCell!.click();
    await tick();
    (document.querySelector('[data-area-option="+6"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Full distribution.')).toBeVisible();
    expect(leftCell?.getAttribute('data-area-tone')).toBe('leaf');
    expect(rightCell?.getAttribute('data-area-tone')).toBe('sky');
    expect(document.querySelector('[data-area-result-proof="true"]')?.textContent).toContain(
      '3x + 6',
    );
    expect(getComputedStyle(pickerHead!).visibility).toBe('hidden');
    expect(
      Math.abs(pickerKeys!.getBoundingClientRect().top - pickerKeysTopBefore),
    ).toBeLessThanOrEqual(0.5);
    assertZeroDuplicateSvgIds();
    await posView.unmount();

    // Negative factor area canvas: -2(x - 5) Attempt-1 sign-drop amber + Attempt-2 polarity flip proof
    const negView = await render(PreAlgebraLesson, {
      spec: L2_SPEC,
      initialState: createL2StateAtPuzzle(3),
      renderedMathMap: TEST_L2_MATH_MAP,
      isGuest: true,
    });

    const negLeftCell = document.querySelector('[data-area-cell="left"]') as HTMLButtonElement;
    const negRightCell = document.querySelector('[data-area-cell="right"]') as HTMLButtonElement;
    const negPickerHead = document.querySelector('[data-area-picker-head]') as HTMLElement;
    const negPickerKeys = document.querySelector('.picker-keys') as HTMLElement;
    const negKeysTopBefore = negPickerKeys.getBoundingClientRect().top;

    (document.querySelector('[data-area-option="-2x"]') as HTMLButtonElement).click();
    await tick();
    expect(negRightCell.getAttribute('data-area-tone')).toBe('active');
    (document.querySelector('[data-area-option="-10"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();

    await expect
      .element(page.getByRole('status').getByText('Check the second sign closely.'))
      .toBeVisible();
    expect(negLeftCell.getAttribute('data-area-tone')).toBe('miss');
    expect(negRightCell.getAttribute('data-area-tone')).toBe('miss');
    expect(document.querySelector('[data-sign-flip-note]')).toBeNull();

    // Attempt-2 miss auto-reveals verified -2x and +10 polarity flip proof with zero CLS
    await page.getByRole('button', { name: 'Try Again' }).click();
    negRightCell.click();
    await tick();
    (document.querySelector('[data-area-option="-7"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();

    await expect
      .element(page.getByRole('status').getByText('Both signs flip to -2x + 10.'))
      .toBeVisible();
    expect(negLeftCell.getAttribute('data-area-tone')).toBe('neg');
    expect(negRightCell.getAttribute('data-area-tone')).toBe('sky');
    expect(document.querySelector('[data-area-proof-note="left"]')?.textContent).toContain(
      '(-2)(x) = -2x',
    );
    expect(document.querySelector('[data-sign-flip-note="true"]')?.textContent).toContain(
      '(-2)(-5) = +10',
    );
    expect(document.querySelector('[data-area-result-proof="true"]')?.textContent).toContain(
      '-2x + 10',
    );
    expect(getComputedStyle(negPickerHead).visibility).toBe('hidden');
    expect(
      Math.abs(negPickerKeys.getBoundingClientRect().top - negKeysTopBefore),
    ).toBeLessThanOrEqual(0.5);
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).toBeVisible();
    assertZeroDuplicateSvgIds();
    await negView.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('cancels +x / -x zero-pair to opacity 0 on one unified board in reduced motion and builds 3x + 7', async () => {
    await page.viewport(1440, 900);
    await setReducedMotionEmulation(true);
    render(PreAlgebraLesson, {
      spec: L2_SPEC,
      initialState: createL2StateAtPuzzle(4),
      renderedMathMap: TEST_L2_MATH_MAP,
      isGuest: true,
    });

    // Strictly ONE unified board (zero duplicate source/workspace boards) and x-bars terminology
    expect(document.querySelectorAll('.tile-board')).toHaveLength(1);
    const rootText =
      (document.querySelector('.practice-session-chrome') as HTMLElement | null)?.innerText ?? '';
    expect(rootText).toContain('x-bars');
    expect(rootText).toContain('1-tiles');
    expect(rootText.toLowerCase()).not.toContain('x-bag');

    const cancelBtn = document.querySelector(
      '[data-zero-pair-action="cancel"]',
    ) as HTMLButtonElement | null;
    const posZpTile = document.querySelector('[data-zp-tile="pos"]') as HTMLElement | null;
    const negZpTile = document.querySelector('[data-zp-tile="neg"]') as HTMLElement | null;
    expect(cancelBtn).not.toBeNull();
    expect(posZpTile).not.toBeNull();
    expect(negZpTile).not.toBeNull();
    expect(cancelBtn!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(getComputedStyle(posZpTile!).opacity).toBe('1');
    expect(getComputedStyle(negZpTile!).opacity).toBe('1');

    // Open See Example modal (tile-builder with zero-pair note), check 0 duplicate SVG IDs, Escape restores focus
    const triggerBtn = document.querySelector('.see-example-pill') as HTMLButtonElement | null;
    await page.getByRole('button', { name: 'See example for this puzzle' }).click();
    const dialog = document.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog?.getAttribute('data-example-format')).toBe('tile-builder');
    expect(dialog?.textContent).toContain('+x and -x cancel to 0');
    assertZeroDuplicateSvgIds();
    await userEvent.keyboard('{Escape}');
    expect(document.activeElement).toBe(triggerBtn);

    // Click Cancel +x / -x pair: cancelled pair stays opacity: 0 under prefers-reduced-motion
    await page.getByRole('button', { name: 'Cancel +x / -x pair' }).click();
    await tick();
    expect(cancelBtn?.textContent?.trim()).toBe('Zero-pair cancelled');
    expect(cancelBtn?.disabled).toBe(true);
    expect(document.activeElement?.getAttribute('data-tile-action')).toBe('add-x');
    expect(getComputedStyle(posZpTile!).opacity).toBe('0');
    expect(getComputedStyle(negZpTile!).opacity).toBe('0');
    expect(document.querySelector('[data-zp-pair="true"]')?.textContent).toContain(
      '+x and -x cancelled to 0',
    );

    // Build 3x + 7 on the same unified board and solve
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: 'Add one x-bar' }).click();
    }
    for (let i = 0; i < 7; i += 1) {
      await page.getByRole('button', { name: 'Add one 1-tile' }).click();
    }
    expect(
      document.querySelector('[data-built-expr-key]')?.getAttribute('data-built-expr-key'),
    ).toBe('3x+7');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Clean cancellation.')).toBeVisible();
    expect(document.querySelectorAll('.tile-board')).toHaveLength(1);
    assertZeroDuplicateSvgIds();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('marks all selected multi-select cards neutral amber on Like Terms and Distributing Attempt-1 miss and renders cleanly in Dark mode across Mobile viewports', async () => {
    await page.viewport(1440, 900);
    const msView = await render(PreAlgebraLesson, {
      spec: L2_SPEC,
      initialState: createL2StateAtPuzzle(5),
      renderedMathMap: TEST_L2_MATH_MAP,
      isGuest: true,
    });

    // Attempt-1 miss on 2(x + 3) + x: pick one match (3x+6) and one distractor (2x+3+x)
    (document.querySelector('[data-ms-option="3x+6"]') as HTMLButtonElement).click();
    (document.querySelector('[data-ms-option="2x+3+x"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();

    await expect
      .element(page.getByRole('status').getByText('Check how 2 distributes.'))
      .toBeVisible();
    expect(document.querySelectorAll('[data-ms-state="amber-miss"]')).toHaveLength(2);
    expect(document.querySelectorAll('[data-ms-state="selected"]')).toHaveLength(0);
    expect(document.querySelector('[data-ms-proof]')).toBeNull();

    // Retry, swap distractor for remaining matches, and verify proof rows
    await page.getByRole('button', { name: 'Try Again' }).click();
    (document.querySelector('[data-ms-option="2x+3+x"]') as HTMLButtonElement).click();
    (document.querySelector('[data-ms-option="3(x+2)"]') as HTMLButtonElement).click();
    (document.querySelector('[data-ms-option="2x+6+x"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();

    await expect
      .element(page.getByRole('status').getByText('Every equivalent form spotted.'))
      .toBeVisible();
    expect(document.querySelectorAll('[data-ms-proof-row][data-is-match="true"]')).toHaveLength(3);
    expect(document.querySelectorAll('[data-ms-proof-row][data-is-match="false"]')).toHaveLength(1);
    assertZeroDuplicateSvgIds();
    await msView.unmount();

    // Dark theme + Mobile Portrait (390x844) + Mobile Landscape (844x390) across L2 Intro, Area Canvas, and Zero-Pair Builder
    document.documentElement.dataset.theme = 'dark';
    for (const targetState of [
      initPreAlgebra(L2_SPEC),
      createL2StateAtPuzzle(2),
      createL2StateAtPuzzle(4),
    ]) {
      const view = await render(PreAlgebraLesson, {
        spec: L2_SPEC,
        initialState: targetState,
        renderedMathMap: TEST_L2_MATH_MAP,
        isGuest: true,
      });

      await page.viewport(390, 844);
      await tick();
      assertNoHorizontalOverflow();
      assertTypographyAndTouchTargets(44);
      assertZeroDuplicateSvgIds();
      assertZeroRawLatexDelimiters();

      await page.viewport(844, 390);
      await tick();
      assertNoHorizontalOverflow();
      assertTypographyAndTouchTargets(40);
      assertZeroDuplicateSvgIds();
      assertZeroRawLatexDelimiters();

      await view.unmount();
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
