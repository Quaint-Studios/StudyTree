import '../../../app.css';
import { tick } from 'svelte';
import { cdp, page, userEvent } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import rawL1Spec from '@curriculum/mathematics/stage-3/16-pre-algebra-expressions/u1-l1-variables-and-structure.json';
import rawL2Spec from '@curriculum/mathematics/stage-3/16-pre-algebra-expressions/u4-l1-like-terms-and-distributing.json';
import rawL3Spec from '@curriculum/mathematics/stage-3/16-pre-algebra-expressions/u5-l1-equations-as-balanced-scales.json';
import rawL4Spec from '@curriculum/mathematics/stage-3/16-pre-algebra-expressions/u5-l2-two-step-equations-undoing.json';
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
const L3_SPEC: PreAlgebraLessonSpec = parsePreAlgebraLessonSpec(rawL3Spec);
const L4_SPEC: PreAlgebraLessonSpec = parsePreAlgebraLessonSpec(rawL4Spec);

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
const TEST_L3_MATH_MAP = buildTestRenderedMathMap(L3_SPEC);
const TEST_L4_MATH_MAP = buildTestRenderedMathMap(L4_SPEC);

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
  let state = initPreAlgebra(L1_SPEC, { sessionNumber: 2 });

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
  let state = initPreAlgebra(L2_SPEC, { sessionNumber: 2 });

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

function createL3StateAtPuzzle(targetPuzzleIndex: number): PreAlgebraState {
  let state = initPreAlgebra(L3_SPEC, { sessionNumber: 2 });

  const solvers: ReadonlyArray<() => void> = [
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: '9' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: 'no' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub4' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'div3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'subX' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
  ];

  for (let i = 0; i < targetPuzzleIndex; i += 1) {
    solvers[i]?.();
  }
  return state;
}

function createL4StateAtPuzzle(targetPuzzleIndex: number): PreAlgebraState {
  let state = initPreAlgebra(L4_SPEC, { sessionNumber: 2 });

  const solvers: ReadonlyArray<() => void> = [
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'div2' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: 'no' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'div3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub2' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'add5' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'div2' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub4' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'divNeg3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    },
  ];

  for (let i = 0; i < targetPuzzleIndex; i += 1) {
    solvers[i]?.();
  }
  return state;
}

function createL4CompletedState(firstTryWins: number): PreAlgebraState {
  let state = initPreAlgebra(L4_SPEC, { sessionNumber: 2 });

  const solveRight = [
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'div2' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: 'no' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'div3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub2' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'add5' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'div2' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub4' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'divNeg3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub2x' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'add7' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'div3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    },
  ];

  const missThenResolve = [
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'add3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'div2' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: 'yes' });
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub2' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub2' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub5' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'div2' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'add4' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'divNeg3' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    },
    () => {
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'add2x' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
      [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub7' });
      [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    },
  ];

  for (let i = 0; i < L4_SPEC.puzzles.length; i += 1) {
    if (i < firstTryWins) {
      solveRight[i]();
    } else {
      missThenResolve[i]();
    }
    [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
  }

  return state;
}

function createL1CompletedState(firstTryWins: number): PreAlgebraState {
  let state = initPreAlgebra(L1_SPEC, { sessionNumber: 2 });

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

function assertStationaryCenterEquals(selector = '.eq-sign'): void {
  const signs = Array.from(document.querySelectorAll(selector));
  expect(signs.length).toBeGreaterThanOrEqual(2);
  const firstRect = signs[0].getBoundingClientRect();
  const anchorCenter = firstRect.left + firstRect.width / 2;
  for (let i = 1; i < signs.length; i += 1) {
    const rect = signs[i].getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    expect(
      Math.abs(center - anchorCenter),
      `Equation row ${i} equals sign must stay centered within 1px`,
    ).toBeLessThanOrEqual(1.0);
  }
}

function assertBalanceSvgFontFloor(): void {
  const svgs = Array.from(document.querySelectorAll('.roberval-svg'));
  expect(svgs.length).toBeGreaterThan(0);
  for (const svg of svgs) {
    const svgRect = svg.getBoundingClientRect();
    expect(svgRect.width).toBeGreaterThan(0);
    const scale = svgRect.width / 440;
    for (const textNode of Array.from(svg.querySelectorAll('text'))) {
      const svgFontUnits = parseFloat(textNode.getAttribute('font-size') ?? '0');
      expect(svgFontUnits).toBeGreaterThanOrEqual(19.5 - 0.01);
      expect(
        svgFontUnits * scale,
        `Rendered SVG text "${textNode.textContent?.trim()}" must be >= 14px`,
      ).toBeGreaterThanOrEqual(14 - 0.15);
    }
  }
}

function assertZeroRobervalPinDrift(): void {
  for (const side of ['left', 'right'] as const) {
    const beamPin = document.querySelector(`[data-pin="beam-${side}"]`);
    const panPin = document.querySelector(`[data-pin="pan-${side}"]`);
    expect(beamPin).not.toBeNull();
    expect(panPin).not.toBeNull();
    const beamRect = beamPin!.getBoundingClientRect();
    const panRect = panPin!.getBoundingClientRect();
    const bx = beamRect.left + beamRect.width / 2;
    const by = beamRect.top + beamRect.height / 2;
    const px = panRect.left + panRect.width / 2;
    const py = panRect.top + panRect.height / 2;
    expect(
      Math.hypot(bx - px, by - py),
      `${side} Roberval linkage pin drift must stay < 1px`,
    ).toBeLessThan(1.0);
  }
}

function assertFlatStageSurface(): void {
  expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
  expect(document.querySelectorAll('.stage-top-bar')).toHaveLength(0);
  expect(document.querySelectorAll('.see-example-pill')).toHaveLength(0);
  const stageShell = document.querySelector('.stage-shell') as HTMLElement | null;
  if (stageShell) {
    expect(getComputedStyle(stageShell).backgroundImage).toBe('none');
  }
  const stageVisual = document.querySelector('.stage-visual') as HTMLElement | null;
  if (stageVisual) {
    expect(getComputedStyle(stageVisual).backgroundImage).toBe('none');
  }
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
      (el.tagName === 'A' && el.hasAttribute('href') && !isInlineProseLink);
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

  it('runs first-visit in-stage worked examples starting at 1 of 6 through all 6 puzzles to Strong completion, auto-skips repeat formats, and skips examples on Practice Again', async () => {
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

    // Untimed header (no Flash/Steady controls) and Puzzle 1 starts at 1 of 6 in full-size example phase
    await expect.element(page.getByRole('radio', { name: 'Flash' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('radio', { name: 'Steady' })).not.toBeInTheDocument();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('0 of 6')).not.toBeInTheDocument();
    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await expect
      .element(page.getByText('Substitute x = 5 into 2x + 3 and multiply before adding.'))
      .toBeVisible();
    await expect.element(page.getByText('Step 1 of 2')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Skip Example' })).toBeVisible();
    expect(document.querySelector('[data-example-output]')?.textContent?.trim()).toBe('?');
    assertFlatStageSurface();

    // Advance Step 1 -> Step 2, verify highlighted demo choice has opacity 1, then Step Back -> Step 2 -> Start Practice
    const dockEl = document.querySelector('.action-dock') as HTMLElement | null;
    expect(dockEl).not.toBeNull();
    const dockHeightStep1 = dockEl!.getBoundingClientRect().height;

    await page.getByRole('button', { name: 'Run Input x = 5' }).click();
    await expect.element(page.getByText('2(5) + 3 equals 13.')).toBeVisible();
    await expect.element(page.getByText('Step 2 of 2')).toBeVisible();
    expect(document.querySelector('[data-example-output]')?.textContent?.trim()).toBe('13');
    const highlightEl = document.querySelector(
      '[data-example-choice-highlight="true"]',
    ) as HTMLElement | null;
    expect(highlightEl).not.toBeNull();
    expect(getComputedStyle(highlightEl!).opacity).toBe('1');
    expect(Math.abs(dockEl!.getBoundingClientRect().height - dockHeightStep1)).toBeLessThanOrEqual(
      0.5,
    );

    await page.getByRole('button', { name: 'Step Back' }).click();
    await expect.element(page.getByText('Step 1 of 2')).toBeVisible();
    await page.getByRole('button', { name: 'Run Input x = 5' }).click();

    const startBtn = document.querySelector(
      '[id$="-dock-example-next"]',
    ) as HTMLButtonElement | null;
    expect(startBtn).not.toBeNull();
    expect(startBtn!.getBoundingClientRect().height).toBeGreaterThanOrEqual(52 - 0.5);
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertZeroRawLatexDelimiters();

    // Start Practice transitions to Puzzle 1 active and moves focus to prompt heading with 0.0px dock CLS
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('If x = 4, what is the value of 3x?')).toBeVisible();
    expect(document.activeElement?.classList.contains('unified-prompt-heading')).toBe(true);
    expect(Math.abs(dockEl!.getBoundingClientRect().height - dockHeightStep1)).toBeLessThanOrEqual(
      0.5,
    );
    assertFlatStageSurface();

    // P1: Solve 3x at x = 4 as 12
    await page.getByRole('radio', { name: '12' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Exact reading.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P2: Opens broken-claim example -> 1-click Skip Example -> solve with No
    await expect.element(page.getByText('2 of 6')).toBeVisible();
    await expect
      .element(page.getByText('Test more than one value of x to check an always claim.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: 'No, 2x can be equal or bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Solid counterexample.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P3: Same 'rule-machine' format as P1 -> AUTO-SKIPS straight to active!
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    expect(document.querySelector('[data-phase]')?.getAttribute('data-phase')).toBe('active');
    await expect.element(page.getByText('Example', { exact: true })).not.toBeInTheDocument();
    await page.getByRole('button', { name: 'Test x = 5' }).click();
    await page.getByRole('button', { name: 'Test x = 10' }).click();
    await page.getByRole('radio', { name: '2 x plus 1' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Rule deduced.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P4: Opens tile-builder example -> Skip Example -> Build 3x + 2
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    await expect
      .element(page.getByText('Place x-bars in the green lane and 1-tiles in the blue lane.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: 'Add one x-bar' }).click();
    }
    for (let i = 0; i < 2; i += 1) {
      await page.getByRole('button', { name: 'Add one 1-tile' }).click();
    }
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Clean structure.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P5: Opens constraint-builder example -> Skip Example -> Build 3x + 2
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    await expect
      .element(page.getByText('Pick x groups and extra ones that hit the target output at x = 3.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('button', { name: '3 x groups' }).click();
    await page.getByRole('button', { name: 'Extra ones +2' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Valid rule.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // P6: Opens multi-select-equiv example -> Skip Example -> Pick x + x + x and x + 2x
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    await expect
      .element(page.getByText('Select every card that matches 2x for any value of x.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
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

    // Practice Again auto-skips all examples straight to Puzzle 1 active
    await page.getByRole('button', { name: 'Practice Again' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('If x = 4, what is the value of 3x?')).toBeVisible();
    await expect.element(page.getByText('Example', { exact: true })).not.toBeInTheDocument();
    expect(document.querySelector('[data-phase]')?.getAttribute('data-phase')).toBe('active');
    expect(
      document.querySelector('[data-session-number]')?.getAttribute('data-session-number'),
    ).toBe('2');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('opens in-stage See Example with zero modals, preserves active puzzle inputs across Back to Practice and Escape, and restores focus cleanly', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L1_SPEC,
      initialState: createL1StateAtPuzzle(0),
      renderedMathMap: TEST_MATH_MAP,
      isGuest: true,
    });

    // Verify labeled See Example button in unifiedPrompt (>=44px, text label, zero bare ? button, zero modals)
    const triggerBtn = document.querySelector(
      '[id$="-prompt-action-btn"]',
    ) as HTMLButtonElement | null;
    expect(triggerBtn).not.toBeNull();
    expect(triggerBtn?.textContent?.trim()).toBe('See Example');
    expect(triggerBtn!.getBoundingClientRect().height).toBeGreaterThanOrEqual(44 - 0.5);
    const bareQuestionButtons = Array.from(document.querySelectorAll('button')).filter(
      (btn) => btn.textContent?.trim() === '?',
    );
    expect(bareQuestionButtons).toHaveLength(0);
    assertFlatStageSurface();

    // Select an active puzzle choice (34) before opening mid-puzzle example
    await page.getByRole('radio', { name: '34' }).click();
    await expect
      .element(page.getByRole('radio', { name: '34' }))
      .toHaveAttribute('aria-checked', 'true');

    // Open in-stage example: ZERO [role="dialog"], mid-puzzle origin, Back to Practice button
    await page.getByRole('button', { name: 'See Example' }).click();
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
    const stageShell = document.querySelector('.stage-shell') as HTMLElement | null;
    expect(stageShell?.getAttribute('data-phase')).toBe('example');
    expect(stageShell?.getAttribute('data-example-origin')).toBe('mid-puzzle');
    expect(stageShell?.getAttribute('data-example-format')).toBe('rule-machine');
    await expect
      .element(page.getByText('Substitute x = 5 into 2x + 3 and multiply before adding.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Back to Practice' })).toBeVisible();
    assertZeroDuplicateSvgIds();

    // Advance to Step 2 and return via dock Back to Practice
    await page.getByRole('button', { name: 'Run Input x = 5' }).click();
    await expect.element(page.getByText('2(5) + 3 equals 13.')).toBeVisible();
    const dockBackBtn = document.querySelector(
      '[id$="-dock-example-next"]',
    ) as HTMLButtonElement | null;
    expect(dockBackBtn).not.toBeNull();
    expect(dockBackBtn?.textContent?.trim()).toBe('Back to Practice');
    dockBackBtn?.click();
    await tick();
    expect(stageShell?.getAttribute('data-phase')).toBe('active');
    expect(document.activeElement?.id).toMatch(/-prompt-action-btn$/);
    await expect
      .element(page.getByRole('radio', { name: '34' }))
      .toHaveAttribute('aria-checked', 'true');

    // Re-open and dismiss via Escape restoring focus to See Example and preserving choice 34
    await page.getByRole('button', { name: 'See Example' }).click();
    expect(stageShell?.getAttribute('data-phase')).toBe('example');
    await userEvent.keyboard('{Escape}');
    expect(stageShell?.getAttribute('data-phase')).toBe('active');
    expect(document.activeElement?.id).toMatch(/-prompt-action-btn$/);
    await expect
      .element(page.getByRole('radio', { name: '34' }))
      .toHaveAttribute('aria-checked', 'true');

    // Re-open and dismiss via top-bar Back to Practice
    await page.getByRole('button', { name: 'See Example' }).click();
    await page.getByRole('button', { name: 'Back to Practice' }).click();
    expect(stageShell?.getAttribute('data-phase')).toBe('active');
    expect(document.activeElement?.id).toMatch(/-prompt-action-btn$/);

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

    // Open mid-puzzle in-stage See Example, verify 0 duplicate SVG IDs, and verify tiles are preserved on Back to Practice
    await page.getByRole('button', { name: 'See Example' }).click();
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
    expect(document.querySelector('.stage-shell')?.getAttribute('data-example-format')).toBe(
      'tile-builder',
    );
    await page.getByRole('button', { name: 'Build 2x + 1' }).click();
    assertZeroDuplicateSvgIds();
    await page.getByRole('button', { name: 'Back to Practice' }).first().click();
    expect(document.querySelectorAll('[data-tile-kind="x-pos"]')).toHaveLength(3);
    expect(document.querySelectorAll('[data-tile-kind="one-pos"]')).toHaveLength(2);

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

    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect.element(page.getByText('If x = 4, what is the value of 3x?')).toBeVisible();

    await page.viewport(390, 844);
    await tick();
    assertNoHorizontalOverflow();
    assertTypographyAndTouchTargets();
    assertFlatStageSurface();
    assertZeroDuplicateSvgIds();

    await page.viewport(844, 390);
    await tick();
    assertNoHorizontalOverflow();
    assertTypographyAndTouchTargets();
    assertFlatStageSurface();
    assertZeroDuplicateSvgIds();
    await liveShellView.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('runs Like Terms and Distributing in-stage examples through all 6 puzzles, auto-skips repeat area format, shows zero-pair example on L2-P5, and skips on Practice Again', async () => {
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

    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await expect
      .element(page.getByText('Group matching x-bars together and keep plain 1-tiles separate.'))
      .toBeVisible();
    assertFlatStageSurface();

    await page.getByRole('button', { name: 'Group Matching Tiles' }).click();
    await expect
      .element(page.getByText('Two x-bars and two 1-tiles simplify to 2x + 2.'))
      .toBeVisible();
    expect(
      document.querySelector('[data-example-stage="tile-simplify-choice"]')?.textContent,
    ).toContain('x + 2 + x = 2x + 2');

    const startBtn = document.querySelector(
      '[id$="-dock-example-next"]',
    ) as HTMLButtonElement | null;
    expect(startBtn).not.toBeNull();
    expect(startBtn!.getBoundingClientRect().height).toBeGreaterThanOrEqual(52 - 0.5);
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertZeroRawLatexDelimiters();

    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Simplify 2x + 3 + x.')).toBeVisible();
    expect(document.activeElement?.classList.contains('unified-prompt-heading')).toBe(true);

    // Puzzle 1: group like terms 2x + 3 + x -> 3x + 3
    await page.getByRole('radio', { name: '3 x plus 3' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Grouped cleanly.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 2: broken claim example -> Skip Example -> solve No
    await expect.element(page.getByText('2 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: 'No, they are not equivalent' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Good catch.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 3: area distribution example -> Step 2 -> Start Practice -> solve 3x and +6
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    await expect
      .element(page.getByText('Tap each area box and multiply the outer factor by its top label.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Multiply Both Boxes' }).click();
    await expect
      .element(page.getByText('2 times x is 2x and 2 times 1 is +2, giving 2x + 2.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Start Practice' }).click();
    (document.querySelector('[data-area-option="3x"]') as HTMLButtonElement).click();
    await tick();
    (document.querySelector('[data-area-option="+6"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Full distribution.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 4: same area-distribute format as P3 -> AUTO-SKIPS straight to active!
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    expect(document.querySelector('[data-phase]')?.getAttribute('data-phase')).toBe('active');
    (document.querySelector('[data-area-option="-2x"]') as HTMLButtonElement).click();
    await tick();
    (document.querySelector('[data-area-option="+10"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Sign flip caught.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 5: zero-pair tile-builder example opens cleanly -> Step 2 -> Start Practice -> solve 3x + 7
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    await expect
      .element(page.getByText('First cancel matching +x and -x tiles to 0, then build what stays.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Cancel Pair and Build' }).click();
    await expect
      .element(page.getByText('After cancelling +x and -x, 2x + 1 remains.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Start Practice' }).click();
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

    // Puzzle 6: multi-select example -> Skip Example -> solve 3 matching cards
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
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

    // Practice Again skips examples straight to puzzle 1 active
    await page.getByRole('button', { name: 'Practice Again' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Simplify 2x + 3 + x.')).toBeVisible();
    await expect.element(page.getByText('Example', { exact: true })).not.toBeInTheDocument();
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

    // Open in-stage See Example (tile-simplify-choice), advance Step 2, and Escape restores focus
    await page.getByRole('button', { name: 'See Example' }).click();
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
    expect(document.querySelector('.stage-shell')?.getAttribute('data-example-format')).toBe(
      'tile-simplify-choice',
    );
    await page.getByRole('button', { name: 'Group Matching Tiles' }).click();
    expect(
      document.querySelector('[data-example-stage="tile-simplify-choice"]')?.textContent,
    ).toContain('x + 2 + x = 2x + 2');
    assertZeroDuplicateSvgIds();

    await userEvent.keyboard('{Escape}');
    expect(document.querySelector('.stage-shell')?.getAttribute('data-phase')).toBe('active');
    expect(document.activeElement?.id).toMatch(/-prompt-action-btn$/);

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

    // Open in-stage See Example (area-distribute) and verify dummy visual + focus return
    await page.getByRole('button', { name: 'See Example' }).click();
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
    expect(document.querySelector('.stage-shell')?.getAttribute('data-example-format')).toBe(
      'area-distribute',
    );
    await page.getByRole('button', { name: 'Multiply Both Boxes' }).click();
    expect(document.querySelector('[data-example-stage="area-distribute"]')?.textContent).toContain(
      '2(x + 1) = 2x + 2',
    );
    assertZeroDuplicateSvgIds();
    await page.getByRole('button', { name: 'Back to Practice' }).first().click();
    expect(document.activeElement?.id).toMatch(/-prompt-action-btn$/);

    // Re-query live area cells after returning from in-stage example
    const activeLeftCell = document.querySelector('[data-area-cell="left"]') as HTMLButtonElement;
    const activeRightCell = document.querySelector('[data-area-cell="right"]') as HTMLButtonElement;
    const activePickerHead = document.querySelector('[data-area-picker-head]') as HTMLElement;
    const activePickerKeys = document.querySelector('.picker-keys') as HTMLElement;

    // Keyboard ArrowRight / ArrowLeft switches active cell cleanly
    activeLeftCell.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(activeRightCell);
    expect(activeRightCell.getAttribute('data-area-tone')).toBe('active');
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement).toBe(activeLeftCell);
    expect(activeLeftCell.getAttribute('data-area-tone')).toBe('active');

    // Picking left term 3x auto-advances selection to unfilled right cell
    (document.querySelector('[data-area-option="3x"]') as HTMLButtonElement).click();
    await tick();
    expect(activeRightCell.getAttribute('data-area-tone')).toBe('active');
    expect(document.querySelector('[data-area-option="+6"]')).not.toBeNull();
    expect(activePickerHead.textContent).toContain('Right region');

    // Record vertical position before commit to assert 0.0px CLS on lock/reveal
    const pickerKeysTopBefore = activePickerKeys.getBoundingClientRect().top;

    // Attempt-1 miss with correct left (3x) and wrong right (+2): BOTH cells neutral amber
    (document.querySelector('[data-area-option="+2"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Multiply both terms inside.'))
      .toBeVisible();
    expect(activeLeftCell.getAttribute('data-area-tone')).toBe('miss');
    expect(activeRightCell.getAttribute('data-area-tone')).toBe('miss');
    expect(activeLeftCell.classList.contains('area-cell--miss')).toBe(true);
    expect(activeRightCell.classList.contains('area-cell--miss')).toBe(true);
    expect(activeLeftCell.classList.contains('area-cell--leaf')).toBe(false);
    expect(getComputedStyle(activePickerHead).visibility).toBe('hidden');
    expect(
      Math.abs(activePickerKeys.getBoundingClientRect().top - pickerKeysTopBefore),
    ).toBeLessThanOrEqual(0.5);
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();

    // Retry, click directly on right cell, pick +6, and solve
    await page.getByRole('button', { name: 'Try Again' }).click();
    activeRightCell.click();
    await tick();
    (document.querySelector('[data-area-option="+6"]') as HTMLButtonElement).click();
    await tick();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Full distribution.')).toBeVisible();
    expect(activeLeftCell.getAttribute('data-area-tone')).toBe('leaf');
    expect(activeRightCell.getAttribute('data-area-tone')).toBe('sky');
    expect(document.querySelector('[data-area-result-proof="true"]')?.textContent).toContain(
      '3x + 6',
    );
    expect(getComputedStyle(activePickerHead).visibility).toBe('hidden');
    expect(
      Math.abs(activePickerKeys.getBoundingClientRect().top - pickerKeysTopBefore),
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

    // Open in-stage See Example (tile-builder zero-pair), check 0 duplicate SVG IDs, Escape restores focus
    await page.getByRole('button', { name: 'See Example' }).click();
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
    expect(document.querySelector('.stage-shell')?.getAttribute('data-example-key')).toBe(
      'tile-builder:zero-pair',
    );
    expect(
      document.querySelector('[data-example-stage="tile-builder-zero-pair"]')?.textContent,
    ).toContain('+x and -x cancel to 0');
    assertZeroDuplicateSvgIds();
    await userEvent.keyboard('{Escape}');
    expect(document.activeElement?.id).toMatch(/-prompt-action-btn$/);

    // Click Cancel +x / -x pair: cancelled pair stays opacity: 0 under prefers-reduced-motion
    await page.getByRole('button', { name: 'Cancel +x / -x pair' }).click();
    await tick();
    const activeCancelBtn = document.querySelector(
      '[data-zero-pair-action="cancel"]',
    ) as HTMLButtonElement | null;
    const activePosZpTile = document.querySelector('[data-zp-tile="pos"]') as HTMLElement | null;
    const activeNegZpTile = document.querySelector('[data-zp-tile="neg"]') as HTMLElement | null;
    expect(activeCancelBtn?.textContent?.trim()).toBe('Zero-pair cancelled');
    expect(activeCancelBtn?.disabled).toBe(true);
    expect(document.activeElement?.getAttribute('data-tile-action')).toBe('add-x');
    expect(getComputedStyle(activePosZpTile!).opacity).toBe('0');
    expect(getComputedStyle(activeNegZpTile!).opacity).toBe('0');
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

    // Dark theme + Mobile Portrait (390x844) + Mobile Landscape (844x390) across L2 Example, Area Canvas, and Zero-Pair Builder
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
      assertTypographyAndTouchTargets();
      assertFlatStageSurface();
      assertZeroDuplicateSvgIds();
      assertZeroRawLatexDelimiters();

      await page.viewport(844, 390);
      await tick();
      assertNoHorizontalOverflow();
      assertTypographyAndTouchTargets();
      assertFlatStageSurface();
      assertZeroDuplicateSvgIds();
      assertZeroRawLatexDelimiters();

      await view.unmount();
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('runs Balance Scale in-stage examples through all 6 Equations as Balanced Scales puzzles to Strong completion, auto-skips repeats, and skips on Practice Again', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L3_SPEC,
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
      nextLesson: {
        title: 'Two-Step Equations & Undoing Order',
        href: '/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice',
      },
      exitHref: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales',
      courseHref: '/learn/math/pre-algebra-expressions',
      courseTitle: 'Pre-Algebra: Expressions & Early Equations',
    });

    // Puzzle 1 starts at 1 of 6 in balance-predict example (clamped ? -> Step 2 level =)
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await expect
      .element(page.getByText('Both pans must hold the exact same total to stay level.'))
      .toBeVisible();
    assertFlatStageSurface();

    const exScale = document.querySelector('[data-pan-balance="true"]') as HTMLElement | null;
    expect(exScale).not.toBeNull();
    expect(exScale?.getAttribute('data-scale-clamped')).toBe('true');
    expect(exScale?.getAttribute('data-fulcrum-glyph')).toBe('?');
    expect(exScale?.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 440 206');

    await page.getByRole('button', { name: 'Balance Both Pans' }).click();
    await expect
      .element(page.getByText('Left pan totals 7, so 6 + 1 = 7 keeps the scale level.'))
      .toBeVisible();
    expect(exScale?.getAttribute('data-scale-clamped')).toBe('false');
    expect(exScale?.getAttribute('data-scale-level')).toBe('true');
    expect(exScale?.getAttribute('data-fulcrum-glyph')).toBe('=');

    const startBtn = document.querySelector(
      '[id$="-dock-example-next"]',
    ) as HTMLButtonElement | null;
    expect(startBtn).not.toBeNull();
    expect(startBtn!.getBoundingClientRect().height).toBeGreaterThanOrEqual(52 - 0.5);
    assertZeroDuplicateSvgIds();
    assertBalanceSvgFontFloor();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertZeroRawLatexDelimiters();

    // Start Practice transitions to Puzzle 1 active
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    expect(document.activeElement?.classList.contains('unified-prompt-heading')).toBe(true);

    // Puzzle 1: 7 + 5 = [?] + 3 -> 9
    await page.getByRole('radio', { name: '9' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Dead level.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 2: broken-claim example -> Skip Example -> No, the right pan drops
    await expect.element(page.getByText('2 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: 'No, the right pan drops' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Balance broken.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 3: stepper-pan example (x + 2 = 6 -> Remove 2 From Both Pans -> x = 4) -> Start Practice -> solve x + 4 = 11
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    await expect
      .element(page.getByText('x + 2 = 6: apply the same move to both pans to stay level.'))
      .toBeVisible();
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="x-bar"]'),
    ).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="one-tile"]'),
    ).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="five-bar"]'),
    ).toHaveLength(1);
    await page.getByRole('button', { name: 'Remove 2 From Both Pans' }).click();
    await expect
      .element(page.getByText('Both pans stay level, leaving x balanced with 4.'))
      .toBeVisible();
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="one-tile"]'),
    ).toHaveLength(0);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="one-tile"]'),
    ).toHaveLength(4);
    expect(document.querySelector('[data-scale-ghost-side="left"]')).not.toBeNull();
    expect(document.querySelector('[data-scale-ghost-side="right"]')).not.toBeNull();
    assertStationaryCenterEquals('[data-example-eq-tape="true"] .eq-sign');
    await page.getByRole('button', { name: 'Start Practice' }).click();

    await page.getByRole('button', { name: 'Remove 4 from both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Balanced cleanly.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 4: same stepper-pan format -> AUTO-SKIPS straight to active!
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    expect(document.querySelector('[data-phase]')?.getAttribute('data-phase')).toBe('active');
    await page.getByRole('button', { name: 'Divide both pans into 3 equal groups' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Clean equal split.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 5: same stepper-pan format -> AUTO-SKIPS straight to active!
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    expect(document.querySelector('[data-phase]')?.getAttribute('data-phase')).toBe('active');
    await page.getByRole('button', { name: 'Remove x from both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await page.getByRole('button', { name: 'Remove 3 from both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Both sides matched.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 6: same balance-predict format as P1 -> AUTO-SKIPS straight to active!
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    expect(document.querySelector('[data-phase]')?.getAttribute('data-phase')).toBe('active');
    await page.getByRole('radio', { name: 'x equals 4' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Checked by substitution.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Strong completion with zero percentages, raw scores, letter grades, or raw LaTeX
    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect
      .element(page.getByRole('link', { name: /Next Lesson/i }))
      .toHaveAttribute(
        'href',
        '/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice',
      );
    const completeText =
      (document.querySelector('.complete-screen') as HTMLElement | null)?.innerText ?? '';
    expect(completeText).not.toMatch(/%|\b[A-F][+-]?\b|6\s*\/\s*6/);
    assertZeroRawLatexDelimiters();
    assertTypographyAndTouchTargets();

    // Practice Again auto-skips examples straight to Puzzle 1 active
    await page.getByRole('button', { name: 'Practice Again' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Example', { exact: true })).not.toBeInTheDocument();
    expect(
      document.querySelector('[data-session-number]')?.getAttribute('data-session-number'),
    ).toBe('2');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('keeps veiled balance clamped pre-commit and on Attempt-1 miss, holds +6.6deg and +13.2deg tilt on Attempt-2 misses with zero pin drift, and locks level on 9', async () => {
    await page.viewport(1440, 900);
    await setReducedMotionEmulation(true);
    const view = await render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(0),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });

    const getScale = () => document.querySelector('[data-pan-balance="true"]') as HTMLElement;

    // Pre-commit: mechanically clamped collar present, 0 deg angle, ? fulcrum glyph
    expect(getScale().getAttribute('data-scale-clamped')).toBe('true');
    expect(getScale().getAttribute('data-scale-angle')).toBe('0');
    expect(getScale().getAttribute('data-fulcrum-glyph')).toBe('?');
    expect(document.querySelector('[data-scale-clamp="true"]')).not.toBeNull();
    assertZeroRobervalPinDrift();

    // Attempt-1 operational miss (12): non-spoiling Try Again only, scale stays clamped
    await page.getByRole('radio', { name: '12' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Do not stop at the equal sign.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(getScale().getAttribute('data-scale-clamped')).toBe('true');
    expect(getScale().getAttribute('data-scale-angle')).toBe('0');
    expect(document.querySelector('[data-scale-clamp="true"]')).not.toBeNull();
    expect(document.querySelector('[data-balance-miss-proof]')).toBeNull();

    // Attempt-2 miss (12): clamp opens and holds +6.6deg right drop with zero pin drift
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: '12' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('9 balances both pans at 12.'))
      .toBeVisible();
    expect(getScale().getAttribute('data-scale-clamped')).toBe('false');
    expect(getScale().getAttribute('data-scale-angle')).toBe('6.6');
    expect(getScale().getAttribute('data-fulcrum-glyph')).toBe('<');
    expect(document.querySelector('[data-scale-clamp="true"]')).toBeNull();
    expect(document.querySelector('[data-balance-miss-proof="true"]')?.textContent).toContain(
      '12 + 3 = 15 tips right',
    );
    assertZeroRobervalPinDrift();

    // Retry and test extreme miss (15): holds +13.2deg right drop with zero pin drift
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: '15' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    expect(getScale().getAttribute('data-scale-clamped')).toBe('false');
    expect(getScale().getAttribute('data-scale-angle')).toBe('13.2');
    expect(getScale().getAttribute('data-fulcrum-glyph')).toBe('<');
    expect(document.querySelector('[data-balance-miss-proof="true"]')?.textContent).toContain(
      '15 + 3 = 18 tips right',
    );
    assertZeroRobervalPinDrift();

    // Retry and solve with 9: locks dead level at 0deg with = fulcrum glyph
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: '9' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Dead level.')).toBeVisible();
    expect(getScale().getAttribute('data-scale-clamped')).toBe('false');
    expect(getScale().getAttribute('data-scale-level')).toBe('true');
    expect(getScale().getAttribute('data-scale-angle')).toBe('0');
    expect(getScale().getAttribute('data-fulcrum-glyph')).toBe('=');
    expect(document.querySelector('[data-balance-readout="right"]')?.textContent).toContain(
      '9 + 3 = 12',
    );
    assertZeroRobervalPinDrift();
    await view.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('reveals immediate one-sided scale tip counterexample with left-only ghost and side-by-side landscape dock', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(1),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });

    const getScale = () => document.querySelector('[data-pan-balance="true"]') as HTMLElement;

    // Pre-commit: clamped level, x + 3 on left, 10 bundled into two 5-bars on right
    expect(getScale().getAttribute('data-scale-clamped')).toBe('true');
    expect(getScale().getAttribute('data-scale-angle')).toBe('0');
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="x-bar"]'),
    ).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="one-tile"]'),
    ).toHaveLength(3);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="five-bar"]'),
    ).toHaveLength(2);

    // Wrong pick immediately reveals right pan dropping +6.6deg with left-only -3 ghost
    await page.getByRole('radio', { name: 'Yes, it stays balanced' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('One-sided removal tips the beam.'))
      .toBeVisible();
    expect(getScale().getAttribute('data-scale-clamped')).toBe('false');
    expect(getScale().getAttribute('data-scale-angle')).toBe('6.6');
    expect(getScale().getAttribute('data-fulcrum-glyph')).toBe('<');
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="one-tile"]'),
    ).toHaveLength(0);
    expect(document.querySelector('[data-scale-ghost-side="left"]')).not.toBeNull();
    expect(document.querySelector('[data-scale-ghost-side="right"]')).toBeNull();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).toBeVisible();

    // Mobile Landscape (844x390): [Try Again | Continue] stay side-by-side with 0px overflow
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
    assertBalanceSvgFontFloor();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('bundles 5-bars, renders zero-CLS armed-step preview chips, handles Attempt-1 wrong step, and supports both direct and stepwise paths on pan-balance stepper', async () => {
    await page.viewport(1440, 900);
    const directView = await render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(2),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });

    // x + 4 = 11: 11 bundles into two 5-bars + one 1-tile on right pan
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="x-bar"]'),
    ).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="one-tile"]'),
    ).toHaveLength(4);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="five-bar"]'),
    ).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="one-tile"]'),
    ).toHaveLength(1);

    // Armed-step preview slot is reserved before selection (visibility: hidden, 0.0px CLS)
    const desktopChip = document.querySelector(
      '[data-armed-preview-chip="desktop"]',
    ) as HTMLElement | null;
    const eqTape = document.querySelector('[data-eq-tape="true"]') as HTMLElement | null;
    const actionsGrid = document.querySelector('.step-actions-grid') as HTMLElement | null;
    expect(desktopChip).not.toBeNull();
    expect(eqTape).not.toBeNull();
    expect(actionsGrid).not.toBeNull();
    expect(getComputedStyle(desktopChip!).visibility).toBe('hidden');
    await expect.element(page.getByRole('button', { name: 'Apply Step' })).toBeDisabled();

    const tapeHeightBefore = eqTape!.getBoundingClientRect().height;
    const actionsTopBefore = actionsGrid!.getBoundingClientRect().top;

    // Arm wrong step (+4): pill highlights, Selected chip appears cleanly with 0.0px CLS
    await page.getByRole('button', { name: 'Add 4 to both pans' }).click();
    expect(
      document.querySelector('[data-step-action="add4"]')?.getAttribute('data-step-armed'),
    ).toBe('true');
    expect(getComputedStyle(desktopChip!).visibility).toBe('visible');
    expect(desktopChip?.textContent?.trim()).toBe('Selected: + 4 both pans');
    expect(Math.abs(eqTape!.getBoundingClientRect().height - tapeHeightBefore)).toBeLessThanOrEqual(
      0.5,
    );
    expect(
      Math.abs(actionsGrid!.getBoundingClientRect().top - actionsTopBefore),
    ).toBeLessThanOrEqual(0.5);
    const applyBtn = document.querySelector('[id$="-dock-check"]') as HTMLButtonElement | null;
    expect(applyBtn?.classList.contains('dock-check-btn--armed')).toBe(true);

    // Attempt-1 wrong step yields non-spoiling Try Again only and stays at x + 4 = 11
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('Moves away from isolating x.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'n0',
    );

    // Retry and solve directly via -4 both pans -> x = 7 (1 five-bar + 2 one-tiles) + substitution proof
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Remove 4 from both pans' }).click();
    expect(desktopChip?.textContent?.trim()).toBe('Selected: - 4 both pans');
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Balanced cleanly.')).toBeVisible();
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="five-bar"]'),
    ).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="one-tile"]'),
    ).toHaveLength(2);
    expect(document.querySelector('[data-scale-ghost-side="left"]')).not.toBeNull();
    expect(document.querySelector('[data-scale-ghost-side="right"]')).not.toBeNull();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '7 + 4 = 11',
    );
    await directView.unmount();

    // Verify alternate stepwise path (-1 -> -1 -> -2) and stationary-center = alignment across rows
    const altView = await render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(2),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: 'Remove 1 from both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'n1',
    );

    // Check stationary-center = alignment across past (x + 4 = 11) and active (x + 3 = 10) rows
    const eqSigns = Array.from(document.querySelectorAll('.eq-sign'));
    expect(eqSigns.length).toBeGreaterThanOrEqual(2);
    const firstSignCenter =
      eqSigns[0].getBoundingClientRect().left + eqSigns[0].getBoundingClientRect().width / 2;
    const secondSignCenter =
      eqSigns[1].getBoundingClientRect().left + eqSigns[1].getBoundingClientRect().width / 2;
    expect(Math.abs(firstSignCenter - secondSignCenter)).toBeLessThanOrEqual(1.0);

    await page.getByRole('button', { name: 'Remove 1 from both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'n2',
    );

    await page.getByRole('button', { name: 'Remove 2 from both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Balanced cleanly.')).toBeVisible();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '7 + 4 = 11',
    );
    await altView.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('supports equal-group division, dual-order variable isolation, and unassisted mystery-weight balance with substitution proof', async () => {
    await page.viewport(1440, 900);

    // 3x = 12 equal-group split
    const p4View = await render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(3),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });
    expect(document.querySelectorAll('[data-pan-side="left"] [data-pan-frame-row]')).toHaveLength(
      3,
    );
    expect(document.querySelectorAll('[data-pan-side="right"] [data-pan-frame-row]')).toHaveLength(
      3,
    );

    await page.getByRole('button', { name: 'Remove 3 ones from both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('3 is multiplied, not added.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Try Again' }).click();

    await page.getByRole('button', { name: 'Divide both pans into 3 equal groups' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Clean equal split.')).toBeVisible();
    expect(document.querySelectorAll('[data-frame-highlighted="true"]')).toHaveLength(2);
    expect(document.querySelectorAll('[data-frame-dimmed="true"]')).toHaveLength(4);
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '3(4) = 12',
    );
    await p4View.unmount();

    // 2x + 3 = x + 8 dual-order path A: -3 first (2x = x + 5), then -x (x = 5)
    const p5PathA = await render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(4),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: 'Remove 3 from both pans' }).click();
    expect(document.querySelector('[data-armed-preview-chip="desktop"]')?.textContent?.trim()).toBe(
      'Selected: - 3 both pans',
    );
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'after3',
    );

    await page.getByRole('button', { name: 'Remove x from both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Both sides matched.')).toBeVisible();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '2(5) + 3 = 13 = 5 + 8',
    );
    await p5PathA.unmount();

    // 2x + 3 = x + 8 dual-order path B: -x first (x + 3 = 8), then -3 (x = 5)
    const p5PathB = await render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(4),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: 'Remove x from both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'afterX',
    );

    await page.getByRole('button', { name: 'Remove 3 from both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Both sides matched.')).toBeVisible();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '2(5) + 3 = 13 = 5 + 8',
    );
    await p5PathB.unmount();

    // 2x + 3 = x + 8 Attempt-2 wrong step auto-reveals canonical proof with [Try Again | Continue]
    const p5Reveal = await render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(4),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: 'Add x to both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('More x-bars on both pans.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();

    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Add x to both pans' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('Matching moves isolate x = 5.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).toBeVisible();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '2(5) + 3 = 13 = 5 + 8',
    );
    await p5Reveal.unmount();

    // 3x + 2 = x + 10 unassisted mystery-weight balance with grounded split-floor lanes & LHS = RHS proof
    const p6View = await render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(5),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="x-bar"]'),
    ).toHaveLength(3);
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="one-tile"]'),
    ).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="x-bar"]'),
    ).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="five-bar"]'),
    ).toHaveLength(2);
    expect(document.querySelector('[data-substitution-check="true"]')).toBeNull();

    // Attempt-1 miss keeps scale un-stripped with non-spoiling Try Again
    await page.getByRole('radio', { name: 'x equals 2' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Test your pick on both pans.'))
      .toBeVisible();
    expect(document.querySelector('[data-substitution-check="true"]')).toBeNull();

    // Solve with x = 4 reveals 2x = 8, x = 4, and 3(4) + 2 = 14 = 4 + 10
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: 'x equals 4' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Checked by substitution.'))
      .toBeVisible();
    const proofText = document.querySelector('[data-substitution-check="true"]')?.textContent ?? '';
    expect(proofText).toContain('2x = 8');
    expect(proofText).toContain('x = 4');
    expect(proofText).toContain('3(4) + 2 = 14 = 4 + 10');
    await p6View.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('renders full-size balance scales in in-stage See Example with zero modals, WCAG fulcrum ink across Light/Dark themes, reduced motion parity, and >=44px mobile touch targets', async () => {
    await page.viewport(1440, 900);

    // See Example (balance-predict) renders full-size PanBalanceSvg in-stage with zero modals
    const p1View = await render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(0),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });
    await page.getByRole('button', { name: 'See Example' }).click();
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
    expect(document.querySelector('.stage-shell')?.getAttribute('data-example-format')).toBe(
      'balance-predict',
    );
    expect(document.querySelectorAll('[data-pan-balance="true"]')).toHaveLength(1);
    assertZeroDuplicateSvgIds();
    assertBalanceSvgFontFloor();
    assertFlatStageSurface();

    await userEvent.keyboard('{Escape}');
    expect(document.querySelector('.stage-shell')?.getAttribute('data-phase')).toBe('active');
    expect(document.activeElement?.id).toMatch(/-prompt-action-btn$/);
    await p1View.unmount();

    // See Example (stepper-pan) + Light/Dark WCAG SC 1.4.3 fulcrum "=" ink + reduced motion parity
    const p3View = await render(PreAlgebraLesson, {
      spec: L3_SPEC,
      initialState: createL3StateAtPuzzle(2),
      renderedMathMap: TEST_L3_MATH_MAP,
      isGuest: true,
    });

    // Light mode fulcrum "=" ink (#1d500e -> rgb(29, 80, 14))
    document.documentElement.dataset.theme = 'light';
    await tick();
    const fulcrumText = document.querySelector(
      '[data-fulcrum-glyph-text="="]',
    ) as SVGTextElement | null;
    expect(fulcrumText).not.toBeNull();
    expect(getComputedStyle(fulcrumText!).fill).toBe('rgb(29, 80, 14)');

    // Dark mode fulcrum "=" ink (#9ce67a -> rgb(156, 230, 122))
    document.documentElement.dataset.theme = 'dark';
    await tick();
    expect(getComputedStyle(fulcrumText!).fill).toBe('rgb(156, 230, 122)');

    // Reduced motion parity disables scale transition
    await setReducedMotionEmulation(true);
    await tick();
    const robervalSvg = document.querySelector('.roberval-svg') as SVGSVGElement | null;
    expect(robervalSvg).not.toBeNull();
    expect(getComputedStyle(robervalSvg!).transitionDuration).toBe('0s');

    // Open stepper-pan in-stage See Example -> Back to Practice restores focus cleanly
    await page.getByRole('button', { name: 'See Example' }).click();
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
    expect(document.querySelector('.stage-shell')?.getAttribute('data-example-format')).toBe(
      'stepper-pan',
    );
    expect(document.querySelectorAll('[data-pan-balance="true"]')).toHaveLength(1);
    assertZeroDuplicateSvgIds();

    await page.getByRole('button', { name: 'Back to Practice' }).click();
    expect(document.querySelector('.stage-shell')?.getAttribute('data-phase')).toBe('active');
    expect(document.activeElement?.id).toMatch(/-prompt-action-btn$/);

    // Mobile Portrait (390x844): dedicated mobile armed preview chip row with 0.0px CLS, 0px overflow, >=14px SVG font
    await page.viewport(390, 844);
    await tick();
    const mobileTape = document.querySelector('[data-eq-tape="true"]') as HTMLElement;
    const mobileActions = document.querySelector('.step-actions-grid') as HTMLElement;
    const mobileTapeHeightBefore = mobileTape.getBoundingClientRect().height;
    const mobileActionsTopBefore = mobileActions.getBoundingClientRect().top;
    const mobileChip = document.querySelector(
      '[data-armed-preview-chip="mobile"]',
    ) as HTMLElement | null;
    expect(mobileChip).not.toBeNull();
    expect(getComputedStyle(mobileChip!).visibility).toBe('hidden');

    await page.getByRole('button', { name: 'Remove 4 from both pans' }).click();
    expect(getComputedStyle(mobileChip!).visibility).toBe('visible');
    expect(mobileChip?.textContent?.trim()).toBe('Selected: - 4 both pans');
    expect(
      Math.abs(mobileTape.getBoundingClientRect().height - mobileTapeHeightBefore),
    ).toBeLessThanOrEqual(0.5);
    expect(
      Math.abs(mobileActions.getBoundingClientRect().top - mobileActionsTopBefore),
    ).toBeLessThanOrEqual(0.5);
    assertNoHorizontalOverflow();
    assertBalanceSvgFontFloor();
    assertTypographyAndTouchTargets();
    assertFlatStageSurface();
    assertZeroDuplicateSvgIds();
    assertZeroRawLatexDelimiters();

    // Mobile Landscape (844x390): zero overflow, >=14px SVG font, >=44px touch targets, canonical x-bar/x-bars copy
    await page.viewport(844, 390);
    await tick();
    assertNoHorizontalOverflow();
    assertBalanceSvgFontFloor();
    assertTypographyAndTouchTargets();
    assertFlatStageSurface();
    assertZeroDuplicateSvgIds();
    assertZeroRawLatexDelimiters();
    const rootText =
      (document.querySelector('.practice-session-chrome') as HTMLElement | null)?.innerText ?? '';
    expect(rootText.toLowerCase()).not.toContain('x-bag');
    expect(rootText).not.toContain('%');
    await p3View.unmount();

    // Verify Mobile Portrait & Landscape zero overflow across L3 Example and unassisted balance finale
    for (const targetState of [initPreAlgebra(L3_SPEC), createL3StateAtPuzzle(5)]) {
      const view = await render(PreAlgebraLesson, {
        spec: L3_SPEC,
        initialState: targetState,
        renderedMathMap: TEST_L3_MATH_MAP,
        isGuest: true,
      });

      await page.viewport(390, 844);
      await tick();
      assertNoHorizontalOverflow();
      assertBalanceSvgFontFloor();
      assertTypographyAndTouchTargets();
      assertFlatStageSurface();
      assertZeroDuplicateSvgIds();
      assertZeroRawLatexDelimiters();

      await page.viewport(844, 390);
      await tick();
      assertNoHorizontalOverflow();
      assertBalanceSvgFontFloor();
      assertTypographyAndTouchTargets();
      assertFlatStageSurface();
      assertZeroDuplicateSvgIds();
      assertZeroRawLatexDelimiters();

      await view.unmount();
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('runs Two-Step Equations in-stage examples through all 6 puzzles to honest guest completion, auto-skips repeats, and skips examples on Practice Again', async () => {
    await page.viewport(1440, 900);
    render(PreAlgebraLesson, {
      spec: L4_SPEC,
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
      priorCourseLessonsCompleted: false,
      exitHref: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
      courseHref: '/learn/math/pre-algebra-expressions',
      courseTitle: 'Pre-Algebra: Expressions & Early Equations',
    });

    // Puzzle 1 starts at 1 of 6 in stepper-pan example
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await expect
      .element(page.getByText('x + 2 = 6: apply the same move to both pans to stay level.'))
      .toBeVisible();
    assertFlatStageSurface();

    await page.getByRole('button', { name: 'Remove 2 From Both Pans' }).click();
    assertStationaryCenterEquals('[data-example-eq-tape="true"] .eq-sign');
    expect(document.querySelector('[data-example-check="true"]')?.textContent).toContain(
      '4 + 2 = 6',
    );

    const startBtn = document.querySelector(
      '[id$="-dock-example-next"]',
    ) as HTMLButtonElement | null;
    expect(startBtn).not.toBeNull();
    expect(startBtn!.getBoundingClientRect().height).toBeGreaterThanOrEqual(52 - 0.5);
    assertZeroDuplicateSvgIds();
    assertTypographyAndTouchTargets();
    assertNoHorizontalOverflow();
    assertZeroRawLatexDelimiters();

    // Start Practice transitions to Puzzle 1 active
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    expect(document.activeElement?.classList.contains('unified-prompt-heading')).toBe(true);

    // Puzzle 1: 2x + 3 = 11 -> -3 -> /2 -> x = 4
    await page.getByRole('button', { name: 'Subtract 3 from both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await page.getByRole('button', { name: 'Divide both sides by 2' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Clean two-step solve.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 2: broken-claim example -> Skip Example -> solve No
    await expect.element(page.getByText('2 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: 'No, 6 must also be divided by 2' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(page.getByRole('status').getByText('Sharp catch.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 3: same stepper-pan format as P1 -> AUTO-SKIPS straight to active!
    await expect.element(page.getByText('3 of 6')).toBeVisible();
    expect(document.querySelector('[data-phase]')?.getAttribute('data-phase')).toBe('active');
    await page.getByRole('button', { name: 'Divide both sides by 3' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await page.getByRole('button', { name: 'Subtract 2 from both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Flexible strategy.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 4: opens stepper-signed example -> Step 2 -> Start Practice -> solve 2x - 5 = 9
    await expect.element(page.getByText('4 of 6')).toBeVisible();
    await expect
      .element(page.getByText('x - 2 = 4: add 2 to both sides to cancel -2 with a zero pair.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Add 2 to Both Sides' }).click();
    await expect
      .element(page.getByText('Adding 2 leaves x = 6, and 6 - 2 = 4 checks out.'))
      .toBeVisible();
    assertStationaryCenterEquals('[data-example-eq-tape="true"] .eq-sign');
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect.element(page.getByText('Signed tiles replace pans for negatives')).toBeVisible();
    await page.getByRole('button', { name: 'Add 5 to both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await page.getByRole('button', { name: 'Divide both sides by 2' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('Beyond physical weights.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 5: same stepper-signed format as P4 -> AUTO-SKIPS straight to active!
    await expect.element(page.getByText('5 of 6')).toBeVisible();
    expect(document.querySelector('[data-phase]')?.getAttribute('data-phase')).toBe('active');
    await page.getByRole('button', { name: 'Subtract 4 from both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await page.getByRole('button', { name: 'Divide both sides by -3' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('Negative sign mastered.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Puzzle 6: same stepper-signed format as P4 -> AUTO-SKIPS straight to active!
    await expect.element(page.getByText('6 of 6')).toBeVisible();
    expect(document.querySelector('[data-phase]')?.getAttribute('data-phase')).toBe('active');
    await page.getByRole('button', { name: 'Subtract 2x from both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await page.getByRole('button', { name: 'Add 7 to both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await page.getByRole('button', { name: 'Divide both sides by 3' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Every step verified.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Honest guest completion: standard Nice work!, zero course-finale badge, zero Next Lesson
    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect
      .element(page.getByRole('heading', { name: 'Stage 3 Pre-Algebra complete!' }))
      .not.toBeInTheDocument();
    await expect.element(page.getByText('All 4 Lessons Finished')).not.toBeInTheDocument();
    await expect.element(page.getByRole('link', { name: /Next Lesson/i })).not.toBeInTheDocument();
    await expect
      .element(
        page.getByRole('link', { name: 'Back to Pre-Algebra: Expressions & Early Equations' }),
      )
      .toHaveAttribute('href', '/learn/math/pre-algebra-expressions');
    const completeText =
      (document.querySelector('.complete-screen') as HTMLElement | null)?.innerText ?? '';
    expect(completeText).not.toMatch(/%|\b[A-F][+-]?\b|6\s*\/\s*6/);
    assertZeroRawLatexDelimiters();
    assertTypographyAndTouchTargets();

    // Practice Again auto-skips examples straight to Puzzle 1 active
    await page.getByRole('button', { name: 'Practice Again' }).click();
    await expect.element(page.getByText('1 of 6')).toBeVisible();
    await expect.element(page.getByText('Example', { exact: true })).not.toBeInTheDocument();
    expect(
      document.querySelector('[data-session-number]')?.getAttribute('data-session-number'),
    ).toBe('2');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('syncs linked-pan stepper with zero-CLS armed preview and Attempt-1 retry on 2x + 3 = 11, and reveals Priya half-division counterexample on 2x + 6 = 14', async () => {
    await page.viewport(1440, 900);

    // Linked-pan 2x + 3 = 11
    const p1View = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(0),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });

    expect(document.querySelector('[data-stepper-mode]')?.getAttribute('data-stepper-mode')).toBe(
      'linked-pan',
    );
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="x-bar"]'),
    ).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="one-tile"]'),
    ).toHaveLength(3);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="five-bar"]'),
    ).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="one-tile"]'),
    ).toHaveLength(1);

    // Zero-CLS armed preview chip before and after arming wrong-order Divide by 2
    const desktopChip = document.querySelector(
      '[data-armed-preview-chip="desktop"]',
    ) as HTMLElement;
    const eqTape = document.querySelector('[data-eq-tape="true"]') as HTMLElement;
    const actionsGrid = document.querySelector('.step-actions-grid') as HTMLElement;
    expect(getComputedStyle(desktopChip).visibility).toBe('hidden');
    const tapeHeightBefore = eqTape.getBoundingClientRect().height;
    const actionsTopBefore = actionsGrid.getBoundingClientRect().top;

    await page.getByRole('button', { name: 'Divide both sides by 2' }).click();
    expect(getComputedStyle(desktopChip).visibility).toBe('visible');
    expect(desktopChip.textContent?.trim()).toBe('Selected: / 2 both sides');
    expect(Math.abs(eqTape.getBoundingClientRect().height - tapeHeightBefore)).toBeLessThanOrEqual(
      0.5,
    );
    expect(
      Math.abs(actionsGrid.getBoundingClientRect().top - actionsTopBefore),
    ).toBeLessThanOrEqual(0.5);
    const applyBtn = document.querySelector('[id$="-dock-check"]') as HTMLButtonElement;
    expect(applyBtn.classList.contains('dock-check-btn--armed')).toBe(true);

    // Attempt-1 wrong-order step: non-spoiling Try Again only, stays at n0
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('Undo + 3 before dividing.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'n0',
    );

    // Retry and use keyboard parity (ArrowRight / ArrowLeft + Enter) to solve 2x + 3 = 11 -> x = 4
    await page.getByRole('button', { name: 'Try Again' }).click();
    const firstStepBtn = document.querySelector('[data-step-action="sub3"]') as HTMLButtonElement;
    firstStepBtn.focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('data-step-action')).toBe('add3');
    await userEvent.keyboard('{ArrowLeft}');
    expect(document.activeElement?.getAttribute('data-step-action')).toBe('sub3');
    await userEvent.keyboard(' ');
    await tick();
    expect(desktopChip.textContent?.trim()).toBe('Selected: - 3 both sides');
    await userEvent.keyboard('{Enter}');
    await tick();

    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'n1',
    );
    expect(document.querySelector('[data-scale-ghost-side="left"]')).not.toBeNull();
    expect(document.querySelector('[data-scale-ghost-side="right"]')).not.toBeNull();
    assertStationaryCenterEquals('[data-eq-tape="true"] .eq-sign');

    await page.getByRole('button', { name: 'Divide both sides by 2' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Clean two-step solve.')).toBeVisible();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '2(4) + 3 = 11',
    );
    assertStationaryCenterEquals('[data-eq-tape="true"] .eq-sign');
    assertZeroDuplicateSvgIds();
    await p1View.unmount();

    // Priya's partial-division broken claim: 2x + 6 = 14 -> x + 6 = 7
    const p2View = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(1),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });

    expect(document.querySelector('[data-partial-division-state="pre-commit"]')).not.toBeNull();
    expect(document.querySelector('[data-counterexample-proof]')).toBeNull();

    // Wrong binary pick reveals counterexample immediately with [Try Again | Continue]
    await page.getByRole('radio', { name: 'Yes, it is valid' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect
      .element(page.getByRole('status').getByText('Every term must be divided by 2.'))
      .toBeVisible();
    expect(document.querySelector('[data-partial-division-state="revealed"]')).not.toBeNull();
    expect(document.querySelector('[data-counterexample-proof="valid"]')?.textContent).toContain(
      '2(4) + 6 = 14',
    );
    expect(document.querySelector('[data-counterexample-proof="invalid"]')?.textContent).toContain(
      '2(1) + 6 = 8 != 14',
    );
    expect(
      document.querySelectorAll('[data-partial-division-proof="valid"] [data-tile-kind="x-pos"]'),
    ).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-partial-division-proof="valid"] [data-tile-kind="one-pos"]'),
    ).toHaveLength(3);
    assertZeroDuplicateSvgIds();

    // Mobile Landscape (844x390): side-by-side [Try Again | Continue] with 0px overflow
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
    await p2View.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('accepts BOTH valid strategies independently on 3(x + 2) = 15 (divide-first AND distribute-first) with synced crate pans', async () => {
    await page.viewport(1440, 900);

    // Path A: Divide both sides by 3 -> Subtract 2
    const pathAView = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(2),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });

    expect(document.querySelectorAll('[data-pan-side="left"] [data-pan-frame-row]')).toHaveLength(
      3,
    );
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="x-bar"]'),
    ).toHaveLength(3);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="five-bar"]'),
    ).toHaveLength(3);

    // Attempt-1 wrong inner move (-2 early) stays on n0
    await page.getByRole('button', { name: 'Subtract 2 from both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('The + 2 sits inside 3 groups.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Try Again' }).click();

    await page.getByRole('button', { name: 'Divide both sides by 3' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'divPath',
    );
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="x-bar"]'),
    ).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="one-tile"]'),
    ).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-pan-side="right"] [data-pan-token="five-bar"]'),
    ).toHaveLength(1);

    await page.getByRole('button', { name: 'Subtract 2 from both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Flexible strategy.')).toBeVisible();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '3(3 + 2) = 15',
    );
    assertStationaryCenterEquals('[data-eq-tape="true"] .eq-sign');
    await pathAView.unmount();

    // Path B: Distribute 3 across (x + 2) -> Subtract 6 -> Divide both sides by 3
    const pathBView = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(2),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });

    await page.getByRole('button', { name: 'Distribute 3 across (x + 2)' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'distPath1',
    );
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="x-bar"]'),
    ).toHaveLength(3);
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="five-bar"]'),
    ).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-pan-side="left"] [data-pan-token="one-tile"]'),
    ).toHaveLength(1);

    await page.getByRole('button', { name: 'Subtract 6 from both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'distPath2',
    );

    await page.getByRole('button', { name: 'Divide both sides by 3' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Flexible strategy.')).toBeVisible();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '3(3 + 2) = 15',
    );
    assertStationaryCenterEquals('[data-eq-tape="true"] .eq-sign');
    assertZeroDuplicateSvgIds();
    await pathBView.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('fades pans to signed zero-pair tiles on 2x - 5 = 9, preserves reduced-motion opacity 0 cancellation, and opens stepper-signed in-stage See Example with 0 modals and 0 duplicate SVG IDs', async () => {
    await page.viewport(1440, 900);
    await setReducedMotionEmulation(true);
    render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(3),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });

    // Transition badge, signed zero-pair rail (0 PanBalanceSvg), canonical x-bars aria wording
    expect(document.querySelector('[data-stepper-mode]')?.getAttribute('data-stepper-mode')).toBe(
      'signed-zero-pair',
    );
    expect(document.querySelectorAll('[data-transition-badge="true"]')).toHaveLength(1);
    await expect.element(page.getByText('Signed tiles replace pans for negatives')).toBeVisible();
    expect(document.querySelector('[data-pan-balance="true"]')).toBeNull();

    const rail = document.querySelector('[data-signed-zero-pair-rail="true"]') as HTMLElement;
    expect(rail).not.toBeNull();
    const railAria = rail.getAttribute('aria-label') ?? '';
    expect(railAria).toContain('x-bars');
    expect(railAria.toLowerCase()).not.toContain('x-bag');
    expect(
      document.querySelectorAll('[data-signed-side="left"] [data-tile-kind="x-pos"]'),
    ).toHaveLength(2);
    expect(
      document.querySelectorAll('[data-signed-side="left"] [data-tile-kind="one-neg"]'),
    ).toHaveLength(5);
    expect(
      document.querySelectorAll('[data-signed-side="right"] [data-tile-kind="one-pos"]'),
    ).toHaveLength(9);

    // Non-integer ~2.4:1 aspect ratio on signed rail x-bars
    const xBarRect = document
      .querySelector('[data-signed-side="left"] [data-tile-kind="x-pos"]')!
      .getBoundingClientRect();
    const xAspect = xBarRect.width / xBarRect.height;
    expect(xAspect).toBeGreaterThanOrEqual(2.2);
    expect(xAspect).toBeLessThanOrEqual(2.6);

    // Open in-stage See Example (stepper-signed): signed tile preview + stationary = tape + 0 modals + 0 duplicate SVG IDs
    await page.getByRole('button', { name: 'See Example' }).click();
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
    expect(document.querySelector('.stage-shell')?.getAttribute('data-example-format')).toBe(
      'stepper-signed',
    );
    expect(document.querySelector('[data-example-signed-preview="true"]')).not.toBeNull();
    await page.getByRole('button', { name: 'Add 2 to Both Sides' }).click();
    expect(document.querySelector('[data-example-eq-tape="true"]')).not.toBeNull();
    assertStationaryCenterEquals('[data-example-eq-tape="true"] .eq-sign');
    assertZeroDuplicateSvgIds();

    // Focus return via Back to Practice and Escape
    await page.getByRole('button', { name: 'Back to Practice' }).first().click();
    expect(document.querySelector('.stage-shell')?.getAttribute('data-phase')).toBe('active');
    expect(document.activeElement?.id).toMatch(/-prompt-action-btn$/);

    await page.getByRole('button', { name: 'See Example' }).click();
    await userEvent.keyboard('{Escape}');
    expect(document.querySelector('.stage-shell')?.getAttribute('data-phase')).toBe('active');
    expect(document.activeElement?.id).toMatch(/-prompt-action-btn$/);

    // Apply +5 both sides under prefers-reduced-motion: 5 zero-pairs cancel cleanly at opacity 0 with 0 void box
    await page.getByRole('button', { name: 'Add 5 to both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'n1',
    );
    expect(document.querySelector('[data-signed-zp-chip="true"]')?.textContent?.trim()).toBe(
      '5 zero-pairs cancelled',
    );
    const cancelledTiles = Array.from(
      document.querySelectorAll('[data-signed-zp-cancelled="true"] [data-tile-cancelled="true"]'),
    );
    expect(cancelledTiles).toHaveLength(10);
    for (const tile of cancelledTiles) {
      expect(getComputedStyle(tile).opacity).toBe('0');
    }
    const ghostHost = document.querySelector('.signed-zp-ghosts') as HTMLElement;
    expect(ghostHost.getBoundingClientRect().width).toBe(0);
    expect(ghostHost.getBoundingClientRect().height).toBe(0);
    expect(
      document.querySelectorAll(
        '[data-signed-side="right"] [data-tile-kind="one-pos"][data-tile-cancelled="false"]',
      ),
    ).toHaveLength(14);
    assertZeroDuplicateSvgIds();

    // Divide by 2 -> x = 7 + 2(7) - 5 = 9 check
    await page.getByRole('button', { name: 'Divide both sides by 2' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('Beyond physical weights.'))
      .toBeVisible();
    expect(
      document.querySelectorAll('[data-signed-side="left"] [data-tile-kind="x-pos"]'),
    ).toHaveLength(1);
    expect(
      document.querySelectorAll('[data-signed-side="right"] [data-tile-kind="one-pos"]'),
    ).toHaveLength(7);
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '2(7) - 5 = 9',
    );
    assertStationaryCenterEquals('[data-eq-tape="true"] .eq-sign');

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('solves symbolic-only negative root -3x + 4 = 13 with live LHS = RHS verification and supports Attempt-2 canonical reveal', async () => {
    await page.viewport(1440, 900);

    // Solve flow with Attempt-1 sign error check
    const solveView = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(4),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });

    expect(document.querySelector('[data-stepper-mode]')?.getAttribute('data-stepper-mode')).toBe(
      'symbolic-only',
    );
    expect(document.querySelector('[data-pan-balance="true"]')).toBeNull();
    expect(document.querySelector('[data-signed-zero-pair-rail="true"]')).toBeNull();

    const pendingBar = document.querySelector('[data-substitution-check="pending"]');
    expect(pendingBar).not.toBeNull();
    expect(pendingBar?.textContent).toContain('-3x + 4');
    expect(pendingBar?.textContent).toContain('13');

    await page.getByRole('button', { name: 'Subtract 4 from both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'n1',
    );

    // Attempt-1 dividing by +3 gives non-spoiling sign nudge
    await page.getByRole('button', { name: 'Divide both sides by 3' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('That leaves -x, not x.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();
    await page.getByRole('button', { name: 'Try Again' }).click();

    await page.getByRole('button', { name: 'Divide both sides by -3' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('Negative sign mastered.'))
      .toBeVisible();
    expect(document.querySelector('[data-substitution-check="pending"]')).toBeNull();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '-3(-3) + 4 = 13',
    );
    assertStationaryCenterEquals('[data-eq-tape="true"] .eq-sign');
    await solveView.unmount();

    // Attempt-2 canonical step reveal flow
    const revealView = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(4),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });

    await page.getByRole('button', { name: 'Add 4 to both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('Check the sign on + 4.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).not.toBeInTheDocument();

    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Divide both sides by -3' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect
      .element(page.getByRole('status').getByText('Dividing by -3 gives x = -3.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Continue' })).toBeVisible();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'done',
    );
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '-3(-3) + 4 = 13',
    );
    assertStationaryCenterEquals('[data-eq-tape="true"] .eq-sign');
    await revealView.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('accepts BOTH dual-order symbolic paths on 5x - 7 = 2x + 8 (-2x first vs +7 first) with Start Over reset and 18 = 18 verification', async () => {
    await page.viewport(1440, 900);

    // Path A: -2x -> +7 -> /3
    const pathAView = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(5),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });

    expect(document.querySelector('[data-substitution-check="pending"]')?.textContent).toContain(
      '5x - 7',
    );
    expect(document.querySelector('[data-substitution-check="pending"]')?.textContent).toContain(
      '2x + 8',
    );

    await page.getByRole('button', { name: 'Subtract 2x from both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'afterSub2x',
    );

    await page.getByRole('button', { name: 'Add 7 to both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'readyDiv',
    );

    await page.getByRole('button', { name: 'Divide both sides by 3' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Every step verified.')).toBeVisible();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '5(5) - 7 = 18 = 2(5) + 8',
    );
    assertStationaryCenterEquals('[data-eq-tape="true"] .eq-sign');
    await pathAView.unmount();

    // Path B: +7 -> Start Over reset check -> +7 -> -2x -> /3
    const pathBView = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(5),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });

    await page.getByRole('button', { name: 'Add 7 to both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'afterAdd7',
    );

    // Start Over returns cleanly to n0
    await page.getByRole('button', { name: 'Start Over' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'n0',
    );

    await page.getByRole('button', { name: 'Add 7 to both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'afterAdd7',
    );

    await page.getByRole('button', { name: 'Subtract 2x from both sides' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    expect(document.querySelector('[data-stepper-node]')?.getAttribute('data-stepper-node')).toBe(
      'readyDiv',
    );

    await page.getByRole('button', { name: 'Divide both sides by 3' }).click();
    await page.getByRole('button', { name: 'Apply Step' }).click();
    await expect.element(page.getByRole('status').getByText('Every step verified.')).toBeVisible();
    expect(document.querySelector('[data-substitution-check="true"]')?.textContent).toContain(
      '5(5) - 7 = 18 = 2(5) + 8',
    );
    assertStationaryCenterEquals('[data-eq-tape="true"] .eq-sign');
    await pathBView.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  it('enforces honest guest vs verified signed-in course-finale gating and responsive Light/Dark zero-overflow parity across all Two-Step Equations modes', async () => {
    await page.viewport(1440, 900);

    // Guest Strong (priorCourseLessonsCompleted = false): no course-finale badge or title
    const guestStrong = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4CompletedState(6),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
      priorCourseLessonsCompleted: false,
      exitHref: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
      courseHref: '/learn/math/pre-algebra-expressions',
      courseTitle: 'Pre-Algebra: Expressions & Early Equations',
    });
    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect
      .element(page.getByRole('heading', { name: 'Stage 3 Pre-Algebra complete!' }))
      .not.toBeInTheDocument();
    await expect.element(page.getByText('All 4 Lessons Finished')).not.toBeInTheDocument();
    await expect.element(page.getByRole('link', { name: /Next Lesson/i })).not.toBeInTheDocument();
    await expect
      .element(
        page.getByRole('link', { name: 'Back to Pre-Algebra: Expressions & Early Equations' }),
      )
      .toHaveAttribute('href', '/learn/math/pre-algebra-expressions');
    const guestText =
      (document.querySelector('.complete-screen') as HTMLElement | null)?.innerText ?? '';
    expect(guestText).not.toMatch(/%|\b[A-F][+-]?\b|6\s*\/\s*6/);
    await guestStrong.unmount();

    // Verified signed-in Strong (priorCourseLessonsCompleted = true): course-finale kicker and title
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );
    const verifiedStrong = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4CompletedState(6),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: false,
      priorCourseLessonsCompleted: true,
      exitHref: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
      courseHref: '/learn/math/pre-algebra-expressions',
      courseTitle: 'Pre-Algebra: Expressions & Early Equations',
    });
    await expect.element(page.getByText('All 4 Lessons Finished')).toBeVisible();
    await expect
      .element(page.getByRole('heading', { name: 'Stage 3 Pre-Algebra complete!' }))
      .toBeVisible();
    await expect.element(page.getByRole('link', { name: /Next Lesson/i })).not.toBeInTheDocument();
    const verifiedStrongText =
      (document.querySelector('.complete-screen') as HTMLElement | null)?.innerText ?? '';
    expect(verifiedStrongText).not.toMatch(/%|\b[A-F][+-]?\b|6\s*\/\s*6/);
    await verifiedStrong.unmount();

    // Verified signed-in Growing: All 4 Lessons Finished kicker and Good practice!
    const verifiedGrowing = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4CompletedState(3),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: false,
      priorCourseLessonsCompleted: true,
      exitHref: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
      courseHref: '/learn/math/pre-algebra-expressions',
      courseTitle: 'Pre-Algebra: Expressions & Early Equations',
    });
    await expect.element(page.getByText('All 4 Lessons Finished')).toBeVisible();
    await expect.element(page.getByRole('heading', { name: 'Good practice!' })).toBeVisible();
    const verifiedGrowingText =
      (document.querySelector('.complete-screen') as HTMLElement | null)?.innerText ?? '';
    expect(verifiedGrowingText).not.toMatch(/%|\b[A-F][+-]?\b|3\s*\/\s*6/);
    await verifiedGrowing.unmount();

    // Verified signed-in Tricky: That set was tricky., no finale kicker or title
    const verifiedTricky = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4CompletedState(1),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: false,
      priorCourseLessonsCompleted: true,
      exitHref: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
      courseHref: '/learn/math/pre-algebra-expressions',
      courseTitle: 'Pre-Algebra: Expressions & Early Equations',
    });
    await expect.element(page.getByRole('heading', { name: 'That set was tricky.' })).toBeVisible();
    await expect.element(page.getByText('All 4 Lessons Finished')).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('heading', { name: 'Stage 3 Pre-Algebra complete!' }))
      .not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await verifiedTricky.unmount();
    fetchSpy.mockRestore();

    // Light and Dark themes across Mobile Portrait (390x844) and Landscape (844x390) on intro, linked-pan, signed-zero-pair, and symbolic-only modes
    for (const theme of ['light', 'dark'] as const) {
      document.documentElement.dataset.theme = theme;
      for (const targetState of [
        initPreAlgebra(L4_SPEC),
        createL4StateAtPuzzle(0),
        createL4StateAtPuzzle(2),
        createL4StateAtPuzzle(3),
        createL4StateAtPuzzle(5),
      ]) {
        const view = await render(PreAlgebraLesson, {
          spec: L4_SPEC,
          initialState: targetState,
          renderedMathMap: TEST_L4_MATH_MAP,
          isGuest: true,
        });

        await page.viewport(390, 844);
        await tick();
        assertNoHorizontalOverflow();
        assertTypographyAndTouchTargets();
        assertFlatStageSurface();
        assertZeroDuplicateSvgIds();
        assertZeroRawLatexDelimiters();
        if (document.querySelector('.roberval-svg')) {
          assertBalanceSvgFontFloor();
        }
        const portraitText =
          (document.querySelector('.practice-session-chrome') as HTMLElement | null)?.innerText ??
          '';
        expect(portraitText.toLowerCase()).not.toContain('x-bag');

        await page.viewport(844, 390);
        await tick();
        assertNoHorizontalOverflow();
        assertTypographyAndTouchTargets();
        assertFlatStageSurface();
        assertZeroDuplicateSvgIds();
        assertZeroRawLatexDelimiters();
        if (document.querySelector('.roberval-svg')) {
          assertBalanceSvgFontFloor();
        }
        const stageVisual = document.querySelector('.stage-visual') as HTMLElement | null;
        if (stageVisual) {
          expect(
            stageVisual.scrollHeight,
            `stage-visual must not vertically clip in landscape (${theme})`,
          ).toBeLessThanOrEqual(stageVisual.clientHeight + 2);
        }

        await view.unmount();
      }
    }

    // Mobile portrait armed-step preview chip 0.0px CLS on signed-zero-pair and landscape armed symbolic-only 4-action grid
    document.documentElement.dataset.theme = 'dark';
    const zpMobileView = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(3),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });
    await page.viewport(390, 844);
    await tick();
    const mobileTape = document.querySelector('[data-eq-tape="true"]') as HTMLElement;
    const mobileChip = document.querySelector('[data-armed-preview-chip="mobile"]') as HTMLElement;
    const tapeHeightBefore = mobileTape.getBoundingClientRect().height;
    expect(getComputedStyle(mobileChip).visibility).toBe('hidden');
    await page.getByRole('button', { name: 'Add 5 to both sides' }).click();
    expect(getComputedStyle(mobileChip).visibility).toBe('visible');
    expect(mobileChip.textContent?.trim()).toBe('Selected: + 5 both sides');
    expect(
      Math.abs(mobileTape.getBoundingClientRect().height - tapeHeightBefore),
    ).toBeLessThanOrEqual(0.5);
    assertNoHorizontalOverflow();
    await zpMobileView.unmount();

    const p6LandscapeView = await render(PreAlgebraLesson, {
      spec: L4_SPEC,
      initialState: createL4StateAtPuzzle(5),
      renderedMathMap: TEST_L4_MATH_MAP,
      isGuest: true,
    });
    await page.viewport(844, 390);
    await tick();
    await page.getByRole('button', { name: 'Subtract 2x from both sides' }).click();
    assertNoHorizontalOverflow();
    assertTypographyAndTouchTargets();
    const p6StageVisual = document.querySelector('.stage-visual') as HTMLElement;
    expect(p6StageVisual.scrollHeight).toBeLessThanOrEqual(p6StageVisual.clientHeight + 2);
    await p6LandscapeView.unmount();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
