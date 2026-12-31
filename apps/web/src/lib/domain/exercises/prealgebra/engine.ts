/**
 * Pure Elm-inspired MVU state machine for Stage 3 Pre-Algebra interactive lessons.
 *
 * - Strictly zero Svelte, DOM, Worker, Node, or notation runtime imports.
 * - Exhaustive discriminated unions with compile-time `assertNever` verification.
 * - Supports pre-lesson visual intro cards with automatic skip on repeat runs,
 *   worked-example modals that close cleanly on phase/puzzle transitions,
 *   finite-DAG multi-step equation solving with multiple valid paths,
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
 * Opens on `phase: 'intro'` when `sessionNumber === 1 && spec.intro !== undefined`,
 * and automatically skips straight to `phase: 'active'` on repeat sessions (`sessionNumber > 1`).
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
  const openIntro = sessionNumber === 1 && spec.intro !== undefined;

  return {
    spec,
    sessionNumber,
    puzzleIndex: 0,
    puzzleAttempt: 1,
    phase: openIntro ? 'intro' : 'active',
    introDemoActive: false,
    exampleOpen: false,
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
    case 'StartPractice': {
      if (state.phase !== 'intro') {
        return [state, EMPTY_EFFECTS];
      }
      return [
        {
          ...state,
          phase: 'active',
          introDemoActive: false,
          exampleOpen: false,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'ToggleIntroDemo': {
      if (state.phase !== 'intro' || !state.spec.intro) {
        return [state, EMPTY_EFFECTS];
      }
      const intro = state.spec.intro;
      if (intro.variant !== 'rule-machine' && intro.variant !== 'balance-scale') {
        return [state, EMPTY_EFFECTS];
      }
      const nextActive = !state.introDemoActive;
      const effects: readonly PreAlgebraEffect[] =
        intro.variant === 'balance-scale'
          ? [
              {
                type: 'TriggerScaleAction',
                action: nextActive
                  ? {
                      kind: 'lift-off',
                      ghost: {
                        type: 'remove-ones',
                        count: Math.max(1, intro.startLeft.ones - intro.afterLeft.ones),
                        side: 'both',
                      },
                      rebound: true,
                    }
                  : { kind: 'level-lock' },
              },
            ]
          : EMPTY_EFFECTS;

      return [{ ...state, introDemoActive: nextActive }, effects];
    }

    case 'OpenExample': {
      if ((state.phase !== 'active' && state.phase !== 'feedback') || state.exampleOpen) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, exampleOpen: true }, EMPTY_EFFECTS];
    }

    case 'CloseExample': {
      if (!state.exampleOpen) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, exampleOpen: false }, EMPTY_EFFECTS];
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
              exampleOpen: false,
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
            exampleOpen: false,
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
            exampleOpen: false,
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
          exampleOpen: false,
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
            exampleOpen: false,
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
            exampleOpen: false,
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
          exampleOpen: false,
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
            exampleOpen: false,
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
          exampleOpen: false,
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
            exampleOpen: false,
            feedback: null,
            vfxTriggerCount: nextVfxCount,
            completionTier: tier,
          },
          effects,
        ];
      }

      const nextPuzzle = state.spec.puzzles[nextIndex];
      return [
        {
          ...state,
          puzzleIndex: nextIndex,
          puzzleAttempt: 1,
          phase: 'active',
          exampleOpen: false,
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
  if (state.phase === 'intro' && state.spec.intro) {
    const intro = state.spec.intro;
    switch (intro.variant) {
      case 'rule-machine': {
        const activeInputValue = state.introDemoActive
          ? intro.toggleInputs[1]
          : intro.toggleInputs[0];
        const activeOutputValue = intro.dummyCoeff * activeInputValue + intro.dummyConstant;
        return {
          kind: 'intro',
          intro,
          demoActive: state.introDemoActive,
          activeInputValue,
          activeOutputValue,
          kinematics: null,
          leftPanLayout: null,
          rightPanLayout: null,
          activeExample: null,
          hideActiveHelperCaption: false,
        };
      }

      case 'balance-scale': {
        const kinematics = computeRobervalKinematics(0, { clamped: false });
        const leftLoad = state.introDemoActive ? intro.afterLeft : intro.startLeft;
        const rightLoad = state.introDemoActive ? intro.afterRight : intro.startRight;
        return {
          kind: 'intro',
          intro,
          demoActive: state.introDemoActive,
          activeInputValue: null,
          activeOutputValue: null,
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
          activeExample: null,
          hideActiveHelperCaption: false,
        };
      }

      case 'tiles-and-area':
      case 'two-step-undoing':
        return {
          kind: 'intro',
          intro,
          demoActive: false,
          activeInputValue: null,
          activeOutputValue: null,
          kinematics: null,
          leftPanLayout: null,
          rightPanLayout: null,
          activeExample: null,
          hideActiveHelperCaption: false,
        };

      default:
        return assertNever(intro, 'intro variant');
    }
  }

  const puzzle = getCurrentPreAlgebraPuzzle(state);
  const isCommitted = state.phase === 'feedback';
  const isCorrect = isCommitted && state.feedback?.outcome === 'correct';
  const isRetryMiss = isCommitted && state.feedback?.isRetry === true;
  const revealProof = isCommitted && state.feedback?.revealProof === true;
  const activeExample = state.exampleOpen ? resolvePuzzleExampleSpec(puzzle) : null;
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
        activeExample,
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
        activeExample,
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
        activeExample,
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
        activeExample,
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
        activeExample,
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
        activeExample,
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
        activeExample,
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
        activeExample,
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
        activeExample,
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
          activeExample,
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
        activeExample,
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
        activeExample,
        hideActiveHelperCaption: isCommitted || isSolvedNode,
      };
    }

    default:
      return assertNever(puzzle, 'puzzle');
  }
}
