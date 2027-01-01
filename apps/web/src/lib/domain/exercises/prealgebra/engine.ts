/**
 * Pure Elm-inspired MVU state machine for Stage 3 Pre-Algebra interactive lessons.
 *
 * - Strictly zero Svelte, DOM, Worker, Node, or notation runtime imports.
 * - Exhaustive discriminated unions with compile-time `assertNever` verification.
 * - Supports full-size 2-step in-stage worked examples that auto-open on first
 *   encounter per example format, auto-skip on repeat formats and repeat sessions,
 *   and return cleanly from mid-puzzle viewing without mutating active inputs.
 * - Supports finite-DAG multi-step equation solving with multiple valid paths,
 *   Attempt-1 non-spoiling retry vs Attempt-2 canonical visual proof auto-reveal,
 *   binary immediate counterexamples, and strict anti-spoiler view selection.
 */

import { PRECOMPUTED_STAR_POOL_SIZE } from '#lib/domain/exercises/celebration-vfx.ts';
import {
  classifyPreAlgebraAttempt,
  computePreAlgebraCompletionTier,
} from '#lib/domain/exercises/prealgebra/diagnostics.ts';
import {
  clampBalanceTilt,
  computeAreaCanvasGeometry,
  computePanTokenLayout,
  computeRobervalKinematics,
  computeSignedZeroPairGeometry,
  computeTileRackGeometry,
} from '#lib/domain/exercises/prealgebra/geometry.ts';
import {
  formatLinearExprDisplay,
  formatLinearExprKey,
  formatSubstitutionCheckKey,
  resolveDefaultExampleFormat,
} from '#lib/domain/exercises/prealgebra/lesson-spec.ts';
import type {
  EquationStepActionSpec,
  EquationStepHistoryEntry,
  EquationStepperPuzzleSpec,
  PanLayoutInput,
  PreAlgebraAttemptRecord,
  PreAlgebraEffect,
  PreAlgebraExampleCopy,
  PreAlgebraExampleFormat,
  PreAlgebraExampleKey,
  PreAlgebraExampleSpec,
  PreAlgebraFeedback,
  PreAlgebraLessonSpec,
  PreAlgebraMissDetail,
  PreAlgebraMsg,
  PreAlgebraPuzzleSpec,
  PreAlgebraState,
  PreAlgebraTransition,
  PreAlgebraVisualState,
  ScaleActionEffectPayload,
} from '#lib/domain/exercises/prealgebra/types.ts';

const EMPTY_EFFECTS: readonly PreAlgebraEffect[] = Object.freeze([]);

function assertNever(value: never, context = 'value'): never {
  throw new Error(`Unhandled pre-algebra ${context}: ${JSON.stringify(value)}`);
}

export interface InitPreAlgebraOptions {
  readonly sessionNumber?: number;
}

export function isBinaryCounterexamplePuzzle(puzzle: PreAlgebraPuzzleSpec): boolean {
  return puzzle.kind === 'broken-claim';
}

export function isChoicePuzzle(puzzle: PreAlgebraPuzzleSpec): boolean {
  return (
    puzzle.kind === 'rule-machine-eval' ||
    puzzle.kind === 'broken-claim' ||
    puzzle.kind === 'rule-machine-probe' ||
    puzzle.kind === 'tile-canvas-choice' ||
    puzzle.kind === 'balance-predict'
  );
}

export function getCurrentPreAlgebraPuzzle(state: PreAlgebraState): PreAlgebraPuzzleSpec {
  return state.spec.puzzles[state.puzzleIndex];
}

export function resolvePreAlgebraExampleKey(puzzle: PreAlgebraPuzzleSpec): PreAlgebraExampleKey {
  const format = puzzle.exampleSpec?.format ?? resolveDefaultExampleFormat(puzzle);
  if (
    format === 'tile-builder' &&
    (puzzle.kind === 'tile-canvas-build' || puzzle.exampleSpec?.showZeroPairNote === true)
  ) {
    return 'tile-builder:zero-pair';
  }
  return format;
}

export function getPreAlgebraExampleCopy(puzzle: PreAlgebraPuzzleSpec): PreAlgebraExampleCopy {
  const format: PreAlgebraExampleFormat =
    puzzle.exampleSpec?.format ?? resolveDefaultExampleFormat(puzzle);
  const exampleKey = resolvePreAlgebraExampleKey(puzzle);
  const showZeroPairNote = exampleKey === 'tile-builder:zero-pair';

  switch (format) {
    case 'rule-machine':
      return {
        format,
        exampleKey,
        showZeroPairNote: false,
        step1Caption: 'Substitute x = 5 into 2x + 3 and multiply before adding.',
        step1CtaLabel: 'Run Input x = 5',
        step2Caption: '2(5) + 3 equals 13.',
      };
    case 'broken-claim':
      return {
        format,
        exampleKey,
        showZeroPairNote: false,
        step1Caption: 'Test more than one value of x to check an always claim.',
        step1CtaLabel: 'Test x = 1 and x = 2',
        step2Caption: 'At x = 2, 2 + 2 = 4 is even, so one counterexample disproves it.',
      };
    case 'tile-builder':
      return showZeroPairNote
        ? {
            format,
            exampleKey,
            showZeroPairNote: true,
            step1Caption: 'First cancel matching +x and -x tiles to 0, then build what stays.',
            step1CtaLabel: 'Cancel Pair and Build',
            step2Caption: 'After cancelling +x and -x, 2x + 1 remains.',
          }
        : {
            format,
            exampleKey,
            showZeroPairNote: false,
            step1Caption: 'Place x-bars in the green lane and 1-tiles in the blue lane.',
            step1CtaLabel: 'Build 2x + 1',
            step2Caption: '2 green x-bars and 1 blue 1-tile model 2x + 1.',
          };
    case 'constraint-builder':
      return {
        format,
        exampleKey,
        showZeroPairNote: false,
        step1Caption: 'Pick x groups and extra ones that hit the target output at x = 3.',
        step1CtaLabel: 'Test 2x + 5',
        step2Caption: 'At x = 3, 2(3) + 5 equals 11.',
      };
    case 'multi-select-equiv':
      return {
        format,
        exampleKey,
        showZeroPairNote: false,
        step1Caption: 'Select every card that matches 2x for any value of x.',
        step1CtaLabel: 'Check Both at x = 3',
        step2Caption: 'x + x equals 6 like 2x, while 2 + x equals 5.',
      };
    case 'tile-simplify-choice':
      return {
        format,
        exampleKey,
        showZeroPairNote: false,
        step1Caption: 'Group matching x-bars together and keep plain 1-tiles separate.',
        step1CtaLabel: 'Group Matching Tiles',
        step2Caption: 'Two x-bars and two 1-tiles simplify to 2x + 2.',
      };
    case 'area-distribute':
      return {
        format,
        exampleKey,
        showZeroPairNote: false,
        step1Caption: 'Tap each area box and multiply the outer factor by its top label.',
        step1CtaLabel: 'Multiply Both Boxes',
        step2Caption: '2 times x is 2x and 2 times 1 is +2, giving 2x + 2.',
      };
    case 'balance-predict':
      return {
        format,
        exampleKey,
        showZeroPairNote: false,
        step1Caption: 'Both pans must hold the exact same total to stay level.',
        step1CtaLabel: 'Balance Both Pans',
        step2Caption: 'Left pan totals 7, so 6 + 1 = 7 keeps the scale level.',
      };
    case 'stepper-pan':
      return {
        format,
        exampleKey,
        showZeroPairNote: false,
        step1Caption: 'x + 2 = 6: apply the same move to both pans to stay level.',
        step1CtaLabel: 'Remove 2 From Both Pans',
        step2Caption: 'Both pans stay level, leaving x balanced with 4.',
      };
    case 'stepper-signed':
      return {
        format,
        exampleKey,
        showZeroPairNote: false,
        step1Caption: 'x - 2 = 4: add 2 to both sides to cancel -2 with a zero pair.',
        step1CtaLabel: 'Add 2 to Both Sides',
        step2Caption: 'Adding 2 leaves x = 6, and 6 - 2 = 4 checks out.',
      };
    default:
      return assertNever(format, 'example format');
  }
}

function recordSeenExampleFormat(
  seen: readonly PreAlgebraExampleKey[],
  key: PreAlgebraExampleKey,
): readonly PreAlgebraExampleKey[] {
  if (seen.includes(key)) {
    return seen;
  }
  return [...seen, key];
}

function collectAllSpecExampleKeys(spec: PreAlgebraLessonSpec): readonly PreAlgebraExampleKey[] {
  const keys: PreAlgebraExampleKey[] = [];
  for (const puzzle of spec.puzzles) {
    const key = resolvePreAlgebraExampleKey(puzzle);
    if (!keys.includes(key)) {
      keys.push(key);
    }
  }
  return keys;
}

export function resolvePuzzleExampleSpec(puzzle: PreAlgebraPuzzleSpec): PreAlgebraExampleSpec {
  if (puzzle.exampleSpec) {
    return puzzle.exampleSpec;
  }
  const format = resolveDefaultExampleFormat(puzzle);
  switch (puzzle.kind) {
    case 'rule-machine-eval':
      return {
        format,
        title: 'Evaluating a Rule Machine',
        bullets: [
          'Substitute the input number in place of x inside the rule.',
          'Multiply the coefficient by x before adding any extra constant.',
        ],
      };
    case 'rule-machine-probe':
      return {
        format,
        title: 'Testing a Rule Machine',
        bullets: [
          'Tap input switches to record outputs in the table below.',
          'Pick the rule that matches every tested input and output.',
        ],
      };
    case 'broken-claim':
      return {
        format,
        title: 'Testing a claim with a counterexample',
        bullets: [
          'Test more than one value instead of trusting a single example.',
          'One counterexample is enough to prove an always claim false.',
        ],
      };
    case 'rule-machine-build':
      return {
        format,
        title: 'Building with x-bars and 1-tiles',
        showZeroPairNote: false,
        bullets: [
          'Put x-bars in the green lane and 1-tiles in the blue lane.',
          'Keep variable bars and unit tiles separate without merging counts.',
        ],
      };
    case 'tile-canvas-build':
      return {
        format,
        title: 'Cancelling zero-pairs and building tiles',
        showZeroPairNote: true,
        bullets: [
          'Cancel matching +x and -x pairs to zero before building.',
          'Build the remaining x-bars and 1-tiles in their matching lanes.',
        ],
      };
    case 'rule-machine-constrain':
      return {
        format,
        title: 'Building a rule plate to hit a target',
        bullets: [
          'Pick nonzero x groups and extra ones that hit the target.',
          'Multiply x groups by the input, then add extra ones.',
        ],
      };
    case 'multi-select-equiv':
      return {
        format,
        title: 'Picking every equivalent expression',
        bullets: [
          'Select every card that matches the target for any x value.',
          'Test a quick value like x = 3 to spot mismatches.',
        ],
      };
    case 'tile-canvas-choice':
      return {
        format,
        title: 'Grouping like terms with tiles',
        bullets: [
          'Group matching x-bars together and keep plain 1-tiles separate.',
          'A single x counts as 1x, never as a plain 1-tile.',
        ],
      };
    case 'area-canvas':
      return {
        format,
        title: 'Distributing across an area model',
        bullets: [
          'Tap either box and multiply the outer factor by its width.',
          'Track every sign closely: a negative times a negative turns positive.',
        ],
      };
    case 'balance-predict':
      return {
        format,
        title: 'Keeping both sides balanced',
        bullets: [
          'The equal sign means both pans hold the exact same total.',
          'Find the value that makes the left and right totals match.',
        ],
      };
    case 'equation-stepper':
      return format === 'stepper-pan'
        ? {
            format,
            title: 'Isolating x with balanced pan moves',
            bullets: [
              'Apply the exact same move to both pans to stay level.',
              'Select a move, then press Apply Step to isolate x.',
            ],
          }
        : {
            format,
            title: 'Undoing signed terms on both sides',
            bullets: [
              'Use the inverse operation on both sides to cancel extra terms.',
              'Plug your final x back into the equation to verify equality.',
            ],
          };
    default:
      return assertNever(puzzle, 'puzzle');
  }
}

interface WorkspaceDefaults {
  readonly selectedChoice: string | null;
  readonly testedProbeInputs: readonly number[];
  readonly activeProbeInput: number | null;
  readonly xTileCount: number;
  readonly oneTileCount: number;
  readonly zeroPairCancelled: boolean;
  readonly selectedConstraintCoeff: number | null;
  readonly selectedConstraintConst: number | null;
  readonly selectedMultiIds: readonly string[];
  readonly activeAreaRegion: 'left' | 'right';
  readonly areaLeftPick: string | null;
  readonly areaRightPick: string | null;
  readonly currentStepNodeId: string | null;
  readonly selectedStepActionId: string | null;
  readonly stepHistory: readonly EquationStepHistoryEntry[];
  readonly lastScaleGhost: null;
}

function getWorkspaceDefaultsForPuzzle(puzzle: PreAlgebraPuzzleSpec): WorkspaceDefaults {
  return {
    selectedChoice: null,
    testedProbeInputs: puzzle.kind === 'rule-machine-probe' ? [puzzle.initialProbe.input] : [],
    activeProbeInput: puzzle.kind === 'rule-machine-probe' ? puzzle.initialProbe.input : null,
    xTileCount: 0,
    oneTileCount: 0,
    zeroPairCancelled: false,
    selectedConstraintCoeff: null,
    selectedConstraintConst: null,
    selectedMultiIds: [],
    activeAreaRegion: 'left',
    areaLeftPick: null,
    areaRightPick: null,
    currentStepNodeId: puzzle.kind === 'equation-stepper' ? puzzle.startNodeId : null,
    selectedStepActionId: null,
    stepHistory: [],
    lastScaleGhost: null,
  };
}

function isWorkspaceAtDefaults(state: PreAlgebraState, puzzle: PreAlgebraPuzzleSpec): boolean {
  const defaults = getWorkspaceDefaultsForPuzzle(puzzle);
  const probesSame =
    state.testedProbeInputs.length === defaults.testedProbeInputs.length &&
    state.testedProbeInputs.every((val, idx) => val === defaults.testedProbeInputs[idx]);

  return (
    state.selectedChoice === defaults.selectedChoice &&
    probesSame &&
    state.activeProbeInput === defaults.activeProbeInput &&
    state.xTileCount === defaults.xTileCount &&
    state.oneTileCount === defaults.oneTileCount &&
    state.zeroPairCancelled === defaults.zeroPairCancelled &&
    state.selectedConstraintCoeff === defaults.selectedConstraintCoeff &&
    state.selectedConstraintConst === defaults.selectedConstraintConst &&
    state.selectedMultiIds.length === 0 &&
    state.activeAreaRegion === defaults.activeAreaRegion &&
    state.areaLeftPick === defaults.areaLeftPick &&
    state.areaRightPick === defaults.areaRightPick &&
    state.currentStepNodeId === defaults.currentStepNodeId &&
    state.selectedStepActionId === defaults.selectedStepActionId &&
    state.stepHistory.length === 0
  );
}

export function canApplyEquationStep(state: PreAlgebraState): boolean {
  if (state.phase !== 'active') {
    return false;
  }
  const puzzle = getCurrentPreAlgebraPuzzle(state);
  if (puzzle.kind !== 'equation-stepper') {
    return false;
  }
  if (!state.currentStepNodeId || !state.selectedStepActionId) {
    return false;
  }
  const node = puzzle.nodes[state.currentStepNodeId];
  return node !== undefined && node.actions.some((act) => act.id === state.selectedStepActionId);
}

export function canSubmitPreAlgebraAnswer(state: PreAlgebraState): boolean {
  if (state.phase !== 'active') {
    return false;
  }
  const puzzle = getCurrentPreAlgebraPuzzle(state);
  switch (puzzle.kind) {
    case 'rule-machine-eval':
    case 'broken-claim':
    case 'rule-machine-probe':
    case 'tile-canvas-choice':
    case 'balance-predict':
      return state.selectedChoice !== null;
    case 'rule-machine-build':
    case 'tile-canvas-build':
      return state.xTileCount > 0 || state.oneTileCount > 0;
    case 'rule-machine-constrain':
      return state.selectedConstraintCoeff !== null && state.selectedConstraintConst !== null;
    case 'multi-select-equiv':
      return state.selectedMultiIds.length > 0;
    case 'area-canvas':
      return state.areaLeftPick !== null && state.areaRightPick !== null;
    case 'equation-stepper':
      return canApplyEquationStep(state);
    default:
      return assertNever(puzzle, 'puzzle');
  }
}

/**
 * Initializes the pure Pre-Algebra lesson state machine.
 * Starts on Puzzle 1 (`puzzleIndex: 0`, progress 1 of N) in `phase: 'example'`
 * on session 1, and auto-skips all examples straight to `phase: 'active'` on
 * repeat sessions (`sessionNumber > 1`).
 */
export function initPreAlgebra(
  spec: PreAlgebraLessonSpec,
  options: InitPreAlgebraOptions = {},
): PreAlgebraState {
  if (!Array.isArray(spec.puzzles) || spec.puzzles.length === 0) {
    throw new Error('Cannot initialize pre-algebra engine: spec must contain at least one puzzle.');
  }
  const sessionNumber =
    typeof options.sessionNumber === 'number' && Number.isInteger(options.sessionNumber)
      ? Math.max(1, options.sessionNumber)
      : 1;
  const firstPuzzle = spec.puzzles[0];
  const isFirstSession = sessionNumber === 1;

  return {
    spec,
    sessionNumber,
    puzzleIndex: 0,
    puzzleAttempt: 1,
    phase: isFirstSession ? 'example' : 'active',
    seenExampleFormats: isFirstSession ? [] : collectAllSpecExampleKeys(spec),
    exampleOrigin: 'first-visit',
    exampleStep: 1,
    ...getWorkspaceDefaultsForPuzzle(firstPuzzle),
    feedback: null,
    attempts: [],
    currentPuzzleFirstTryCorrect: null,
    currentPuzzleFirstDiagnostic: null,
    currentPuzzleSubmissions: 0,
    vfxTriggerCount: 0,
    completionTier: null,
  };
}

function interpolateTemplate(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  let result = template;
  for (const [key, val] of Object.entries(values)) {
    result = result.replaceAll(`{${key}}`, String(val));
  }
  return result;
}

function upsertAttemptRecord(
  attempts: readonly PreAlgebraAttemptRecord[],
  record: PreAlgebraAttemptRecord,
): readonly PreAlgebraAttemptRecord[] {
  const lastIndex = attempts.length - 1;
  if (lastIndex >= 0 && attempts[lastIndex].puzzleId === record.puzzleId) {
    return [...attempts.slice(0, lastIndex), record];
  }
  return [...attempts, record];
}

function buildCanonicalStepHistory(
  puzzle: EquationStepperPuzzleSpec,
): readonly EquationStepHistoryEntry[] {
  const history: EquationStepHistoryEntry[] = [];
  for (let i = 0; i < puzzle.canonicalPath.length - 1; i += 1) {
    const fromId = puzzle.canonicalPath[i];
    const toId = puzzle.canonicalPath[i + 1];
    const node = puzzle.nodes[fromId];
    const edge = node.actions.find((act) => 'nextNodeId' in act && act.nextNodeId === toId);
    const opTag = edge && 'opTag' in edge ? edge.opTag : '';
    history.push({
      nodeId: fromId,
      equationKey: node.equationKey,
      opTag,
    });
  }
  return history;
}

interface NonStepperEvaluation {
  readonly isCorrect: boolean;
  readonly title: string;
  readonly body: string;
  readonly missDetail: PreAlgebraMissDetail | null;
  readonly statePatch?: Partial<PreAlgebraState>;
  readonly scaleEffect?: ScaleActionEffectPayload;
}

function evaluateNonStepperSubmission(
  state: PreAlgebraState,
  puzzle: Exclude<PreAlgebraPuzzleSpec, EquationStepperPuzzleSpec>,
  submissionNumber: number,
): NonStepperEvaluation {
  switch (puzzle.kind) {
    case 'rule-machine-eval': {
      const isCorrect = state.selectedChoice === puzzle.correctValue;
      if (isCorrect) {
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: puzzle.hit.body,
          missDetail: null,
        };
      }
      const concatVal = puzzle.concatChoiceValue ?? `${puzzle.copies}${puzzle.xValue}`;
      const isConcat = state.selectedChoice === concatVal;
      const missDetail: PreAlgebraMissDetail = isConcat
        ? 'concatenation'
        : 'additive-juxtaposition';
      if (submissionNumber === 1) {
        const copy = isConcat ? puzzle.miss1Concat : puzzle.miss1Add;
        return { isCorrect: false, title: copy.title, body: copy.body, missDetail };
      }
      return {
        isCorrect: false,
        title: puzzle.miss2.title,
        body: puzzle.miss2.body,
        missDetail,
      };
    }

    case 'broken-claim': {
      const isCorrect = state.selectedChoice === puzzle.correctValue;
      const copy = isCorrect ? puzzle.hit : puzzle.miss;
      const scaleEffect: ScaleActionEffectPayload | undefined =
        puzzle.claimVariant === 'scale-tip'
          ? { kind: 'tilt', fromDeg: 0, toDeg: clampBalanceTilt(puzzle.panTiltDelta) }
          : undefined;
      return {
        isCorrect,
        title: copy.title,
        body: copy.body,
        missDetail: isCorrect ? null : 'wrong-choice',
        ...(scaleEffect ? { scaleEffect } : {}),
      };
    }

    case 'rule-machine-probe': {
      const isCorrect = state.selectedChoice === puzzle.correctValue;
      if (isCorrect) {
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: puzzle.hit.body,
          missDetail: null,
        };
      }
      const singleProbe = state.testedProbeInputs.length <= 1;
      const missDetail: PreAlgebraMissDetail = singleProbe
        ? 'insufficient-probes'
        : 'rule-mismatch';
      if (submissionNumber === 1) {
        const copy = singleProbe ? puzzle.miss1OneProbe : puzzle.miss1MultiProbe;
        return { isCorrect: false, title: copy.title, body: copy.body, missDetail };
      }
      return {
        isCorrect: false,
        title: puzzle.miss2.title,
        body: puzzle.miss2.body,
        missDetail,
      };
    }

    case 'rule-machine-build': {
      const isCorrect =
        state.xTileCount === puzzle.targetX && state.oneTileCount === puzzle.targetOnes;
      if (isCorrect) {
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: puzzle.hit.body,
          missDetail: null,
        };
      }
      const isCollapsed =
        state.xTileCount + state.oneTileCount === puzzle.targetX + puzzle.targetOnes;
      const missDetail: PreAlgebraMissDetail = isCollapsed ? 'collapsed-terms' : 'wrong-tile-count';
      if (submissionNumber === 1) {
        const copy = isCollapsed ? puzzle.miss1Collapsed : puzzle.miss1Count;
        return { isCorrect: false, title: copy.title, body: copy.body, missDetail };
      }
      return {
        isCorrect: false,
        title: puzzle.missReveal.title,
        body: puzzle.missReveal.body,
        missDetail,
        statePatch: {
          xTileCount: puzzle.targetX,
          oneTileCount: puzzle.targetOnes,
        },
      };
    }

    case 'rule-machine-constrain': {
      const coeff = state.selectedConstraintCoeff ?? 0;
      const constant = state.selectedConstraintConst ?? 0;
      const val = coeff * puzzle.xValue + constant;
      const isUnlockedPositive = coeff > 0 && !puzzle.lockedCoeffs.includes(coeff);
      if (isUnlockedPositive && val === puzzle.targetTotal) {
        const exprDisplay = formatLinearExprDisplay(coeff, constant);
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: interpolateTemplate(puzzle.hit.bodyTemplate, { expr: exprDisplay }),
          missDetail: null,
        };
      }
      const isLow = val < puzzle.targetTotal;
      const missDetail: PreAlgebraMissDetail = isLow ? 'below-target' : 'above-target';
      if (submissionNumber === 1) {
        const copy = isLow ? puzzle.miss1Low : puzzle.miss1High;
        return { isCorrect: false, title: copy.title, body: copy.body, missDetail };
      }
      return {
        isCorrect: false,
        title: puzzle.missReveal.title,
        body: puzzle.missReveal.body,
        missDetail,
        statePatch: {
          selectedConstraintCoeff: puzzle.canonicalReveal.coeff,
          selectedConstraintConst: puzzle.canonicalReveal.constant,
        },
      };
    }

    case 'multi-select-equiv': {
      let hasWrong = false;
      let missingCount = 0;
      for (const opt of puzzle.options) {
        const picked = state.selectedMultiIds.includes(opt.id);
        if (picked && !opt.isMatch) hasWrong = true;
        if (!picked && opt.isMatch) missingCount += 1;
      }
      if (!hasWrong && missingCount === 0) {
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: puzzle.hit.body,
          missDetail: null,
        };
      }
      const missDetail: PreAlgebraMissDetail = hasWrong ? 'wrong-pick' : 'missing-match';
      if (submissionNumber === 1) {
        const copy = hasWrong ? puzzle.miss1Wrong : puzzle.miss1Missing;
        return { isCorrect: false, title: copy.title, body: copy.body, missDetail };
      }
      return {
        isCorrect: false,
        title: puzzle.miss2.title,
        body: puzzle.miss2.body,
        missDetail,
      };
    }

    case 'tile-canvas-choice': {
      const isCorrect = state.selectedChoice === puzzle.correctValue;
      if (isCorrect) {
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: puzzle.hit.body,
          missDetail: null,
        };
      }
      const conjoinVal = puzzle.conjoinChoiceValue ?? `${puzzle.groupedX + puzzle.groupedOnes}x`;
      const isConjoin = state.selectedChoice === conjoinVal;
      const missDetail: PreAlgebraMissDetail = isConjoin ? 'conjoined-terms' : 'lone-x-as-one';
      if (submissionNumber === 1) {
        const copy = isConjoin ? puzzle.miss1Conjoin : puzzle.miss1AddOne;
        return { isCorrect: false, title: copy.title, body: copy.body, missDetail };
      }
      return {
        isCorrect: false,
        title: puzzle.miss2.title,
        body: puzzle.miss2.body,
        missDetail,
      };
    }

    case 'area-canvas': {
      const isCorrect =
        state.areaLeftPick === puzzle.correctLeft && state.areaRightPick === puzzle.correctRight;
      if (isCorrect) {
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: puzzle.hit.body,
          missDetail: null,
        };
      }
      let missDetail: PreAlgebraMissDetail = 'wrong-area';
      let attempt1Copy = puzzle.miss1General;
      if (!puzzle.isNegativeFactor) {
        if (
          state.areaLeftPick === puzzle.correctLeft &&
          state.areaRightPick === puzzle.rightHeaderKey
        ) {
          missDetail = 'dropped-second-term';
          attempt1Copy = puzzle.miss1DropSecond;
        }
      } else if (
        state.areaLeftPick === puzzle.correctLeft &&
        typeof state.areaRightPick === 'string' &&
        state.areaRightPick.startsWith('-') &&
        puzzle.correctRight.startsWith('+')
      ) {
        missDetail = 'negative-sign-drop';
        attempt1Copy = puzzle.miss1SignDrop;
      }

      if (submissionNumber === 1) {
        return {
          isCorrect: false,
          title: attempt1Copy.title,
          body: attempt1Copy.body,
          missDetail,
        };
      }
      return {
        isCorrect: false,
        title: puzzle.missReveal.title,
        body: puzzle.missReveal.body,
        missDetail,
        statePatch: {
          areaLeftPick: puzzle.correctLeft,
          areaRightPick: puzzle.correctRight,
        },
      };
    }

    case 'tile-canvas-build': {
      const isCorrect =
        state.xTileCount === puzzle.targetX && state.oneTileCount === puzzle.targetOnes;
      if (isCorrect) {
        const needsCancel = !state.zeroPairCancelled;
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: puzzle.hit.body,
          missDetail: null,
          ...(needsCancel
            ? {
                statePatch: { zeroPairCancelled: true },
                scaleEffect: { kind: 'zero-pair-cancel', count: puzzle.referenceTray.xNeg },
              }
            : {}),
        };
      }
      const addedNegX = state.xTileCount === puzzle.referenceTray.xPos + puzzle.referenceTray.xNeg;
      const missDetail: PreAlgebraMissDetail = addedNegX ? 'added-negative-x' : 'wrong-tile-count';
      if (submissionNumber === 1) {
        const copy = addedNegX ? puzzle.miss1AddedNegX : puzzle.miss1Count;
        return { isCorrect: false, title: copy.title, body: copy.body, missDetail };
      }
      return {
        isCorrect: false,
        title: puzzle.missReveal.title,
        body: puzzle.missReveal.body,
        missDetail,
        statePatch: {
          xTileCount: puzzle.targetX,
          oneTileCount: puzzle.targetOnes,
          zeroPairCancelled: true,
        },
        scaleEffect: { kind: 'zero-pair-cancel', count: puzzle.referenceTray.xNeg },
      };
    }

    case 'balance-predict': {
      const isCorrect = state.selectedChoice === puzzle.correctValue;
      if (isCorrect) {
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: puzzle.hit.body,
          missDetail: null,
          scaleEffect: { kind: 'level-lock' },
        };
      }

      if (puzzle.veiled) {
        const opVal = puzzle.operationalChoiceValue ?? String(puzzle.leftTotal);
        const isOperational = state.selectedChoice === opVal;
        const missDetail: PreAlgebraMissDetail = isOperational
          ? 'operational-equals'
          : 'wrong-balance-value';
        if (submissionNumber === 1) {
          const copy = isOperational ? puzzle.miss1Operational : puzzle.miss1High;
          return { isCorrect: false, title: copy.title, body: copy.body, missDetail };
        }
        const chosenNum = Number(state.selectedChoice);
        const rightTotal = Number.isFinite(chosenNum)
          ? chosenNum + puzzle.rightKnown
          : puzzle.leftTotal + 3;
        const tiltDeg = clampBalanceTilt(rightTotal - puzzle.leftTotal);
        return {
          isCorrect: false,
          title: puzzle.miss2.title,
          body: puzzle.miss2.body,
          missDetail,
          scaleEffect: { kind: 'tilt', fromDeg: 0, toDeg: tiltDeg },
        };
      }

      if (submissionNumber === 1) {
        return {
          isCorrect: false,
          title: puzzle.miss1.title,
          body: puzzle.miss1.body,
          missDetail: 'wrong-balance-value',
        };
      }
      return {
        isCorrect: false,
        title: puzzle.miss2.title,
        body: puzzle.miss2.body,
        missDetail: 'wrong-balance-value',
      };
    }

    default:
      return assertNever(puzzle, 'puzzle');
  }
}

/**
 * Pure MVU transition function returning `[nextState, effects]`.
 * Invalid or redundant messages return `[state, EMPTY_EFFECTS]` preserving referential equality.
 */
export function updatePreAlgebra(state: PreAlgebraState, msg: PreAlgebraMsg): PreAlgebraTransition {
  switch (msg.type) {
    case 'AdvanceExampleStep': {
      if (state.phase !== 'example') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      const copy = getPreAlgebraExampleCopy(puzzle);
      if (state.exampleStep === 1) {
        const effects: readonly PreAlgebraEffect[] =
          copy.format === 'stepper-pan'
            ? [
                {
                  type: 'TriggerScaleAction',
                  action: {
                    kind: 'lift-off',
                    ghost: { type: 'remove-ones', count: 2, side: 'both' },
                    rebound: true,
                  },
                },
              ]
            : copy.format === 'balance-predict'
              ? [{ type: 'TriggerScaleAction', action: { kind: 'level-lock' } }]
              : copy.showZeroPairNote
                ? [{ type: 'TriggerScaleAction', action: { kind: 'zero-pair-cancel', count: 1 } }]
                : copy.format === 'stepper-signed'
                  ? [{ type: 'TriggerScaleAction', action: { kind: 'zero-pair-cancel', count: 2 } }]
                  : EMPTY_EFFECTS;
        return [{ ...state, exampleStep: 2 }, effects];
      }

      const nextPhase = state.feedback !== null ? 'feedback' : 'active';
      const nextSeen = recordSeenExampleFormat(state.seenExampleFormats, copy.exampleKey);
      return [
        {
          ...state,
          phase: nextPhase,
          seenExampleFormats: nextSeen,
          exampleStep: 1,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'StepBackExample': {
      if (state.phase !== 'example' || state.exampleStep !== 2) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, exampleStep: 1 }, EMPTY_EFFECTS];
    }

    case 'SkipExample':
    case 'CloseExample': {
      if (state.phase !== 'example') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      const exampleKey = resolvePreAlgebraExampleKey(puzzle);
      const nextPhase = state.feedback !== null ? 'feedback' : 'active';
      const nextSeen = recordSeenExampleFormat(state.seenExampleFormats, exampleKey);
      return [
        {
          ...state,
          phase: nextPhase,
          seenExampleFormats: nextSeen,
          exampleStep: 1,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'OpenExample': {
      if (state.phase !== 'active' && state.phase !== 'feedback') {
        return [state, EMPTY_EFFECTS];
      }
      return [
        {
          ...state,
          phase: 'example',
          exampleOrigin: 'mid-puzzle',
          exampleStep: 1,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'SelectChoice': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (
        puzzle.kind !== 'rule-machine-eval' &&
        puzzle.kind !== 'broken-claim' &&
        puzzle.kind !== 'rule-machine-probe' &&
        puzzle.kind !== 'tile-canvas-choice' &&
        puzzle.kind !== 'balance-predict'
      ) {
        return [state, EMPTY_EFFECTS];
      }
      const validChoice = puzzle.choices.some((choice) => choice.value === msg.value);
      if (!validChoice || state.selectedChoice === msg.value) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, selectedChoice: msg.value }, EMPTY_EFFECTS];
    }

    case 'ProbeInput': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (puzzle.kind !== 'rule-machine-probe') {
        return [state, EMPTY_EFFECTS];
      }
      const validProbe = puzzle.probes.some((pr) => pr.input === msg.input);
      if (!validProbe) {
        return [state, EMPTY_EFFECTS];
      }
      const alreadyTested = state.testedProbeInputs.includes(msg.input);
      if (alreadyTested && state.activeProbeInput === msg.input) {
        return [state, EMPTY_EFFECTS];
      }
      const nextTested = alreadyTested
        ? state.testedProbeInputs
        : [...state.testedProbeInputs, msg.input];
      return [
        {
          ...state,
          testedProbeInputs: nextTested,
          activeProbeInput: msg.input,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'AdjustTile': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (puzzle.kind !== 'rule-machine-build' && puzzle.kind !== 'tile-canvas-build') {
        return [state, EMPTY_EFFECTS];
      }
      if (msg.delta !== 1 && msg.delta !== -1) {
        return [state, EMPTY_EFFECTS];
      }
      if (msg.tile === 'x') {
        const nextX = Math.max(0, Math.min(puzzle.maxX, state.xTileCount + msg.delta));
        if (nextX === state.xTileCount) {
          return [state, EMPTY_EFFECTS];
        }
        return [{ ...state, xTileCount: nextX }, EMPTY_EFFECTS];
      }
      const nextOnes = Math.max(0, Math.min(puzzle.maxOnes, state.oneTileCount + msg.delta));
      if (nextOnes === state.oneTileCount) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, oneTileCount: nextOnes }, EMPTY_EFFECTS];
    }

    case 'CancelZeroPair': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (puzzle.kind !== 'tile-canvas-build' || state.zeroPairCancelled) {
        return [state, EMPTY_EFFECTS];
      }
      return [
        { ...state, zeroPairCancelled: true },
        [
          {
            type: 'TriggerScaleAction',
            action: { kind: 'zero-pair-cancel', count: puzzle.referenceTray.xNeg },
          },
        ],
      ];
    }

    case 'SelectConstraintCoeff': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (puzzle.kind !== 'rule-machine-constrain') {
        return [state, EMPTY_EFFECTS];
      }
      if (
        !Number.isInteger(msg.coeff) ||
        !puzzle.coeffOptions.includes(msg.coeff) ||
        puzzle.lockedCoeffs.includes(msg.coeff) ||
        state.selectedConstraintCoeff === msg.coeff
      ) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, selectedConstraintCoeff: msg.coeff }, EMPTY_EFFECTS];
    }

    case 'SelectConstraintConst': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (puzzle.kind !== 'rule-machine-constrain') {
        return [state, EMPTY_EFFECTS];
      }
      if (
        !Number.isInteger(msg.constant) ||
        !puzzle.constOptions.includes(msg.constant) ||
        state.selectedConstraintConst === msg.constant
      ) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, selectedConstraintConst: msg.constant }, EMPTY_EFFECTS];
    }

    case 'ToggleMultiSelect': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (puzzle.kind !== 'multi-select-equiv') {
        return [state, EMPTY_EFFECTS];
      }
      if (!puzzle.options.some((opt) => opt.id === msg.id)) {
        return [state, EMPTY_EFFECTS];
      }
      const nextSet = new Set(state.selectedMultiIds);
      if (nextSet.has(msg.id)) {
        nextSet.delete(msg.id);
      } else {
        nextSet.add(msg.id);
      }
      const nextSelected = puzzle.options.map((opt) => opt.id).filter((id) => nextSet.has(id));
      return [{ ...state, selectedMultiIds: nextSelected }, EMPTY_EFFECTS];
    }

    case 'SetActiveAreaRegion': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (puzzle.kind !== 'area-canvas') {
        return [state, EMPTY_EFFECTS];
      }
      if (
        (msg.region !== 'left' && msg.region !== 'right') ||
        state.activeAreaRegion === msg.region
      ) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, activeAreaRegion: msg.region }, EMPTY_EFFECTS];
    }

    case 'SelectAreaChoice': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (puzzle.kind !== 'area-canvas') {
        return [state, EMPTY_EFFECTS];
      }
      const targetRegion = msg.region ?? state.activeAreaRegion;
      if (targetRegion === 'left') {
        if (!puzzle.leftOptions.includes(msg.choice)) {
          return [state, EMPTY_EFFECTS];
        }
        const nextActive = state.areaRightPick === null ? 'right' : targetRegion;
        if (state.areaLeftPick === msg.choice && state.activeAreaRegion === nextActive) {
          return [state, EMPTY_EFFECTS];
        }
        return [
          {
            ...state,
            areaLeftPick: msg.choice,
            activeAreaRegion: nextActive,
          },
          EMPTY_EFFECTS,
        ];
      }

      if (!puzzle.rightOptions.includes(msg.choice)) {
        return [state, EMPTY_EFFECTS];
      }
      const nextActive = state.areaLeftPick === null ? 'left' : targetRegion;
      if (state.areaRightPick === msg.choice && state.activeAreaRegion === nextActive) {
        return [state, EMPTY_EFFECTS];
      }
      return [
        {
          ...state,
          areaRightPick: msg.choice,
          activeAreaRegion: nextActive,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'SelectEquationStep': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (puzzle.kind !== 'equation-stepper' || !state.currentStepNodeId) {
        return [state, EMPTY_EFFECTS];
      }
      const node = puzzle.nodes[state.currentStepNodeId];
      if (!node || !node.actions.some((act) => act.id === msg.actionId)) {
        return [state, EMPTY_EFFECTS];
      }
      if (state.selectedStepActionId === msg.actionId) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, selectedStepActionId: msg.actionId }, EMPTY_EFFECTS];
    }

    case 'ApplyEquationStep': {
      if (!canApplyEquationStep(state)) {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state) as EquationStepperPuzzleSpec;
      const nodeId = state.currentStepNodeId!;
      const node = puzzle.nodes[nodeId];
      const chosen: EquationStepActionSpec | undefined = node.actions.find(
        (act) => act.id === state.selectedStepActionId,
      );
      if (!chosen) {
        return [state, EMPTY_EFFECTS];
      }

      if ('nextNodeId' in chosen) {
        const nextHistory: readonly EquationStepHistoryEntry[] = [
          ...state.stepHistory,
          { nodeId, equationKey: node.equationKey, opTag: chosen.opTag },
        ];
        const nextNodeId = chosen.nextNodeId;
        const effects: PreAlgebraEffect[] = [];

        if (chosen.ghost) {
          if (chosen.ghost.type === 'split-groups') {
            effects.push({
              type: 'TriggerScaleAction',
              action: { kind: 'split-groups', groups: chosen.ghost.groups },
            });
          } else {
            effects.push({
              type: 'TriggerScaleAction',
              action: { kind: 'lift-off', ghost: chosen.ghost, rebound: true },
            });
          }
        } else if (puzzle.visualMode === 'signed-zero-pair') {
          const nextNode = puzzle.nodes[nextNodeId];
          const pairs = nextNode?.left?.cancelledPairs ?? 0;
          if (pairs > 0) {
            effects.push({
              type: 'TriggerScaleAction',
              action: { kind: 'zero-pair-cancel', count: pairs },
            });
          }
        } else if (puzzle.visualMode === 'pan-balance' || puzzle.visualMode === 'linked-pan') {
          effects.push({ type: 'TriggerScaleAction', action: { kind: 'level-lock' } });
        }

        if (nextNodeId === puzzle.targetNodeId) {
          const nextSubmissions = state.currentPuzzleSubmissions + 1;
          const firstTryCorrect =
            state.currentPuzzleFirstTryCorrect === null ? true : state.currentPuzzleFirstTryCorrect;
          const nextVfxCount = state.vfxTriggerCount + 1;
          const feedback: PreAlgebraFeedback = {
            outcome: 'correct',
            isRetry: false,
            revealProof: true,
            allowTryAgainOnReveal: false,
            title: puzzle.hit.title,
            body: puzzle.hit.body,
            diagnosticCode: null,
            missDetail: null,
          };
          const attemptRecord: PreAlgebraAttemptRecord = {
            puzzleId: puzzle.id,
            kind: puzzle.kind,
            firstTryCorrect,
            attemptsOnPuzzle: nextSubmissions,
            solved: true,
            diagnosticCode: state.currentPuzzleFirstDiagnostic,
          };
          effects.push({ type: 'TriggerBurstVfx', triggerCount: nextVfxCount });

          return [
            {
              ...state,
              phase: 'feedback',
              currentStepNodeId: nextNodeId,
              selectedStepActionId: null,
              stepHistory: nextHistory,
              lastScaleGhost: chosen.ghost ?? null,
              feedback,
              attempts: upsertAttemptRecord(state.attempts, attemptRecord),
              currentPuzzleFirstTryCorrect: firstTryCorrect,
              currentPuzzleSubmissions: nextSubmissions,
              vfxTriggerCount: nextVfxCount,
            },
            effects,
          ];
        }

        return [
          {
            ...state,
            currentStepNodeId: nextNodeId,
            selectedStepActionId: null,
            stepHistory: nextHistory,
            lastScaleGhost: chosen.ghost ?? null,
          },
          effects,
        ];
      }

      // Invalid step chosen: Attempt-1 non-spoiling Try Again vs Attempt-2 canonical DAG reveal.
      const nextSubmissions = state.currentPuzzleSubmissions + 1;
      const classifiedDiagnostic = classifyPreAlgebraAttempt({
        puzzle,
        isCorrect: false,
        chosenStepAction: chosen,
      });
      const firstTryCorrect =
        state.currentPuzzleFirstTryCorrect === null ? false : state.currentPuzzleFirstTryCorrect;
      const firstDiagnostic =
        state.currentPuzzleFirstDiagnostic === null
          ? classifiedDiagnostic
          : state.currentPuzzleFirstDiagnostic;

      if (state.puzzleAttempt === 1) {
        const retryFeedback: PreAlgebraFeedback = {
          outcome: 'retry',
          isRetry: true,
          revealProof: false,
          allowTryAgainOnReveal: false,
          title: chosen.miss.title,
          body: chosen.miss.body,
          diagnosticCode: classifiedDiagnostic,
          missDetail: 'wrong-step',
        };
        return [
          {
            ...state,
            phase: 'feedback',
            lastScaleGhost: null,
            feedback: retryFeedback,
            currentPuzzleFirstTryCorrect: firstTryCorrect,
            currentPuzzleFirstDiagnostic: firstDiagnostic,
            currentPuzzleSubmissions: nextSubmissions,
          },
          EMPTY_EFFECTS,
        ];
      }

      const settledDiagnostic = classifiedDiagnostic ?? firstDiagnostic;
      const canonicalHistory = buildCanonicalStepHistory(puzzle);
      const revealFeedback: PreAlgebraFeedback = {
        outcome: 'reveal-miss',
        isRetry: false,
        revealProof: true,
        allowTryAgainOnReveal: true,
        title: puzzle.missReveal.title,
        body: puzzle.missReveal.body,
        diagnosticCode: settledDiagnostic,
        missDetail: 'wrong-step',
      };
      const attemptRecord: PreAlgebraAttemptRecord = {
        puzzleId: puzzle.id,
        kind: puzzle.kind,
        firstTryCorrect,
        attemptsOnPuzzle: nextSubmissions,
        solved: false,
        diagnosticCode: settledDiagnostic,
      };

      return [
        {
          ...state,
          phase: 'feedback',
          currentStepNodeId: puzzle.targetNodeId,
          selectedStepActionId: null,
          stepHistory: canonicalHistory,
          lastScaleGhost: null,
          feedback: revealFeedback,
          attempts: upsertAttemptRecord(state.attempts, attemptRecord),
          currentPuzzleFirstTryCorrect: firstTryCorrect,
          currentPuzzleFirstDiagnostic: firstDiagnostic,
          currentPuzzleSubmissions: nextSubmissions,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'ResetPuzzle': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (isWorkspaceAtDefaults(state, puzzle)) {
        return [state, EMPTY_EFFECTS];
      }
      return [
        {
          ...state,
          ...getWorkspaceDefaultsForPuzzle(puzzle),
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'SubmitAnswer': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);
      if (puzzle.kind === 'equation-stepper' || !canSubmitPreAlgebraAnswer(state)) {
        return [state, EMPTY_EFFECTS];
      }

      const nextSubmissions = state.currentPuzzleSubmissions + 1;
      const evaluation = evaluateNonStepperSubmission(state, puzzle, nextSubmissions);
      const classifiedDiagnostic = classifyPreAlgebraAttempt({
        puzzle,
        isCorrect: evaluation.isCorrect,
        selectedChoice: state.selectedChoice,
        xTileCount: state.xTileCount,
        oneTileCount: state.oneTileCount,
        selectedConstraintCoeff: state.selectedConstraintCoeff,
        selectedConstraintConst: state.selectedConstraintConst,
        selectedMultiIds: state.selectedMultiIds,
        areaLeftPick: state.areaLeftPick,
        areaRightPick: state.areaRightPick,
      });

      const firstTryCorrect =
        state.currentPuzzleFirstTryCorrect === null
          ? evaluation.isCorrect
          : state.currentPuzzleFirstTryCorrect;
      const firstDiagnostic =
        state.currentPuzzleFirstDiagnostic === null && !evaluation.isCorrect
          ? classifiedDiagnostic
          : state.currentPuzzleFirstDiagnostic;

      const isBinary = isBinaryCounterexamplePuzzle(puzzle);
      const isAttempt1NonBinaryMiss =
        !evaluation.isCorrect && !isBinary && state.puzzleAttempt === 1;

      if (isAttempt1NonBinaryMiss) {
        const retryFeedback: PreAlgebraFeedback = {
          outcome: 'retry',
          isRetry: true,
          revealProof: false,
          allowTryAgainOnReveal: false,
          title: evaluation.title,
          body: evaluation.body,
          diagnosticCode: classifiedDiagnostic,
          missDetail: evaluation.missDetail,
        };
        return [
          {
            ...state,
            phase: 'feedback',
            feedback: retryFeedback,
            currentPuzzleFirstTryCorrect: firstTryCorrect,
            currentPuzzleFirstDiagnostic: firstDiagnostic,
            currentPuzzleSubmissions: nextSubmissions,
          },
          EMPTY_EFFECTS,
        ];
      }

      const settledDiagnostic = evaluation.isCorrect
        ? firstDiagnostic
        : (classifiedDiagnostic ?? firstDiagnostic);
      const feedback: PreAlgebraFeedback = evaluation.isCorrect
        ? {
            outcome: 'correct',
            isRetry: false,
            revealProof: true,
            allowTryAgainOnReveal: false,
            title: evaluation.title,
            body: evaluation.body,
            diagnosticCode: null,
            missDetail: null,
          }
        : {
            outcome: 'reveal-miss',
            isRetry: false,
            revealProof: true,
            allowTryAgainOnReveal: true,
            title: evaluation.title,
            body: evaluation.body,
            diagnosticCode: settledDiagnostic,
            missDetail: evaluation.missDetail,
          };

      const attemptRecord: PreAlgebraAttemptRecord = {
        puzzleId: puzzle.id,
        kind: puzzle.kind,
        firstTryCorrect,
        attemptsOnPuzzle: nextSubmissions,
        solved: evaluation.isCorrect,
        diagnosticCode: settledDiagnostic,
      };
      const nextAttempts = upsertAttemptRecord(state.attempts, attemptRecord);
      const effects: PreAlgebraEffect[] = [];
      if (evaluation.scaleEffect) {
        effects.push({ type: 'TriggerScaleAction', action: evaluation.scaleEffect });
      }

      if (evaluation.isCorrect) {
        const nextVfxCount = state.vfxTriggerCount + 1;
        effects.push({ type: 'TriggerBurstVfx', triggerCount: nextVfxCount });
        return [
          {
            ...state,
            ...evaluation.statePatch,
            phase: 'feedback',
            feedback,
            attempts: nextAttempts,
            currentPuzzleFirstTryCorrect: firstTryCorrect,
            currentPuzzleFirstDiagnostic: firstDiagnostic,
            currentPuzzleSubmissions: nextSubmissions,
            vfxTriggerCount: nextVfxCount,
          },
          effects,
        ];
      }

      return [
        {
          ...state,
          ...evaluation.statePatch,
          phase: 'feedback',
          feedback,
          attempts: nextAttempts,
          currentPuzzleFirstTryCorrect: firstTryCorrect,
          currentPuzzleFirstDiagnostic: firstDiagnostic,
          currentPuzzleSubmissions: nextSubmissions,
        },
        effects.length > 0 ? effects : EMPTY_EFFECTS,
      ];
    }

    case 'RetryPuzzle': {
      if (
        state.phase !== 'feedback' ||
        state.feedback === null ||
        (!state.feedback.isRetry && !state.feedback.allowTryAgainOnReveal)
      ) {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentPreAlgebraPuzzle(state);

      if (state.feedback.revealProof) {
        return [
          {
            ...state,
            phase: 'active',
            puzzleAttempt: state.puzzleAttempt + 1,
            ...getWorkspaceDefaultsForPuzzle(puzzle),
            feedback: null,
          },
          EMPTY_EFFECTS,
        ];
      }

      return [
        {
          ...state,
          phase: 'active',
          puzzleAttempt: state.puzzleAttempt + 1,
          selectedChoice: isChoicePuzzle(puzzle) ? null : state.selectedChoice,
          selectedStepActionId:
            puzzle.kind === 'equation-stepper' ? null : state.selectedStepActionId,
          activeAreaRegion: puzzle.kind === 'area-canvas' ? 'left' : state.activeAreaRegion,
          lastScaleGhost: null,
          feedback: null,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'AdvancePuzzle': {
      if (state.phase !== 'feedback' || state.feedback === null || state.feedback.isRetry) {
        return [state, EMPTY_EFFECTS];
      }
      const currentKey = resolvePreAlgebraExampleKey(getCurrentPreAlgebraPuzzle(state));
      const nextSeen = recordSeenExampleFormat(state.seenExampleFormats, currentKey);
      const nextIndex = state.puzzleIndex + 1;
      if (nextIndex >= state.spec.puzzles.length) {
        const tier = computePreAlgebraCompletionTier(state.attempts, state.spec.puzzles.length);
        const celebrateStars = tier === 'strong';
        const nextVfxCount = celebrateStars ? state.vfxTriggerCount + 1 : state.vfxTriggerCount;
        const effects: readonly PreAlgebraEffect[] = celebrateStars
          ? [
              {
                type: 'TriggerCompletionStars',
                poolIndex: (state.sessionNumber - 1 + nextVfxCount) % PRECOMPUTED_STAR_POOL_SIZE,
              },
            ]
          : EMPTY_EFFECTS;

        return [
          {
            ...state,
            phase: 'complete',
            seenExampleFormats: nextSeen,
            feedback: null,
            vfxTriggerCount: nextVfxCount,
            completionTier: tier,
          },
          effects,
        ];
      }

      const nextPuzzle = state.spec.puzzles[nextIndex];
      const nextKey = resolvePreAlgebraExampleKey(nextPuzzle);
      const shouldOpenExample = state.sessionNumber === 1 && !nextSeen.includes(nextKey);
      return [
        {
          ...state,
          puzzleIndex: nextIndex,
          puzzleAttempt: 1,
          phase: shouldOpenExample ? 'example' : 'active',
          seenExampleFormats: nextSeen,
          exampleOrigin: 'first-visit',
          exampleStep: 1,
          ...getWorkspaceDefaultsForPuzzle(nextPuzzle),
          feedback: null,
          currentPuzzleFirstTryCorrect: null,
          currentPuzzleFirstDiagnostic: null,
          currentPuzzleSubmissions: 0,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'RestartLesson': {
      const restarted = initPreAlgebra(state.spec, { sessionNumber: state.sessionNumber + 1 });
      return [restarted, EMPTY_EFFECTS];
    }

    default:
      return assertNever(msg, 'message');
  }
}

/**
 * Pure anti-spoiler visual view-state selector.
 *
 * Enforces every pre-commit and Attempt-1 non-spoiling visibility invariant purely
 * in the domain layer so UI views never leak shutter contents, unclamped scale tilt,
 * evaluated constraint totals, individual area errors, or individual multi-select errors.
 */
export function getPreAlgebraVisualState(state: PreAlgebraState): PreAlgebraVisualState {
  const puzzle = getCurrentPreAlgebraPuzzle(state);

  if (state.phase === 'example') {
    const copy = getPreAlgebraExampleCopy(puzzle);
    const step = state.exampleStep;
    let kinematics = null;
    let leftPanLayout = null;
    let rightPanLayout = null;
    let signedZeroPairGeometry = null;

    if (copy.format === 'balance-predict') {
      kinematics = computeRobervalKinematics(0, { clamped: step === 1 });
      leftPanLayout = computePanTokenLayout({
        kind: 'blocks',
        items: [4, 3],
        panCenter: kinematics.leftPanCenter,
      });
      rightPanLayout = computePanTokenLayout({
        kind: 'blocks',
        items: step === 1 ? ['?', 1] : [6, 1],
        panCenter: kinematics.rightPanCenter,
      });
    } else if (copy.format === 'stepper-pan') {
      kinematics = computeRobervalKinematics(0, { clamped: false });
      leftPanLayout = computePanTokenLayout({
        kind: 'terms',
        x: 1,
        ones: step === 1 ? 2 : 0,
        panCenter: kinematics.leftPanCenter,
      });
      rightPanLayout = computePanTokenLayout({
        kind: 'terms',
        x: 0,
        ones: step === 1 ? 6 : 4,
        panCenter: kinematics.rightPanCenter,
      });
    } else if (copy.format === 'stepper-signed') {
      signedZeroPairGeometry = computeSignedZeroPairGeometry({
        leftXPos: 1,
        leftOnes: step === 1 ? -2 : 0,
        rightOnes: step === 1 ? 4 : 6,
        cancelledOnePairs: step === 2 ? 2 : 0,
      });
    } else if (copy.showZeroPairNote) {
      signedZeroPairGeometry = computeSignedZeroPairGeometry({
        leftXPos: 3,
        leftXNeg: 1,
        leftOnes: 1,
        cancelledXPairs: step === 2 ? 1 : 0,
      });
    }

    return {
      kind: 'example',
      format: copy.format,
      exampleKey: copy.exampleKey,
      origin: state.exampleOrigin,
      step,
      copy,
      showZeroPairNote: copy.showZeroPairNote,
      kinematics,
      leftPanLayout,
      rightPanLayout,
      signedZeroPairGeometry,
      hideActiveHelperCaption: false,
    };
  }

  const isCommitted = state.phase === 'feedback';
  const isCorrect = isCommitted && state.feedback?.outcome === 'correct';
  const isRetryMiss = isCommitted && state.feedback?.isRetry === true;
  const revealProof = isCommitted && state.feedback?.revealProof === true;
  const hideActiveHelperCaption = isCommitted;

  switch (puzzle.kind) {
    case 'rule-machine-eval': {
      const proofBars = revealProof
        ? Array.from({ length: puzzle.copies }, (_, idx) => ({
            index: idx,
            label: `x = ${puzzle.xValue}`,
          }))
        : [];
      return {
        kind: 'rule-machine-eval',
        revealProof,
        outputShutterClosed: !revealProof,
        bayShutterClosed: !revealProof,
        showProofBars: revealProof,
        proofBars,
        proofPill: revealProof ? puzzle.proofPill : null,
        proofKey: revealProof ? puzzle.proofKey : null,
        hideActiveHelperCaption,
      };
    }

    case 'broken-claim': {
      let kinematics = null;
      let leftPanLayout = null;
      let rightPanLayout = null;
      let visibleRowCount = 0;

      if (puzzle.claimVariant === 'table-compare') {
        visibleRowCount = revealProof ? puzzle.proofRows.length : 1;
      } else if (puzzle.claimVariant === 'scale-tip') {
        const angleDeg = revealProof ? clampBalanceTilt(puzzle.panTiltDelta) : 0;
        kinematics = computeRobervalKinematics(angleDeg, { clamped: !revealProof });
        const leftLoad = revealProof ? puzzle.leftAfter : puzzle.leftStart;
        leftPanLayout = computePanTokenLayout({
          kind: 'terms',
          x: leftLoad.x,
          ones: leftLoad.ones,
          panCenter: kinematics.leftPanCenter,
        });
        rightPanLayout = computePanTokenLayout({
          kind: 'terms',
          x: puzzle.rightPan.x,
          ones: puzzle.rightPan.ones,
          panCenter: kinematics.rightPanCenter,
        });
      }

      return {
        kind: 'broken-claim',
        claimVariant: puzzle.claimVariant,
        revealProof,
        showCounterexample: revealProof,
        visibleRowCount,
        kinematics,
        leftPanLayout,
        rightPanLayout,
        hideActiveHelperCaption,
      };
    }

    case 'rule-machine-probe': {
      const activeInput = state.activeProbeInput ?? puzzle.initialProbe.input;
      const activeRow = puzzle.probes.find((pr) => pr.input === activeInput) ?? puzzle.probes[0];
      const nextUntested =
        puzzle.probes.find((pr) => !state.testedProbeInputs.includes(pr.input))?.input ?? null;
      const visibleLogRows = puzzle.probes.map((pr) => ({
        ...pr,
        logged: revealProof || state.testedProbeInputs.includes(pr.input),
      }));

      return {
        kind: 'rule-machine-probe',
        revealProof,
        chamberShutterClosed: !revealProof,
        revealedRuleKey: revealProof ? puzzle.correctExprKey : null,
        activeProbeInput: activeRow.input,
        activeProbeOutput: activeRow.output,
        testedInputs: state.testedProbeInputs,
        nextUntestedInput: isCommitted ? null : nextUntested,
        visibleLogRows,
        hideActiveHelperCaption,
      };
    }

    case 'rule-machine-build': {
      return {
        kind: 'rule-machine-build',
        revealProof,
        xCount: state.xTileCount,
        oneCount: state.oneTileCount,
        builtExprKey: formatLinearExprKey(state.xTileCount, state.oneTileCount),
        rackGeometry: computeTileRackGeometry({
          xCount: state.xTileCount,
          oneCount: state.oneTileCount,
          compact: false,
        }),
        hideActiveHelperCaption,
      };
    }

    case 'rule-machine-constrain': {
      const activeSlot: 'a' | 'b' | null = isCommitted
        ? null
        : state.selectedConstraintCoeff === null
          ? 'a'
          : state.selectedConstraintConst === null
            ? 'b'
            : null;
      const hasBoth =
        state.selectedConstraintCoeff !== null && state.selectedConstraintConst !== null;
      const evaluatedTotal =
        revealProof && hasBoth
          ? state.selectedConstraintCoeff * puzzle.xValue + state.selectedConstraintConst
          : null;
      const builtExprKey = hasBoth
        ? formatLinearExprKey(state.selectedConstraintCoeff, state.selectedConstraintConst)
        : null;
      const substitutionCheckKey =
        revealProof && hasBoth && evaluatedTotal !== null
          ? formatSubstitutionCheckKey(
              state.selectedConstraintCoeff,
              puzzle.xValue,
              state.selectedConstraintConst,
              evaluatedTotal,
            )
          : null;

      return {
        kind: 'rule-machine-constrain',
        revealProof,
        showEvaluatedOutput: revealProof,
        selectedCoeff: state.selectedConstraintCoeff,
        selectedConst: state.selectedConstraintConst,
        activeSlot,
        lockedCoeffs: puzzle.lockedCoeffs,
        evaluatedTotal,
        builtExprKey,
        substitutionCheckKey,
        hideActiveHelperCaption,
      };
    }

    case 'multi-select-equiv': {
      return {
        kind: 'multi-select-equiv',
        revealProof,
        showProofRows: revealProof,
        selectedIds: state.selectedMultiIds,
        amberCardIds: isRetryMiss ? state.selectedMultiIds : [],
        proofRows: revealProof ? puzzle.options : [],
        hideActiveHelperCaption,
      };
    }

    case 'tile-canvas-choice': {
      return {
        kind: 'tile-canvas-choice',
        revealProof,
        showGroupedLanes: revealProof,
        scatteredGroups: puzzle.scatteredGroups,
        groupedRackGeometry: revealProof
          ? computeTileRackGeometry({
              xCount: puzzle.groupedX,
              oneCount: puzzle.groupedOnes,
              compact: false,
            })
          : null,
        hideActiveHelperCaption,
      };
    }

    case 'area-canvas': {
      return {
        kind: 'area-canvas',
        revealProof,
        activeRegion: state.activeAreaRegion,
        leftPick: state.areaLeftPick,
        rightPick: state.areaRightPick,
        areaGeometry: computeAreaCanvasGeometry({
          isNegativeFactor: puzzle.isNegativeFactor,
          factorKey: puzzle.factorKey,
          leftHeaderKey: puzzle.leftHeaderKey,
          rightHeaderKey: puzzle.rightHeaderKey,
          activeRegion: state.activeAreaRegion,
          leftPick: state.areaLeftPick,
          rightPick: state.areaRightPick,
          isLocked: isCommitted,
          isAttempt1Miss: isRetryMiss,
          revealProof,
          rows: puzzle.isNegativeFactor ? undefined : puzzle.rows,
          onesPerRow: puzzle.isNegativeFactor ? undefined : puzzle.onesPerRow,
        }),
        hideActiveHelperCaption,
      };
    }

    case 'tile-canvas-build': {
      return {
        kind: 'tile-canvas-build',
        revealProof,
        xCount: state.xTileCount,
        oneCount: state.oneTileCount,
        builtExprKey: formatLinearExprKey(state.xTileCount, state.oneTileCount),
        zeroPairCancelled: state.zeroPairCancelled,
        zeroPairGeometry: computeSignedZeroPairGeometry({
          leftXPos: puzzle.referenceTray.xPos,
          leftXNeg: puzzle.referenceTray.xNeg,
          leftOnes: puzzle.referenceTray.onePos,
          cancelledXPairs: state.zeroPairCancelled ? puzzle.referenceTray.xNeg : 0,
        }),
        rackGeometry: computeTileRackGeometry({
          xCount: state.xTileCount,
          oneCount: state.oneTileCount,
          compact: true,
        }),
        hideActiveHelperCaption,
      };
    }

    case 'balance-predict': {
      if (puzzle.veiled) {
        const isRevealMiss = revealProof && !isCorrect;
        const chosenNum = Number(state.selectedChoice);
        const safeChosen = Number.isFinite(chosenNum) ? chosenNum : puzzle.leftTotal;
        const angleDeg = isRevealMiss
          ? clampBalanceTilt(safeChosen + puzzle.rightKnown - puzzle.leftTotal)
          : 0;
        const clamped = !revealProof;
        const kinematics = computeRobervalKinematics(angleDeg, { clamped });
        const rightItems: readonly (number | '?')[] = !revealProof
          ? ['?', puzzle.rightKnown]
          : isRevealMiss
            ? [safeChosen, puzzle.rightKnown]
            : [Number(puzzle.correctValue), puzzle.rightKnown];

        return {
          kind: 'balance-predict',
          veiled: true,
          revealProof,
          clamped,
          angleDeg: kinematics.angleDeg,
          showResolvedProof: revealProof,
          kinematics,
          leftPanLayout: computePanTokenLayout({
            kind: 'blocks',
            items: puzzle.leftBlocks,
            panCenter: kinematics.leftPanCenter,
          }),
          rightPanLayout: computePanTokenLayout({
            kind: 'blocks',
            items: rightItems,
            panCenter: kinematics.rightPanCenter,
          }),
          hideActiveHelperCaption,
        };
      }

      const kinematics = computeRobervalKinematics(0, { clamped: false });
      const leftLoad = revealProof ? (puzzle.resolvedLeft ?? { x: 1, ones: 0 }) : puzzle.left;
      const rightLoad = revealProof
        ? (puzzle.resolvedRight ?? { x: 0, ones: Number(puzzle.correctValue) || 0 })
        : puzzle.right;

      return {
        kind: 'balance-predict',
        veiled: false,
        revealProof,
        clamped: false,
        angleDeg: 0,
        showResolvedProof: revealProof,
        kinematics,
        leftPanLayout: computePanTokenLayout({
          kind: 'terms',
          x: leftLoad.x,
          ones: leftLoad.ones,
          panCenter: kinematics.leftPanCenter,
        }),
        rightPanLayout: computePanTokenLayout({
          kind: 'terms',
          x: rightLoad.x,
          ones: rightLoad.ones,
          panCenter: kinematics.rightPanCenter,
        }),
        hideActiveHelperCaption,
      };
    }

    case 'equation-stepper': {
      const currentNodeId = state.currentStepNodeId ?? puzzle.startNodeId;
      const node = puzzle.nodes[currentNodeId];
      const isSolvedNode = currentNodeId === puzzle.targetNodeId;

      let armedPreviewText: string | null = null;
      if (!isCommitted && !isSolvedNode && state.selectedStepActionId) {
        const selectedAct = node.actions.find((act) => act.id === state.selectedStepActionId);
        if (selectedAct) {
          armedPreviewText = selectedAct.previewTag;
        }
      }

      let kinematics = null;
      let leftPanLayout = null;
      let rightPanLayout = null;
      let signedZeroPairGeometry = null;

      if (puzzle.visualMode === 'pan-balance' || puzzle.visualMode === 'linked-pan') {
        kinematics = computeRobervalKinematics(0, { clamped: false });
        let leftInput: PanLayoutInput;
        let rightInput: PanLayoutInput;

        if (node.groups && node.groupContents) {
          leftInput = {
            kind: 'crates',
            rows: node.groups,
            xPerRow: node.groupContents.x,
            onesPerRow: node.groupContents.ones,
            keepRows: node.groups,
            panCenter: kinematics.leftPanCenter,
          };
          rightInput = {
            kind: 'terms',
            x: node.right?.x ?? 0,
            ones: node.right?.ones ?? 0,
            alignGroups: node.right?.alignGroups ?? node.groups,
            panCenter: kinematics.rightPanCenter,
          };
        } else if (puzzle.splitGroups) {
          const rows = puzzle.splitGroups;
          const keepRows = node.splitHighlight ? 1 : rows;
          leftInput = {
            kind: 'equal-groups',
            rows,
            xPerRow: 1,
            onesPerRow: 0,
            keepRows,
            panCenter: kinematics.leftPanCenter,
          };
          const rightPerRow =
            node.splitHighlight && node.right
              ? node.right.ones
              : Math.max(1, Math.trunc((node.right?.ones ?? rows) / rows));
          rightInput = {
            kind: 'equal-groups',
            rows,
            xPerRow: 0,
            onesPerRow: rightPerRow,
            keepRows,
            panCenter: kinematics.rightPanCenter,
          };
        } else {
          leftInput = {
            kind: 'terms',
            x: node.left?.x ?? 0,
            ones: node.left?.ones ?? 0,
            alignGroups: node.left?.alignGroups,
            panCenter: kinematics.leftPanCenter,
          };
          rightInput = {
            kind: 'terms',
            x: node.right?.x ?? 0,
            ones: node.right?.ones ?? 0,
            alignGroups: node.right?.alignGroups,
            panCenter: kinematics.rightPanCenter,
          };
        }

        leftPanLayout = computePanTokenLayout(leftInput);
        rightPanLayout = computePanTokenLayout(rightInput);
      } else if (puzzle.visualMode === 'signed-zero-pair') {
        signedZeroPairGeometry = computeSignedZeroPairGeometry({
          leftXPos: node.left?.x ?? 0,
          leftOnes: node.left?.ones ?? 0,
          rightOnes: node.right?.ones ?? 0,
          cancelledOnePairs: node.left?.cancelledPairs ?? 0,
        });
      }

      return {
        kind: 'equation-stepper',
        visualMode: puzzle.visualMode,
        revealProof,
        currentNodeId,
        currentEquationKey: node.equationKey,
        isSolvedNode,
        stepHistory: state.stepHistory,
        selectedActionId: state.selectedStepActionId,
        armedPreviewText,
        showSubstitutionProof: isSolvedNode,
        substitutionKey: isSolvedNode ? puzzle.substitutionKey : null,
        activeGhost: state.lastScaleGhost,
        kinematics,
        leftPanLayout,
        rightPanLayout,
        signedZeroPairGeometry,
        hideActiveHelperCaption: isCommitted || isSolvedNode,
      };
    }

    default:
      return assertNever(puzzle, 'puzzle');
  }
}
