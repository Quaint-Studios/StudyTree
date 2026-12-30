/**
 * Pure misconception diagnostic classifiers and honest three-tier completion summary
 * for Stage 2 Fractions exercises.
 *
 * Classifies four rational-number misconception patterns:
 * - `whole-number-bias`
 * - `unequal-partition`
 * - `endpoint-counting-on-number-line`
 * - `numerator-only-comparison`
 *
 * Returns null when a miss reflects general visual estimation error rather than a
 * targeted conceptual misconception. Zero learner PII is accepted or emitted.
 */

import type {
  FractionsAttemptRecord,
  FractionsCompletionTier,
  FractionsDiagnosticCode,
  FractionsLessonSpec,
  FractionsPracticeMode,
  FractionsPuzzleSpec,
  OrderSlotsTuple,
} from '#lib/domain/exercises/fractions/types.ts';

export const FRACTIONS_PRACTICE_MODE: FractionsPracticeMode = 'standard';

export interface ClassifyFractionsAttemptInput {
  readonly puzzle: FractionsPuzzleSpec;
  readonly isCorrect: boolean;
  readonly selectedChoice: string | null;
  readonly cuts: number;
  readonly shaded: number;
  readonly pinValue: number;
  readonly selectedMultiIds: readonly string[];
  readonly orderSlots: OrderSlotsTuple;
}

const NUMBER_LINE_ESTIMATION_WINDOW = 0.18;
const NUMBER_LINE_EXTENDED_ESTIMATION_WINDOW = 0.25;

export function classifyFractionsAttempt(
  input: ClassifyFractionsAttemptInput,
): FractionsDiagnosticCode | null {
  if (input.isCorrect) {
    return null;
  }

  const { puzzle } = input;

  switch (puzzle.kind) {
    case 'veiled-compare': {
      if (
        puzzle.top.num === puzzle.bot.num &&
        (input.selectedChoice === 'same' || input.selectedChoice === 'equal')
      ) {
        return 'numerator-only-comparison';
      }
      return puzzle.diagnosticTag;
    }

    case 'broken-claim':
      return 'unequal-partition';

    case 'mystery-bar': {
      if (input.cuts === puzzle.targetDen) {
        return null;
      }
      return 'unequal-partition';
    }

    case 'open-constraint': {
      if (input.shaded !== 1) {
        return null;
      }
      return 'whole-number-bias';
    }

    case 'tick-mistake':
      return 'endpoint-counting-on-number-line';

    case 'number-line': {
      const distance = Math.abs(input.pinValue - puzzle.targetVal);
      if (puzzle.maxVal === 2) {
        if (input.pinValue <= 1.0) {
          return 'endpoint-counting-on-number-line';
        }
        return distance <= NUMBER_LINE_EXTENDED_ESTIMATION_WINDOW
          ? null
          : 'endpoint-counting-on-number-line';
      }

      if (puzzle.nlMode === 'three-fourths') {
        if (input.pinValue <= 0.5) {
          return 'endpoint-counting-on-number-line';
        }
        return distance <= NUMBER_LINE_ESTIMATION_WINDOW
          ? null
          : 'endpoint-counting-on-number-line';
      }

      if (puzzle.nlMode === 'two-fifths') {
        if (input.pinValue >= 0.5) {
          return 'endpoint-counting-on-number-line';
        }
        return distance <= NUMBER_LINE_ESTIMATION_WINDOW
          ? null
          : 'endpoint-counting-on-number-line';
      }

      return distance <= NUMBER_LINE_ESTIMATION_WINDOW ? null : 'endpoint-counting-on-number-line';
    }

    case 'equiv-bar': {
      if (puzzle.mode === 'exact-fourths') {
        if (input.cuts !== puzzle.exactDen) {
          return 'numerator-only-comparison';
        }
        if (input.shaded === puzzle.refNum) {
          return 'numerator-only-comparison';
        }
        return null;
      }

      if (puzzle.mode === 'forbidden-thirds' || puzzle.mode === 'forbidden-thirds-one') {
        if (input.shaded === puzzle.refNum) {
          return 'numerator-only-comparison';
        }
        if (input.cuts % puzzle.refDen === 0) {
          return null;
        }
        return puzzle.diagnosticTag;
      }

      if (input.cuts < puzzle.refDen && (puzzle.refNum * input.cuts) % puzzle.refDen === 0) {
        return null;
      }
      return 'whole-number-bias';
    }

    case 'multi-select-equiv': {
      const pickedWrong = input.selectedMultiIds.some((id) => {
        const opt = puzzle.options.find((candidate) => candidate.id === id);
        return opt !== undefined && !opt.isHalf;
      });
      return pickedWrong ? 'whole-number-bias' : null;
    }

    case 'duel-compare':
      return puzzle.diagnosticTag;

    case 'order-three': {
      const tileMap = new Map(puzzle.tiles.map((t) => [t.id, t]));
      const placed = input.orderSlots
        .map((id) => (id !== null ? tileMap.get(id) : undefined))
        .filter((t): t is NonNullable<typeof t> => t !== undefined);
      if (placed.length === 3) {
        const allUnit = placed.every((t) => t.num === 1);
        if (allUnit) {
          return 'whole-number-bias';
        }
        const sortedByNumeratorOnly =
          placed[0].num <= placed[1].num && placed[1].num <= placed[2].num;
        if (sortedByNumeratorOnly) {
          return 'numerator-only-comparison';
        }
      }
      return puzzle.diagnosticTag;
    }
  }
}

/**
 * Computes the honest three-tier completion band from first-try solves using exact
 * integer ratios (>= 80% strong, >= 40% growing, < 40% tricky). Zero raw percentages
 * are exposed to Stage 2 learners.
 */
export function computeFractionsCompletionTier(
  attempts: readonly FractionsAttemptRecord[],
  totalPuzzles: number,
): FractionsCompletionTier {
  if (!Number.isFinite(totalPuzzles) || totalPuzzles <= 0) {
    return 'tricky';
  }
  const safeTotal = Math.trunc(totalPuzzles);
  if (safeTotal <= 0) {
    return 'tricky';
  }
  const rawFirstTryCount = attempts.filter((attempt) => attempt.firstTryCorrect).length;
  const firstTryCount = Math.min(rawFirstTryCount, safeTotal);

  if (firstTryCount * 5 >= safeTotal * 4) {
    return 'strong';
  }
  if (firstTryCount * 5 >= safeTotal * 2) {
    return 'growing';
  }
  return 'tricky';
}

export interface FractionsCompletionSummary {
  readonly tier: FractionsCompletionTier;
  readonly title: string;
  readonly kicker: string | null;
  readonly body: string;
  readonly practiceMode: FractionsPracticeMode;
}

export interface SummarizeFractionsCompletionOptions {
  readonly priorCourseLessonsCompleted?: boolean;
}

/**
 * Resolves learner-facing completion copy for the computed honest completion tier.
 * Upgrades a course finale lesson to its course-complete badge only when prior
 * ready lessons in the course have verified saved completions.
 */
export function summarizeFractionsCompletion(
  spec: FractionsLessonSpec,
  attempts: readonly FractionsAttemptRecord[],
  options: SummarizeFractionsCompletionOptions = {},
): FractionsCompletionSummary {
  const tier = computeFractionsCompletionTier(attempts, spec.puzzles.length);
  const earnedCourseFinale = Boolean(
    spec.isCourseFinale && options.priorCourseLessonsCompleted === true,
  );
  switch (tier) {
    case 'strong':
      return {
        tier,
        title: earnedCourseFinale
          ? (spec.completion.courseCompleteTitle ?? spec.completion.strongTitle)
          : spec.completion.strongTitle,
        kicker: earnedCourseFinale
          ? (spec.completion.courseCompleteKicker ?? spec.completion.strongKicker ?? null)
          : (spec.completion.strongKicker ?? null),
        body: spec.completion.strongBody,
        practiceMode: FRACTIONS_PRACTICE_MODE,
      };
    case 'growing':
      return {
        tier,
        title: spec.completion.growingTitle,
        kicker: earnedCourseFinale
          ? (spec.completion.courseCompleteKicker ?? spec.completion.growingKicker ?? null)
          : (spec.completion.growingKicker ?? null),
        body: spec.completion.growingBody,
        practiceMode: FRACTIONS_PRACTICE_MODE,
      };
    case 'tricky':
      return {
        tier,
        title: spec.completion.trickyTitle,
        kicker: null,
        body: spec.completion.trickyBody,
        practiceMode: FRACTIONS_PRACTICE_MODE,
      };
  }
}
