/**
 * Pure misconception diagnostic classifiers and honest three-tier completion summary
 * for Stage 3 Pre-Algebra exercises.
 *
 * Classifies four algebraic misconception patterns deterministically:
 * - `concatenation-place-value`
 * - `conjoining-unlike-terms`
 * - `negative-distribution-sign-drop`
 * - `operational-equals-unbalanced-move`
 *
 * Zero learner PII is accepted, stored, or emitted.
 */

import type {
  EquationStepActionSpec,
  PreAlgebraAttemptRecord,
  PreAlgebraCompletionTier,
  PreAlgebraLessonSpec,
  PreAlgebraMisconceptionId,
  PreAlgebraPracticeMode,
  PreAlgebraPuzzleSpec,
} from '#lib/domain/exercises/prealgebra/types.ts';

export const PREALGEBRA_PRACTICE_MODE: PreAlgebraPracticeMode = 'standard';

function assertNever(value: never, context = 'value'): never {
  throw new Error(`Unhandled pre-algebra ${context}: ${JSON.stringify(value)}`);
}

export interface ClassifyPreAlgebraAttemptInput {
  readonly puzzle: PreAlgebraPuzzleSpec;
  readonly isCorrect: boolean;
  readonly selectedChoice?: string | null;
  readonly xTileCount?: number;
  readonly oneTileCount?: number;
  readonly selectedConstraintCoeff?: number | null;
  readonly selectedConstraintConst?: number | null;
  readonly selectedMultiIds?: readonly string[];
  readonly areaLeftPick?: string | null;
  readonly areaRightPick?: string | null;
  readonly chosenStepAction?: EquationStepActionSpec | null;
}

/**
 * Classifies a submitted learner response into one of the four pre-algebra misconception
 * codes, or returns null when the submission is correct or reflects an incomplete
 * multi-select recall with no distractor chosen.
 */
export function classifyPreAlgebraAttempt(
  input: ClassifyPreAlgebraAttemptInput,
): PreAlgebraMisconceptionId | null {
  if (input.isCorrect) {
    return null;
  }

  const { puzzle } = input;

  switch (puzzle.kind) {
    case 'rule-machine-eval':
    case 'rule-machine-probe':
    case 'rule-machine-build':
    case 'rule-machine-constrain':
      return 'concatenation-place-value';

    case 'tile-canvas-choice':
    case 'tile-canvas-build':
      return 'conjoining-unlike-terms';

    case 'area-canvas':
      return 'negative-distribution-sign-drop';

    case 'balance-predict':
      return 'operational-equals-unbalanced-move';

    case 'broken-claim':
      return puzzle.diagnosticTag;

    case 'multi-select-equiv': {
      const selected = input.selectedMultiIds ?? [];
      const pickedDistractor = selected.some((id) => {
        const option = puzzle.options.find((candidate) => candidate.id === id);
        return option !== undefined && !option.isMatch;
      });
      return pickedDistractor ? puzzle.diagnosticTag : null;
    }

    case 'equation-stepper': {
      const chosen = input.chosenStepAction;
      if (chosen && 'miss' in chosen && chosen.diagnosticTag) {
        return chosen.diagnosticTag;
      }
      return puzzle.diagnosticTag;
    }

    default:
      return assertNever(puzzle, 'puzzle');
  }
}

/**
 * Computes the honest three-tier completion band from first-try solves using exact
 * integer ratios (>= 80% strong, >= 40% growing, < 40% tricky). Zero raw percentage
 * strings or numeric scores are exposed to learners.
 */
export function computePreAlgebraCompletionTier(
  attempts: readonly PreAlgebraAttemptRecord[],
  totalPuzzles: number,
): PreAlgebraCompletionTier {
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

export type CompletionNextLessonRole = 'primary' | 'secondary' | 'omitted';

export interface PreAlgebraCompletionSummary {
  readonly tier: PreAlgebraCompletionTier;
  readonly title: string;
  readonly kicker: string | null;
  readonly body: string;
  readonly nextLessonRole: CompletionNextLessonRole;
  readonly isCourseCompleteBadgeEarned: boolean;
  readonly practiceMode: PreAlgebraPracticeMode;
}

/**
 * Resolves honest learner-facing completion copy for the given tier.
 * Defaults to single-lesson completion copy (`Nice work!` / `Good practice!`) and
 * upgrades to the course-finale title/kicker only when `spec.isCourseFinale === true`
 * AND `priorCourseLessonsCompleted === true` (and never on the `tricky` tier).
 */
export function summarizePreAlgebraCompletion(
  spec: PreAlgebraLessonSpec,
  tier: PreAlgebraCompletionTier,
  priorCourseLessonsCompleted = false,
): PreAlgebraCompletionSummary {
  const earnedCourseFinale =
    spec.isCourseFinale === true && priorCourseLessonsCompleted === true && tier !== 'tricky';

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
        nextLessonRole: spec.isCourseFinale === true ? 'omitted' : 'primary',
        isCourseCompleteBadgeEarned: earnedCourseFinale,
        practiceMode: PREALGEBRA_PRACTICE_MODE,
      };
    case 'growing':
      return {
        tier,
        title: spec.completion.growingTitle,
        kicker: earnedCourseFinale
          ? (spec.completion.courseCompleteKicker ?? spec.completion.growingKicker ?? null)
          : (spec.completion.growingKicker ?? null),
        body: spec.completion.growingBody,
        nextLessonRole: spec.isCourseFinale === true ? 'omitted' : 'secondary',
        isCourseCompleteBadgeEarned: earnedCourseFinale,
        practiceMode: PREALGEBRA_PRACTICE_MODE,
      };
    case 'tricky':
      return {
        tier,
        title: spec.completion.trickyTitle,
        kicker: null,
        body: spec.completion.trickyBody,
        nextLessonRole: 'omitted',
        isCourseCompleteBadgeEarned: false,
        practiceMode: PREALGEBRA_PRACTICE_MODE,
      };
    default:
      return assertNever(tier, 'completion tier');
  }
}
