/**
 * Pure Elm-inspired MVU state machine for Stage 2 Fractions interactive lessons.
 *
 * - Strictly zero Svelte, DOM, Worker, Node, or KaTeX dependencies.
 * - Exhaustive discriminated unions with compile-time `assertNever` checking.
 * - Enforces anti-spoiler visual invariants, Attempt-1 non-spoiling retry vs
 *   Attempt-2+ reveal vs immediate binary counterexample reveal, and exact
 *   single-record per-puzzle attempt accounting.
 */

import { PRECOMPUTED_STAR_POOL_SIZE } from '#lib/domain/exercises/celebration-vfx.ts';
import {
  classifyFractionsAttempt,
  computeFractionsCompletionTier,
} from '#lib/domain/exercises/fractions/diagnostics.ts';
import {
  computeBrokenClaimGeometry,
  computeDuelProofGeometry,
  computeEqualBarGeometry,
  computeGapBracketGeometry,
  computeMultiSelectProofGeometry,
  computeNumberLineGeometry,
  computeOrderThreeProofGeometry,
  computeRefSplitOverlayFractions,
  computeTickMistakeGeometry,
  isNumberLineHit,
  roundNumberLineValue,
  roundPct,
  stepNumberLineValue,
} from '#lib/domain/exercises/fractions/geometry.ts';
import type {
  EquivBarPuzzleSpec,
  FractionsAttemptRecord,
  FractionsEffect,
  FractionsExampleCopy,
  FractionsFeedback,
  FractionsLessonSpec,
  FractionsMissDetail,
  FractionsMsg,
  FractionsPuzzleKind,
  FractionsPuzzleSpec,
  FractionsState,
  FractionsTransition,
  FractionsVisualState,
  OrderSlotIndex,
  OrderSlotsTuple,
} from '#lib/domain/exercises/fractions/types.ts';

const EMPTY_EFFECTS: readonly FractionsEffect[] = Object.freeze([]);
const EMPTY_SLOTS: OrderSlotsTuple = Object.freeze([null, null, null] as const);

const FRACTIONS_EXAMPLE_COPY: Readonly<Record<FractionsPuzzleKind, FractionsExampleCopy>> =
  Object.freeze({
    'veiled-compare': Object.freeze({
      step1Caption: '1/2 vs 1/6: more cuts make each piece smaller.',
      step1CtaLabel: 'Reveal Both Bars',
      step2Caption: '1/2 is wider than 1/6 because 2 cuts are larger than 6 cuts.',
    }),
    'broken-claim': Object.freeze({
      step1Caption: 'Check whether all 3 pieces are the exact same size.',
      step1CtaLabel: 'Compare to Equal Thirds',
      step2Caption: 'Unequal pieces do not make thirds, even with 3 pieces.',
    }),
    'mystery-bar': Object.freeze({
      step1Caption: 'Pick a cut size below, then tap pieces to match the top bar.',
      step1CtaLabel: 'Shade 2 Fourths',
      step2Caption: '2/4 matches the hidden 1/2 bar edge to edge.',
    }),
    'open-constraint': Object.freeze({
      step1Caption: 'Pick a cut size and shade 1 piece between 1/5 and 1/2.',
      step1CtaLabel: 'Try 1 Third',
      step2Caption: '1/3 sits neatly between 1/5 and 1/2.',
    }),
    'tick-mistake': Object.freeze({
      step1Caption: 'Count the equal spaces between 0 and 1, not the tick marks.',
      step1CtaLabel: 'Count the Equal Spaces',
      step2Caption: '2 marks create 3 equal spaces, so the first mark is 1/3.',
    }),
    'number-line': Object.freeze({
      step1Caption: 'Tap or drag along the line to mark 1 of 3 equal jumps.',
      step1CtaLabel: 'Place 1/3 on the Line',
      step2Caption: 'Three equal jumps from 0 to 1 land 1/3 on the first jump.',
    }),
    'equiv-bar': Object.freeze({
      step1Caption: 'Pick a cut size below to split the bar into 4ths.',
      step1CtaLabel: 'Shade 2 Fourths',
      step2Caption: '2 fourths reach the exact same edge as 1/2.',
    }),
    'multi-select-equiv': Object.freeze({
      step1Caption: 'Tap every fraction card that covers the same length as 1/3.',
      step1CtaLabel: 'Compare All Bars',
      step2Caption: '2/6 and 3/9 line up with 1/3, while 2/5 is longer.',
    }),
    'duel-compare': Object.freeze({
      step1Caption: 'Compare each fraction to the 1/2 landmark first.',
      step1CtaLabel: 'Reveal Both Bars',
      step2Caption: '1/3 is less than 1/2 and 3/4 is greater than 1/2, so 3/4 is larger.',
    }),
    'order-three': Object.freeze({
      step1Caption: 'Place the three fraction tiles from smallest to largest.',
      step1CtaLabel: 'Check Bar Lengths',
      step2Caption: 'From smallest to largest: 1/6, then 1/4, then 1/2.',
    }),
  });

export function getFractionsExampleCopy(kind: FractionsPuzzleKind): FractionsExampleCopy {
  return FRACTIONS_EXAMPLE_COPY[kind];
}

function getUniquePuzzleKinds(spec: FractionsLessonSpec): readonly FractionsPuzzleKind[] {
  const seen = new Set<FractionsPuzzleKind>();
  const kinds: FractionsPuzzleKind[] = [];
  for (const puzzle of spec.puzzles) {
    if (!seen.has(puzzle.kind)) {
      seen.add(puzzle.kind);
      kinds.push(puzzle.kind);
    }
  }
  return kinds;
}

function addSeenExampleKind(
  seen: readonly FractionsPuzzleKind[],
  kind: FractionsPuzzleKind,
): readonly FractionsPuzzleKind[] {
  return seen.includes(kind) ? seen : [...seen, kind];
}

function assertNever(value: never): never {
  throw new Error(`Unhandled fractions message: ${JSON.stringify(value)}`);
}

export interface InitFractionsOptions {
  readonly sessionNumber?: number;
}

export function isBinaryCounterexamplePuzzle(puzzle: FractionsPuzzleSpec): boolean {
  return puzzle.kind === 'broken-claim' || puzzle.kind === 'tick-mistake';
}

export function isChoicePuzzle(puzzle: FractionsPuzzleSpec): boolean {
  return (
    puzzle.kind === 'veiled-compare' ||
    puzzle.kind === 'broken-claim' ||
    puzzle.kind === 'tick-mistake' ||
    puzzle.kind === 'duel-compare'
  );
}

export function isConstructiveBarPuzzle(puzzle: FractionsPuzzleSpec): boolean {
  return (
    puzzle.kind === 'mystery-bar' ||
    puzzle.kind === 'open-constraint' ||
    puzzle.kind === 'equiv-bar'
  );
}

export function getCurrentFractionsPuzzle(state: FractionsState): FractionsPuzzleSpec {
  return state.spec.puzzles[state.puzzleIndex];
}

export function getDefaultCutsForPuzzle(puzzle: FractionsPuzzleSpec): number {
  if (
    puzzle.kind === 'mystery-bar' ||
    puzzle.kind === 'open-constraint' ||
    puzzle.kind === 'equiv-bar'
  ) {
    const firstUnlocked = puzzle.cutOptions.find((cut) => !puzzle.lockedCuts.includes(cut));
    return firstUnlocked ?? 2;
  }
  return 2;
}

/**
 * Resolves the canonical equivalent proof fraction (cuts and shaded pieces) shown when an
 * equivalence bar puzzle auto-reveals its visual proof after a second missed attempt.
 */
export function getCanonicalEquivProof(puzzle: EquivBarPuzzleSpec): {
  readonly cuts: number;
  readonly shaded: number;
} {
  const unlocked = puzzle.cutOptions.filter((cut) => !puzzle.lockedCuts.includes(cut));
  if (puzzle.mode === 'exact-fourths') {
    return {
      cuts: puzzle.exactDen,
      shaded: (puzzle.refNum * puzzle.exactDen) / puzzle.refDen,
    };
  }
  if (puzzle.mode === 'forbidden-thirds' || puzzle.mode === 'forbidden-thirds-one') {
    const matchCut = unlocked.find((cut) => cut > puzzle.refDen && cut % puzzle.refDen === 0);
    if (matchCut !== undefined) {
      return {
        cuts: matchCut,
        shaded: (puzzle.refNum * matchCut) / puzzle.refDen,
      };
    }
  } else {
    const matchCut = unlocked.find(
      (cut) => cut < puzzle.refDen && (puzzle.refNum * cut) % puzzle.refDen === 0,
    );
    if (matchCut !== undefined) {
      return {
        cuts: matchCut,
        shaded: (puzzle.refNum * matchCut) / puzzle.refDen,
      };
    }
  }
  return { cuts: puzzle.refDen, shaded: puzzle.refNum };
}

export function canSubmitFractionsAnswer(state: FractionsState): boolean {
  if (state.phase !== 'active') {
    return false;
  }
  const puzzle = getCurrentFractionsPuzzle(state);
  switch (puzzle.kind) {
    case 'veiled-compare':
    case 'broken-claim':
    case 'tick-mistake':
    case 'duel-compare':
      return state.selectedChoice !== null;
    case 'mystery-bar':
    case 'open-constraint':
    case 'equiv-bar':
      return state.shaded >= 1;
    case 'number-line':
      return state.pinPlaced;
    case 'multi-select-equiv':
      return state.selectedMultiIds.length >= 1;
    case 'order-three':
      return (
        state.orderSlots[0] !== null && state.orderSlots[1] !== null && state.orderSlots[2] !== null
      );
  }
}

export function initFractions(
  spec: FractionsLessonSpec,
  options: InitFractionsOptions = {},
): FractionsState {
  if (!Array.isArray(spec.puzzles) || spec.puzzles.length === 0) {
    throw new Error('Cannot initialize fractions engine: spec must contain at least one puzzle.');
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
    seenExampleKinds: isFirstSession ? [] : getUniquePuzzleKinds(spec),
    exampleOrigin: 'first-visit',
    exampleStep: 1,
    selectedChoice: null,
    cuts: getDefaultCutsForPuzzle(firstPuzzle),
    shaded: 0,
    pinPlaced: false,
    pinValue: 0,
    selectedMultiIds: [],
    orderSlots: EMPTY_SLOTS,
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

interface EvaluationResult {
  readonly isCorrect: boolean;
  readonly title: string;
  readonly body: string;
  readonly missDetail: FractionsMissDetail | null;
}

function evaluatePuzzleSubmission(
  state: FractionsState,
  puzzle: FractionsPuzzleSpec,
  submissionNumber: number,
): EvaluationResult {
  switch (puzzle.kind) {
    case 'broken-claim':
    case 'tick-mistake': {
      const isCorrect = state.selectedChoice === puzzle.correctValue;
      const copy = isCorrect ? puzzle.hit : puzzle.miss;
      return {
        isCorrect,
        title: copy.title,
        body: copy.body,
        missDetail: isCorrect ? null : 'wrong-choice',
      };
    }

    case 'veiled-compare':
    case 'duel-compare': {
      const isCorrect = state.selectedChoice === puzzle.correctValue;
      const copy = isCorrect ? puzzle.hit : submissionNumber === 1 ? puzzle.miss1 : puzzle.miss2;
      return {
        isCorrect,
        title: copy.title,
        body: copy.body,
        missDetail: isCorrect ? null : 'wrong-choice',
      };
    }

    case 'mystery-bar': {
      const isCorrect = state.shaded * puzzle.targetDen === puzzle.targetNum * state.cuts;
      if (isCorrect) {
        if (state.cuts === puzzle.targetDen && state.shaded === puzzle.targetNum) {
          return {
            isCorrect: true,
            title: puzzle.hitExact.title,
            body: puzzle.hitExact.body,
            missDetail: null,
          };
        }
        return {
          isCorrect: true,
          title: puzzle.hitEquivalent.title,
          body: interpolateTemplate(puzzle.hitEquivalent.bodyTemplate, {
            shaded: state.shaded,
            cuts: state.cuts,
          }),
          missDetail: null,
        };
      }
      const isShort = state.shaded * puzzle.targetDen < puzzle.targetNum * state.cuts;
      const missDetail: FractionsMissDetail = isShort ? 'short' : 'long';
      if (submissionNumber >= 2) {
        const revealCopy = puzzle.missReveal ?? {
          title: `Target revealed: ${puzzle.targetNum}/${puzzle.targetDen}.`,
          body: `The target bar covers ${puzzle.targetNum}/${puzzle.targetDen} of the whole.`,
        };
        return {
          isCorrect: false,
          title: revealCopy.title,
          body: revealCopy.body,
          missDetail,
        };
      }
      const copy = isShort ? puzzle.missShort : puzzle.missLong;
      return {
        isCorrect: false,
        title: copy.title,
        body: copy.body,
        missDetail,
      };
    }

    case 'open-constraint': {
      const isUnit = state.shaded === 1;
      const strictlyAboveLower = state.cuts * puzzle.lowerNum < puzzle.lowerDen;
      const strictlyBelowUpper = puzzle.upperDen < state.cuts * puzzle.upperNum;
      if (isUnit && strictlyAboveLower && strictlyBelowUpper) {
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: interpolateTemplate(puzzle.hit.bodyTemplate, { cuts: state.cuts }),
          missDetail: null,
        };
      }
      const missDetail: FractionsMissDetail = !isUnit
        ? 'not-unit'
        : !strictlyBelowUpper
          ? 'too-big'
          : 'too-small';
      if (submissionNumber >= 2 && puzzle.missReveal) {
        return {
          isCorrect: false,
          title: puzzle.missReveal.title,
          body: puzzle.missReveal.body,
          missDetail,
        };
      }
      const copy = !isUnit
        ? puzzle.missNotUnit
        : !strictlyBelowUpper
          ? puzzle.missTooBig
          : puzzle.missTooSmall;
      return {
        isCorrect: false,
        title: copy.title,
        body: copy.body,
        missDetail,
      };
    }

    case 'number-line': {
      const isCorrect = isNumberLineHit(state.pinValue, puzzle.targetVal, puzzle.tolerance);
      if (isCorrect) {
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: puzzle.hit.body,
          missDetail: null,
        };
      }
      let missDetail: FractionsMissDetail;
      let attempt1Copy: { readonly title: string; readonly body: string };
      switch (puzzle.nlMode) {
        case 'half-warmup': {
          const isLeft = state.pinValue < 0.5;
          attempt1Copy = isLeft ? puzzle.missLeft : puzzle.missRight;
          missDetail = isLeft ? 'left-of-half' : 'right-of-half';
          break;
        }
        case 'three-fourths': {
          if (state.pinValue < 0.5) {
            attempt1Copy = puzzle.missBelowHalf;
            missDetail = 'below-half';
          } else if (state.pinValue < puzzle.targetVal) {
            attempt1Copy = puzzle.missBetweenHalfTarget;
            missDetail = 'between-half-target';
          } else {
            attempt1Copy = puzzle.missAboveTarget;
            missDetail = 'above-target';
          }
          break;
        }
        case 'two-fifths': {
          if (state.pinValue > 0.5) {
            attempt1Copy = puzzle.missAboveHalf;
            missDetail = 'above-half';
          } else if (state.pinValue > puzzle.targetVal) {
            attempt1Copy = puzzle.missCloseToHalf;
            missDetail = 'close-to-half';
          } else {
            attempt1Copy = puzzle.missTooFarLeft;
            missDetail = 'too-far-left';
          }
          break;
        }
        case 'five-fourths': {
          if (state.pinValue <= 1.0) {
            attempt1Copy = puzzle.missAtOrBelowOne;
            missDetail = 'at-or-below-one';
          } else if (state.pinValue < puzzle.targetVal) {
            attempt1Copy = puzzle.missJustPastOne;
            missDetail = 'just-past-one';
          } else {
            attempt1Copy = puzzle.missTooFarPastOne;
            missDetail = 'too-far-past-one';
          }
          break;
        }
        case 'three-halves': {
          if (state.pinValue <= 1.0) {
            attempt1Copy = puzzle.missAtOrBelowOne;
            missDetail = 'at-or-below-one';
          } else if (state.pinValue < puzzle.targetVal) {
            attempt1Copy = puzzle.missTooCloseOne;
            missDetail = 'too-close-one';
          } else {
            attempt1Copy = puzzle.missTooCloseTwo;
            missDetail = 'too-close-two';
          }
          break;
        }

        default:
          return assertNever(puzzle);
      }

      const resolvedCopy =
        submissionNumber >= 2 && puzzle.missReveal ? puzzle.missReveal : attempt1Copy;
      return {
        isCorrect: false,
        title: resolvedCopy.title,
        body: resolvedCopy.body,
        missDetail,
      };
    }

    case 'equiv-bar': {
      const isShort = state.shaded * puzzle.refDen < puzzle.refNum * state.cuts;
      const isEqual = state.shaded * puzzle.refDen === puzzle.refNum * state.cuts;

      const buildEquivRevealMiss = (missDetail: FractionsMissDetail): EvaluationResult => {
        if (puzzle.missReveal) {
          return {
            isCorrect: false,
            title: puzzle.missReveal.title,
            body: puzzle.missReveal.body,
            missDetail,
          };
        }
        const proof = getCanonicalEquivProof(puzzle);
        return {
          isCorrect: false,
          title: `Here is one equal match: ${proof.shaded}/${proof.cuts}.`,
          body: `${proof.shaded}/${proof.cuts} covers the exact same length as ${puzzle.refNum}/${puzzle.refDen}.`,
          missDetail,
        };
      };

      switch (puzzle.mode) {
        case 'exact-fourths': {
          if (state.cuts === puzzle.exactDen && isEqual) {
            return {
              isCorrect: true,
              title: puzzle.hit.title,
              body: puzzle.hit.body,
              missDetail: null,
            };
          }
          const missDetail: FractionsMissDetail =
            state.cuts !== puzzle.exactDen ? 'wrong-cuts' : isShort ? 'short' : 'long';
          if (submissionNumber >= 2) {
            return buildEquivRevealMiss(missDetail);
          }
          if (state.cuts !== puzzle.exactDen) {
            return {
              isCorrect: false,
              title: puzzle.missWrongCuts.title,
              body: puzzle.missWrongCuts.body,
              missDetail,
            };
          }
          return {
            isCorrect: false,
            title: puzzle.missShade.title,
            body: puzzle.missShade.body,
            missDetail,
          };
        }

        case 'forbidden-thirds':
        case 'forbidden-thirds-one': {
          if (
            state.cuts > puzzle.refDen &&
            state.cuts % puzzle.refDen === 0 &&
            !puzzle.lockedCuts.includes(state.cuts) &&
            state.shaded > 0 &&
            isEqual
          ) {
            return {
              isCorrect: true,
              title: puzzle.hit.title,
              body: interpolateTemplate(puzzle.hit.bodyTemplate, {
                mult: state.cuts / puzzle.refDen,
                shaded: state.shaded,
                cuts: state.cuts,
              }),
              missDetail: null,
            };
          }
          const missDetail: FractionsMissDetail = isShort ? 'short' : 'long';
          if (submissionNumber >= 2) {
            return buildEquivRevealMiss(missDetail);
          }
          const copy = isShort ? puzzle.missShort : puzzle.missLong;
          return {
            isCorrect: false,
            title: copy.title,
            body: copy.body,
            missDetail,
          };
        }

        case 'simplify-eighths':
        case 'simplify-sixths': {
          if (
            state.cuts < puzzle.refDen &&
            !puzzle.lockedCuts.includes(state.cuts) &&
            state.shaded > 0 &&
            isEqual
          ) {
            return {
              isCorrect: true,
              title: puzzle.hit.title,
              body: puzzle.hit.body,
              missDetail: null,
            };
          }
          const missDetail: FractionsMissDetail = isShort ? 'short' : 'long';
          if (submissionNumber >= 2) {
            return buildEquivRevealMiss(missDetail);
          }
          const copy = isShort ? puzzle.missShort : puzzle.missLong;
          return {
            isCorrect: false,
            title: copy.title,
            body: copy.body,
            missDetail,
          };
        }

        default:
          return assertNever(puzzle);
      }
    }

    case 'multi-select-equiv': {
      let hasWrong = false;
      let missingCount = 0;
      for (const opt of puzzle.options) {
        const picked = state.selectedMultiIds.includes(opt.id);
        if (picked && !opt.isHalf) {
          hasWrong = true;
        }
        if (!picked && opt.isHalf) {
          missingCount += 1;
        }
      }
      const isCorrect = !hasWrong && missingCount === 0;
      if (isCorrect) {
        return {
          isCorrect: true,
          title: puzzle.hit.title,
          body: puzzle.hit.body,
          missDetail: null,
        };
      }
      if (submissionNumber === 1) {
        const copy = hasWrong ? puzzle.miss1Wrong : puzzle.miss1Missing;
        return {
          isCorrect: false,
          title: copy.title,
          body: copy.body,
          missDetail: hasWrong ? 'wrong-pick' : 'missing-match',
        };
      }
      return {
        isCorrect: false,
        title: puzzle.miss2.title,
        body: puzzle.miss2.body,
        missDetail: hasWrong ? 'wrong-pick' : 'missing-match',
      };
    }

    case 'order-three': {
      const isCorrect =
        state.orderSlots[0] === puzzle.correctOrder[0] &&
        state.orderSlots[1] === puzzle.correctOrder[1] &&
        state.orderSlots[2] === puzzle.correctOrder[2];
      const copy = isCorrect ? puzzle.hit : submissionNumber === 1 ? puzzle.miss1 : puzzle.miss2;
      return {
        isCorrect,
        title: copy.title,
        body: copy.body,
        missDetail: isCorrect ? null : 'wrong-order',
      };
    }
  }
}

function upsertAttemptRecord(
  attempts: readonly FractionsAttemptRecord[],
  record: FractionsAttemptRecord,
): readonly FractionsAttemptRecord[] {
  const lastIndex = attempts.length - 1;
  if (lastIndex >= 0 && attempts[lastIndex].puzzleId === record.puzzleId) {
    return [...attempts.slice(0, lastIndex), record];
  }
  return [...attempts, record];
}

function isWorkspaceAtDefaults(state: FractionsState, puzzle: FractionsPuzzleSpec): boolean {
  return (
    state.selectedChoice === null &&
    state.cuts === getDefaultCutsForPuzzle(puzzle) &&
    state.shaded === 0 &&
    state.pinPlaced === false &&
    state.pinValue === 0 &&
    state.selectedMultiIds.length === 0 &&
    state.orderSlots[0] === null &&
    state.orderSlots[1] === null &&
    state.orderSlots[2] === null
  );
}

/**
 * Pure MVU transition function returning `[nextState, effects]`.
 * Invalid or redundant messages return `[state, EMPTY_EFFECTS]` preserving referential equality.
 */
export function updateFractions(state: FractionsState, msg: FractionsMsg): FractionsTransition {
  switch (msg.type) {
    case 'SelectChoice': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      if (
        puzzle.kind !== 'veiled-compare' &&
        puzzle.kind !== 'broken-claim' &&
        puzzle.kind !== 'tick-mistake' &&
        puzzle.kind !== 'duel-compare'
      ) {
        return [state, EMPTY_EFFECTS];
      }
      const validChoice = puzzle.choices.some((choice) => choice.value === msg.value);
      if (!validChoice || state.selectedChoice === msg.value) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, selectedChoice: msg.value }, EMPTY_EFFECTS];
    }

    case 'SelectCut': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      if (
        puzzle.kind !== 'mystery-bar' &&
        puzzle.kind !== 'open-constraint' &&
        puzzle.kind !== 'equiv-bar'
      ) {
        return [state, EMPTY_EFFECTS];
      }
      if (
        typeof msg.cuts !== 'number' ||
        !Number.isInteger(msg.cuts) ||
        !puzzle.cutOptions.includes(msg.cuts) ||
        puzzle.lockedCuts.includes(msg.cuts) ||
        state.cuts === msg.cuts
      ) {
        return [state, EMPTY_EFFECTS];
      }
      const nextShaded = Math.min(state.shaded, msg.cuts);
      return [{ ...state, cuts: msg.cuts, shaded: nextShaded }, EMPTY_EFFECTS];
    }

    case 'ToggleSegment': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      if (!isConstructiveBarPuzzle(puzzle)) {
        return [state, EMPTY_EFFECTS];
      }
      if (
        typeof msg.segmentIndex !== 'number' ||
        !Number.isInteger(msg.segmentIndex) ||
        msg.segmentIndex < 0 ||
        msg.segmentIndex >= state.cuts
      ) {
        return [state, EMPTY_EFFECTS];
      }
      const clickedCount = msg.segmentIndex + 1;
      const nextShaded = clickedCount === state.shaded ? clickedCount - 1 : clickedCount;
      if (nextShaded === state.shaded) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, shaded: nextShaded }, EMPTY_EFFECTS];
    }

    case 'SetShadedCount': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      if (!isConstructiveBarPuzzle(puzzle)) {
        return [state, EMPTY_EFFECTS];
      }
      if (
        typeof msg.shaded !== 'number' ||
        !Number.isInteger(msg.shaded) ||
        msg.shaded < 0 ||
        msg.shaded > state.cuts ||
        msg.shaded === state.shaded
      ) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, shaded: msg.shaded }, EMPTY_EFFECTS];
    }

    case 'SetNumberLinePos': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      if (puzzle.kind !== 'number-line') {
        return [state, EMPTY_EFFECTS];
      }
      if (typeof msg.value !== 'number' || !Number.isFinite(msg.value)) {
        return [state, EMPTY_EFFECTS];
      }
      const snapped = roundNumberLineValue(msg.value, puzzle.maxVal);
      if (state.pinPlaced && state.pinValue === snapped) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, pinPlaced: true, pinValue: snapped }, EMPTY_EFFECTS];
    }

    case 'StepNumberLine': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      if (puzzle.kind !== 'number-line') {
        return [state, EMPTY_EFFECTS];
      }
      const nextValue = stepNumberLineValue(
        state.pinValue,
        state.pinPlaced,
        puzzle.maxVal,
        msg.direction,
        Boolean(msg.fine),
      );
      if (state.pinPlaced && state.pinValue === nextValue) {
        return [state, EMPTY_EFFECTS];
      }
      return [{ ...state, pinPlaced: true, pinValue: nextValue }, EMPTY_EFFECTS];
    }

    case 'ToggleMultiSelect': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      if (puzzle.kind !== 'multi-select-equiv') {
        return [state, EMPTY_EFFECTS];
      }
      const existsInSpec = puzzle.options.some((opt) => opt.id === msg.id);
      if (!existsInSpec) {
        return [state, EMPTY_EFFECTS];
      }
      const isSelected = state.selectedMultiIds.includes(msg.id);
      const nextSet = new Set(state.selectedMultiIds);
      if (isSelected) {
        nextSet.delete(msg.id);
      } else {
        nextSet.add(msg.id);
      }
      const nextSelected = puzzle.options.map((opt) => opt.id).filter((id) => nextSet.has(id));
      return [{ ...state, selectedMultiIds: nextSelected }, EMPTY_EFFECTS];
    }

    case 'PlaceOrderTile': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      if (puzzle.kind !== 'order-three') {
        return [state, EMPTY_EFFECTS];
      }
      const validTile = puzzle.tiles.some((tile) => tile.id === msg.tileId);
      if (!validTile) {
        return [state, EMPTY_EFFECTS];
      }

      const prevSlot = state.orderSlots.indexOf(msg.tileId);
      let targetSlot: OrderSlotIndex;
      if (msg.slotIndex !== undefined) {
        if (msg.slotIndex !== 0 && msg.slotIndex !== 1 && msg.slotIndex !== 2) {
          return [state, EMPTY_EFFECTS];
        }
        targetSlot = msg.slotIndex;
      } else {
        if (prevSlot !== -1) {
          return [state, EMPTY_EFFECTS];
        }
        const emptyIdx = state.orderSlots.indexOf(null);
        if (emptyIdx === -1) {
          return [state, EMPTY_EFFECTS];
        }
        targetSlot = emptyIdx as OrderSlotIndex;
      }

      if (state.orderSlots[targetSlot] === msg.tileId) {
        return [state, EMPTY_EFFECTS];
      }

      const nextSlots: [string | null, string | null, string | null] = [
        state.orderSlots[0],
        state.orderSlots[1],
        state.orderSlots[2],
      ];
      const occupant = nextSlots[targetSlot];
      if (prevSlot !== -1) {
        nextSlots[prevSlot] = occupant;
      }
      nextSlots[targetSlot] = msg.tileId;

      return [{ ...state, orderSlots: nextSlots }, EMPTY_EFFECTS];
    }

    case 'RemoveOrderSlot': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      if (puzzle.kind !== 'order-three') {
        return [state, EMPTY_EFFECTS];
      }
      if (
        (msg.slotIndex !== 0 && msg.slotIndex !== 1 && msg.slotIndex !== 2) ||
        state.orderSlots[msg.slotIndex] === null
      ) {
        return [state, EMPTY_EFFECTS];
      }
      const nextSlots: [string | null, string | null, string | null] = [
        state.orderSlots[0],
        state.orderSlots[1],
        state.orderSlots[2],
      ];
      nextSlots[msg.slotIndex] = null;
      return [{ ...state, orderSlots: nextSlots }, EMPTY_EFFECTS];
    }

    case 'ResetPuzzle': {
      if (state.phase !== 'active') {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      if (isWorkspaceAtDefaults(state, puzzle)) {
        return [state, EMPTY_EFFECTS];
      }
      return [
        {
          ...state,
          selectedChoice: null,
          cuts: getDefaultCutsForPuzzle(puzzle),
          shaded: 0,
          pinPlaced: false,
          pinValue: 0,
          selectedMultiIds: [],
          orderSlots: EMPTY_SLOTS,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'SubmitAnswer': {
      if (!canSubmitFractionsAnswer(state)) {
        return [state, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      const nextSubmissions = state.currentPuzzleSubmissions + 1;
      const evaluation = evaluatePuzzleSubmission(state, puzzle, nextSubmissions);
      const classifiedDiagnostic = classifyFractionsAttempt({
        puzzle,
        isCorrect: evaluation.isCorrect,
        selectedChoice: state.selectedChoice,
        cuts: state.cuts,
        shaded: state.shaded,
        pinValue: state.pinValue,
        selectedMultiIds: state.selectedMultiIds,
        orderSlots: state.orderSlots,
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
        const retryFeedback: FractionsFeedback = {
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
      const feedback: FractionsFeedback = evaluation.isCorrect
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

      const attemptRecord: FractionsAttemptRecord = {
        puzzleId: puzzle.id,
        kind: puzzle.kind,
        firstTryCorrect,
        attemptsOnPuzzle: nextSubmissions,
        solved: evaluation.isCorrect,
        diagnosticCode: settledDiagnostic,
      };
      const nextAttempts = upsertAttemptRecord(state.attempts, attemptRecord);

      if (evaluation.isCorrect) {
        const nextVfxCount = state.vfxTriggerCount + 1;
        return [
          {
            ...state,
            phase: 'feedback',
            feedback,
            attempts: nextAttempts,
            currentPuzzleFirstTryCorrect: firstTryCorrect,
            currentPuzzleFirstDiagnostic: firstDiagnostic,
            currentPuzzleSubmissions: nextSubmissions,
            vfxTriggerCount: nextVfxCount,
          },
          [{ type: 'TriggerBurstVfx', triggerCount: nextVfxCount }],
        ];
      }

      return [
        {
          ...state,
          phase: 'feedback',
          feedback,
          attempts: nextAttempts,
          currentPuzzleFirstTryCorrect: firstTryCorrect,
          currentPuzzleFirstDiagnostic: firstDiagnostic,
          currentPuzzleSubmissions: nextSubmissions,
        },
        EMPTY_EFFECTS,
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
      const puzzle = getCurrentFractionsPuzzle(state);
      return [
        {
          ...state,
          phase: 'active',
          puzzleAttempt: state.puzzleAttempt + 1,
          selectedChoice: isChoicePuzzle(puzzle) ? null : state.selectedChoice,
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
        const tier = computeFractionsCompletionTier(state.attempts, state.spec.puzzles.length);
        const celebrateStars = tier === 'strong';
        const nextVfxCount = celebrateStars ? state.vfxTriggerCount + 1 : state.vfxTriggerCount;
        const effects: readonly FractionsEffect[] = celebrateStars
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
            feedback: null,
            vfxTriggerCount: nextVfxCount,
            completionTier: tier,
          },
          effects,
        ];
      }

      const nextPuzzle = state.spec.puzzles[nextIndex];
      const shouldShowExample =
        state.sessionNumber === 1 && !state.seenExampleKinds.includes(nextPuzzle.kind);
      return [
        {
          ...state,
          puzzleIndex: nextIndex,
          puzzleAttempt: 1,
          phase: shouldShowExample ? 'example' : 'active',
          exampleOrigin: 'first-visit',
          exampleStep: 1,
          selectedChoice: null,
          cuts: getDefaultCutsForPuzzle(nextPuzzle),
          shaded: 0,
          pinPlaced: false,
          pinValue: 0,
          selectedMultiIds: [],
          orderSlots: EMPTY_SLOTS,
          feedback: null,
          currentPuzzleFirstTryCorrect: null,
          currentPuzzleFirstDiagnostic: null,
          currentPuzzleSubmissions: 0,
        },
        EMPTY_EFFECTS,
      ];
    }

    case 'RestartLesson': {
      const restarted = initFractions(state.spec, { sessionNumber: state.sessionNumber + 1 });
      return [restarted, EMPTY_EFFECTS];
    }

    case 'AdvanceExampleStep': {
      if (state.phase !== 'example') {
        return [state, EMPTY_EFFECTS];
      }
      if (state.exampleStep === 1) {
        return [{ ...state, exampleStep: 2 }, EMPTY_EFFECTS];
      }
      const puzzle = getCurrentFractionsPuzzle(state);
      const returnPhase = state.feedback !== null ? 'feedback' : 'active';
      return [
        {
          ...state,
          phase: returnPhase,
          exampleStep: 1,
          seenExampleKinds: addSeenExampleKind(state.seenExampleKinds, puzzle.kind),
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
      const puzzle = getCurrentFractionsPuzzle(state);
      const returnPhase = state.feedback !== null ? 'feedback' : 'active';
      return [
        {
          ...state,
          phase: returnPhase,
          exampleStep: 1,
          seenExampleKinds: addSeenExampleKind(state.seenExampleKinds, puzzle.kind),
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

    default:
      return assertNever(msg);
  }
}

/**
 * Pure anti-spoiler visual view-state selector.
 *
 * Enforces all pre-commit and Attempt-1 non-spoiling invariants at the domain layer
 * so UI components never accidentally reveal shutters, proof bars, target ticks,
 * hop arcs, or alignment guides ahead of commit or solve.
 */
export function getFractionsVisualState(state: FractionsState): FractionsVisualState {
  const puzzle = getCurrentFractionsPuzzle(state);
  const isCommitted = state.phase === 'feedback';
  const isCorrect = isCommitted && state.feedback?.outcome === 'correct';
  const isRetryMiss = isCommitted && state.feedback?.isRetry === true;
  const revealProof = isCommitted && state.feedback?.revealProof === true;

  switch (puzzle.kind) {
    case 'veiled-compare': {
      const topPct = roundPct((puzzle.top.num / puzzle.top.den) * 100);
      const botPct = roundPct((puzzle.bot.num / puzzle.bot.den) * 100);
      const winnerPct =
        puzzle.winnerPct ??
        (puzzle.proofMode === 'slide-double-eighth' ? 25 : Math.max(topPct, botPct));

      return {
        kind: 'veiled-compare',
        revealProof,
        showSegments: revealProof,
        showCuts: revealProof,
        shutterClosed: !revealProof,
        winnerPct: revealProof ? winnerPct : null,
        proofPill: revealProof ? puzzle.proofPill : null,
        topBar: revealProof
          ? computeEqualBarGeometry({ cuts: puzzle.top.den, shaded: puzzle.top.num, tone: 'leaf' })
          : null,
        botBar: revealProof
          ? computeEqualBarGeometry({ cuts: puzzle.bot.den, shaded: puzzle.bot.num, tone: 'sky' })
          : null,
        ghostSlice:
          revealProof && puzzle.proofMode === 'slide-double-eighth'
            ? { leftPct: 12.5, widthPct: 12.5 }
            : null,
      };
    }

    case 'broken-claim': {
      return {
        kind: 'broken-claim',
        revealProof,
        showReferenceBar: revealProof,
        showStackedLadder: revealProof,
        geometry: computeBrokenClaimGeometry(puzzle.pieces),
      };
    }

    case 'mystery-bar': {
      const targetPct = roundPct((puzzle.targetNum / puzzle.targetDen) * 100);
      const userBar = computeEqualBarGeometry({
        cuts: state.cuts,
        shaded: state.shaded,
        tone: 'sky',
      });
      const isMiss = isCommitted && !isCorrect;
      const gapDirection: 'short' | 'long' | null = isMiss
        ? state.feedback?.missDetail === 'short'
          ? 'short'
          : 'long'
        : null;

      return {
        kind: 'mystery-bar',
        revealProof,
        revealTargetValue: revealProof,
        showAlignmentGuide: isCommitted,
        showLockLine: isCorrect,
        showUserBadge: isCommitted,
        gapDirection,
        gapBracket: isMiss ? computeGapBracketGeometry(userBar.shadedPct, targetPct) : null,
        targetPct,
        userBar,
      };
    }

    case 'open-constraint': {
      const upperBar = computeEqualBarGeometry({
        cuts: puzzle.upperDen,
        shaded: puzzle.upperNum,
        tone: 'leaf',
      });
      const userBar = computeEqualBarGeometry({
        cuts: state.cuts,
        shaded: state.shaded,
        tone: 'sky',
      });
      const missDetail = isCommitted ? (state.feedback?.missDetail ?? null) : null;
      const showUpperBoundGuide =
        isCorrect || (isCommitted && missDetail === 'too-big' && state.cuts <= puzzle.upperDen);
      const showLowerBoundBar = revealProof;
      const showLowerBoundGuide = isCorrect || (revealProof && missDetail === 'too-small');
      const showAlignmentGuide =
        isCommitted && (isCorrect || showUpperBoundGuide || showLowerBoundGuide);

      return {
        kind: 'open-constraint',
        revealProof,
        showAlignmentGuide,
        showUpperBoundGuide,
        showLowerBoundBar,
        showLowerBoundGuide,
        upperBar,
        userBar,
        lowerBar: showLowerBoundBar
          ? computeEqualBarGeometry({
              cuts: puzzle.lowerDen,
              shaded: puzzle.lowerNum,
              tone: 'leaf',
            })
          : null,
      };
    }

    case 'tick-mistake': {
      return {
        kind: 'tick-mistake',
        revealProof,
        showProofArcs: revealProof,
        showTrueFractionMarker: revealProof,
        geometry: computeTickMistakeGeometry(puzzle, revealProof),
      };
    }

    case 'number-line': {
      const geometry = computeNumberLineGeometry({
        puzzle,
        pinPlaced: state.pinPlaced,
        pinValue: state.pinValue,
        isCorrect,
        isRetryMiss,
        revealProof,
        missDetail: isCommitted ? (state.feedback?.missDetail ?? null) : null,
      });

      return {
        kind: 'number-line',
        revealProof,
        pinPlaced: state.pinPlaced,
        showProofArcs: revealProof,
        showTargetTick: revealProof,
        showPreCommitReadout: false,
        geometry,
      };
    }

    case 'equiv-bar': {
      const isMiss = isCommitted && !isCorrect;
      const missDetail = isCommitted ? (state.feedback?.missDetail ?? null) : null;
      const isAutoRevealProof = revealProof && !isCorrect;
      const showEquivProof = isCorrect || isAutoRevealProof;
      const showSlide = showEquivProof || (isMiss && missDetail !== 'wrong-cuts');
      const mergeOddRefSeams =
        showEquivProof && (puzzle.mode === 'simplify-eighths' || puzzle.mode === 'simplify-sixths');

      const canonicalProof = isAutoRevealProof ? getCanonicalEquivProof(puzzle) : null;
      const resolvedCuts = canonicalProof ? canonicalProof.cuts : state.cuts;
      const resolvedShaded = canonicalProof ? canonicalProof.shaded : state.shaded;

      const refOverlayFractions =
        showEquivProof &&
        (puzzle.mode === 'exact-fourths' ||
          puzzle.mode === 'forbidden-thirds' ||
          puzzle.mode === 'forbidden-thirds-one')
          ? computeRefSplitOverlayFractions(puzzle.refDen, resolvedCuts)
          : [];

      const refBar = computeEqualBarGeometry({
        cuts: puzzle.refDen,
        shaded: puzzle.refNum,
        tone: 'leaf',
        mergeOddSeams: mergeOddRefSeams,
        overlayFractions: refOverlayFractions,
      });
      const userBar = computeEqualBarGeometry({
        cuts: resolvedCuts,
        shaded: resolvedShaded,
        tone: 'sky',
      });

      return {
        kind: 'equiv-bar',
        revealProof,
        showAlignmentGuide: showSlide,
        showLockLine: showEquivProof,
        mergeOddRefSeams,
        pulseCutPicker: !showEquivProof && isMiss && missDetail === 'wrong-cuts',
        gapBracket:
          !showEquivProof && showSlide && isMiss
            ? computeGapBracketGeometry(userBar.shadedPct, refBar.shadedPct)
            : null,
        refBar,
        userBar,
      };
    }

    case 'multi-select-equiv': {
      return {
        kind: 'multi-select-equiv',
        revealProof,
        showProofBars: revealProof,
        proof: revealProof ? computeMultiSelectProofGeometry(puzzle) : null,
      };
    }

    case 'duel-compare': {
      return {
        kind: 'duel-compare',
        revealProof,
        showProofBars: revealProof,
        proof: revealProof ? computeDuelProofGeometry(puzzle) : null,
      };
    }

    case 'order-three': {
      return {
        kind: 'order-three',
        revealProof,
        showProofBars: revealProof,
        proof: revealProof ? computeOrderThreeProofGeometry(puzzle, state.orderSlots) : null,
      };
    }
  }
}
