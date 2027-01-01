/**
 * Pure TypeScript 6 domain types for Stage 2 Fractions interactive exercises.
 *
 * Strictly zero Svelte, DOM, Worker, Node, or notation runtime dependencies so the
 * state machine stays deterministic, eval-auditable, and portable across clients.
 */

export type FractionsSpecId =
  | 'more-cuts-make-smaller-pieces'
  | 'fractions-on-the-number-line'
  | 'same-size-different-cuts'
  | 'benchmark-comparing';

export type FractionsDiagnosticCode =
  | 'whole-number-bias'
  | 'unequal-partition'
  | 'endpoint-counting-on-number-line'
  | 'numerator-only-comparison';

export type FractionsReviewStatus = 'in-review' | 'human-reviewed' | 'released';

export type FractionsPhase = 'example' | 'active' | 'feedback' | 'complete';

export type FractionsExampleOrigin = 'first-visit' | 'mid-puzzle';

export type FractionsExampleStep = 1 | 2;

export interface FractionsExampleCopy {
  readonly step1Caption: string;
  readonly step1CtaLabel: string;
  readonly step2Caption: string;
}

export type FractionsCompletionTier = 'strong' | 'growing' | 'tricky';

export type FractionsPracticeMode = 'standard';

export type FractionsTone = 'leaf' | 'sky' | 'amber';

export type FractionsDualCueA = 'leaf-solid';
export type FractionsDualCueB = 'sky-hatch';

export interface FractionsDualCue {
  readonly a: FractionsDualCueA;
  readonly b: FractionsDualCueB;
}

export type FractionsPuzzleKind =
  | 'veiled-compare'
  | 'broken-claim'
  | 'mystery-bar'
  | 'open-constraint'
  | 'tick-mistake'
  | 'number-line'
  | 'equiv-bar'
  | 'multi-select-equiv'
  | 'duel-compare'
  | 'order-three';

export interface FractionPair {
  readonly num: number;
  readonly den: number;
}

export interface TonedFractionPair extends FractionPair {
  readonly tone: FractionsTone;
}

export interface FractionChoiceOption {
  readonly value: string;
  readonly label: string;
}

export interface FeedbackCopy {
  readonly title: string;
  readonly body: string;
}

export interface FeedbackTemplateCopy {
  readonly title: string;
  readonly bodyTemplate: string;
}

export interface FractionsCompletionCopySpec {
  readonly strongTitle: string;
  readonly strongKicker?: string;
  readonly strongBody: string;
  readonly growingTitle: string;
  readonly growingKicker?: string;
  readonly growingBody: string;
  readonly trickyTitle: string;
  readonly trickyBody: string;
  readonly courseCompleteTitle?: string;
  readonly courseCompleteKicker?: string;
}

export interface FractionsPuzzleBase {
  readonly id: string;
  readonly kind: FractionsPuzzleKind;
  readonly diagnosticTag: FractionsDiagnosticCode;
  readonly prompt: string;
  readonly katexKeys: readonly string[];
}

export type VeiledCompareProofMode = 'slide-double-eighth' | 'compare-edges';

export interface VeiledComparePuzzleSpec extends FractionsPuzzleBase {
  readonly kind: 'veiled-compare';
  readonly top: FractionPair;
  readonly bot: FractionPair;
  readonly proofMode: VeiledCompareProofMode;
  readonly winnerPct?: number;
  readonly proofPill: string;
  readonly choices: readonly [FractionChoiceOption, FractionChoiceOption, FractionChoiceOption];
  readonly correctValue: string;
  readonly hit: FeedbackCopy;
  readonly miss1: FeedbackCopy;
  readonly miss2: FeedbackCopy;
}

export interface BrokenClaimPuzzleSpec extends FractionsPuzzleBase {
  readonly kind: 'broken-claim';
  readonly context: string;
  readonly pieces: readonly [number, number, number, number];
  readonly referenceLabel: string;
  readonly stackLabel: string;
  readonly choices: readonly [FractionChoiceOption, FractionChoiceOption];
  readonly correctValue: string;
  readonly hit: FeedbackCopy;
  readonly miss: FeedbackCopy;
}

export interface MysteryBarPuzzleSpec extends FractionsPuzzleBase {
  readonly kind: 'mystery-bar';
  readonly cutOptions: readonly number[];
  readonly lockedCuts: readonly number[];
  readonly targetNum: number;
  readonly targetDen: number;
  readonly hitExact: FeedbackCopy;
  readonly hitEquivalent: FeedbackTemplateCopy;
  readonly missShort: FeedbackCopy;
  readonly missLong: FeedbackCopy;
  readonly missReveal?: FeedbackCopy;
}

export interface OpenConstraintPuzzleSpec extends FractionsPuzzleBase {
  readonly kind: 'open-constraint';
  readonly cutOptions: readonly number[];
  readonly lockedCuts: readonly number[];
  readonly upperNum: number;
  readonly upperDen: number;
  readonly lowerNum: number;
  readonly lowerDen: number;
  readonly hit: FeedbackTemplateCopy;
  readonly missNotUnit: FeedbackCopy;
  readonly missTooBig: FeedbackCopy;
  readonly missTooSmall: FeedbackCopy;
  readonly missReveal?: FeedbackCopy;
}

export interface TickMistakePuzzleSpec extends FractionsPuzzleBase {
  readonly kind: 'tick-mistake';
  readonly context: string;
  readonly interiorTicks: number;
  readonly pinFraction: readonly [number, number];
  readonly trueFraction: readonly [number, number];
  readonly choices: readonly [FractionChoiceOption, FractionChoiceOption];
  readonly correctValue: string;
  readonly hit: FeedbackCopy;
  readonly miss: FeedbackCopy;
}

export type NumberLineMode =
  'half-warmup' | 'three-fourths' | 'two-fifths' | 'five-fourths' | 'three-halves';

export interface NumberLinePuzzleBase extends FractionsPuzzleBase {
  readonly kind: 'number-line';
  readonly maxVal: 1 | 2;
  readonly endpoints: readonly number[];
  readonly targetVal: number;
  readonly tolerance: number;
  readonly targetNum: number;
  readonly targetDen: number;
  readonly nlMode: NumberLineMode;
  readonly hit: FeedbackCopy;
  readonly missReveal?: FeedbackCopy;
}

export interface NumberLineHalfWarmupSpec extends NumberLinePuzzleBase {
  readonly nlMode: 'half-warmup';
  readonly maxVal: 1;
  readonly missLeft: FeedbackCopy;
  readonly missRight: FeedbackCopy;
}

export interface NumberLineThreeFourthsSpec extends NumberLinePuzzleBase {
  readonly nlMode: 'three-fourths';
  readonly maxVal: 1;
  readonly missBelowHalf: FeedbackCopy;
  readonly missBetweenHalfTarget: FeedbackCopy;
  readonly missAboveTarget: FeedbackCopy;
}

export interface NumberLineTwoFifthsSpec extends NumberLinePuzzleBase {
  readonly nlMode: 'two-fifths';
  readonly maxVal: 1;
  readonly missAboveHalf: FeedbackCopy;
  readonly missCloseToHalf: FeedbackCopy;
  readonly missTooFarLeft: FeedbackCopy;
}

export interface NumberLineFiveFourthsSpec extends NumberLinePuzzleBase {
  readonly nlMode: 'five-fourths';
  readonly maxVal: 2;
  readonly missAtOrBelowOne: FeedbackCopy;
  readonly missJustPastOne: FeedbackCopy;
  readonly missTooFarPastOne: FeedbackCopy;
}

export interface NumberLineThreeHalvesSpec extends NumberLinePuzzleBase {
  readonly nlMode: 'three-halves';
  readonly maxVal: 2;
  readonly missAtOrBelowOne: FeedbackCopy;
  readonly missTooCloseOne: FeedbackCopy;
  readonly missTooCloseTwo: FeedbackCopy;
}

export type NumberLinePuzzleSpec =
  | NumberLineHalfWarmupSpec
  | NumberLineThreeFourthsSpec
  | NumberLineTwoFifthsSpec
  | NumberLineFiveFourthsSpec
  | NumberLineThreeHalvesSpec;

export type EquivBarMode =
  | 'exact-fourths'
  | 'forbidden-thirds'
  | 'forbidden-thirds-one'
  | 'simplify-eighths'
  | 'simplify-sixths';

export interface EquivBarPuzzleBase extends FractionsPuzzleBase {
  readonly kind: 'equiv-bar';
  readonly mode: EquivBarMode;
  readonly cutOptions: readonly number[];
  readonly lockedCuts: readonly number[];
  readonly refNum: number;
  readonly refDen: number;
  readonly missReveal?: FeedbackCopy;
}

export interface EquivBarExactFourthsSpec extends EquivBarPuzzleBase {
  readonly mode: 'exact-fourths';
  readonly exactDen: number;
  readonly hit: FeedbackCopy;
  readonly missWrongCuts: FeedbackCopy;
  readonly missShade: FeedbackCopy;
}

export interface EquivBarForbiddenThirdsSpec extends EquivBarPuzzleBase {
  readonly mode: 'forbidden-thirds' | 'forbidden-thirds-one';
  readonly hit: FeedbackTemplateCopy;
  readonly missShort: FeedbackCopy;
  readonly missLong: FeedbackCopy;
}

export interface EquivBarSimplifySpec extends EquivBarPuzzleBase {
  readonly mode: 'simplify-eighths' | 'simplify-sixths';
  readonly hit: FeedbackCopy;
  readonly missShort: FeedbackCopy;
  readonly missLong: FeedbackCopy;
}

export type EquivBarPuzzleSpec =
  EquivBarExactFourthsSpec | EquivBarForbiddenThirdsSpec | EquivBarSimplifySpec;

export interface MultiSelectFractionOption extends FractionPair {
  readonly id: string;
  readonly isHalf: boolean;
}

export interface MultiSelectEquivPuzzleSpec extends FractionsPuzzleBase {
  readonly kind: 'multi-select-equiv';
  readonly options: readonly MultiSelectFractionOption[];
  readonly hit: FeedbackCopy;
  readonly miss1Missing: FeedbackCopy;
  readonly miss1Wrong: FeedbackCopy;
  readonly miss2: FeedbackCopy;
}

export type DuelCompareProofStyle = 'half-landmark' | 'residual-to-one' | 'equal-half-lock';

export interface DuelComparePuzzleSpec extends FractionsPuzzleBase {
  readonly kind: 'duel-compare';
  readonly proofStyle: DuelCompareProofStyle;
  readonly left: TonedFractionPair;
  readonly right: TonedFractionPair;
  readonly choices: readonly [FractionChoiceOption, FractionChoiceOption, FractionChoiceOption];
  readonly correctValue: string;
  readonly hit: FeedbackCopy;
  readonly miss1: FeedbackCopy;
  readonly miss2: FeedbackCopy;
}

export interface OrderFractionTile extends TonedFractionPair {
  readonly id: string;
}

export interface OrderThreePuzzleSpec extends FractionsPuzzleBase {
  readonly kind: 'order-three';
  readonly tiles: readonly [OrderFractionTile, OrderFractionTile, OrderFractionTile];
  readonly correctOrder: readonly [string, string, string];
  readonly hit: FeedbackCopy;
  readonly miss1: FeedbackCopy;
  readonly miss2: FeedbackCopy;
}

export type FractionsPuzzleSpec =
  | VeiledComparePuzzleSpec
  | BrokenClaimPuzzleSpec
  | MysteryBarPuzzleSpec
  | OpenConstraintPuzzleSpec
  | TickMistakePuzzleSpec
  | NumberLinePuzzleSpec
  | EquivBarPuzzleSpec
  | MultiSelectEquivPuzzleSpec
  | DuelComparePuzzleSpec
  | OrderThreePuzzleSpec;

export interface FractionsLessonSpec {
  readonly schemaVersion: 2;
  readonly id: string;
  readonly slug: string;
  readonly subject: 'mathematics';
  readonly stage: 2;
  readonly unitNumber: number;
  readonly lessonNumber: number;
  readonly title: string;
  readonly mobileTitle: string;
  readonly meta: string;
  readonly license: 'CC-BY-SA-4.0';
  readonly reviewStatus: FractionsReviewStatus;
  readonly prerequisites: readonly string[];
  readonly isCourseFinale?: boolean;
  readonly dualCue: FractionsDualCue;
  readonly completion: FractionsCompletionCopySpec;
  readonly puzzles: readonly FractionsPuzzleSpec[];
}

export type FractionsFeedbackOutcome = 'correct' | 'retry' | 'reveal-miss';

export type FractionsMissDetail =
  | 'short'
  | 'long'
  | 'not-unit'
  | 'too-big'
  | 'too-small'
  | 'wrong-cuts'
  | 'left-of-half'
  | 'right-of-half'
  | 'below-half'
  | 'between-half-target'
  | 'above-target'
  | 'above-half'
  | 'close-to-half'
  | 'too-far-left'
  | 'at-or-below-one'
  | 'just-past-one'
  | 'too-far-past-one'
  | 'too-close-one'
  | 'too-close-two'
  | 'missing-match'
  | 'wrong-pick'
  | 'wrong-choice'
  | 'wrong-order';

export interface FractionsFeedback {
  readonly outcome: FractionsFeedbackOutcome;
  readonly isRetry: boolean;
  readonly revealProof: boolean;
  readonly allowTryAgainOnReveal: boolean;
  readonly title: string;
  readonly body: string;
  readonly diagnosticCode: FractionsDiagnosticCode | null;
  readonly missDetail: FractionsMissDetail | null;
}

/**
 * Local session attempt record containing strictly non-PII pedagogical telemetry.
 */
export interface FractionsAttemptRecord {
  readonly puzzleId: string;
  readonly kind: FractionsPuzzleKind;
  readonly firstTryCorrect: boolean;
  readonly attemptsOnPuzzle: number;
  readonly solved: boolean;
  readonly diagnosticCode: FractionsDiagnosticCode | null;
}

export type OrderSlotIndex = 0 | 1 | 2;
export type OrderSlotsTuple = readonly [string | null, string | null, string | null];

export interface FractionsState {
  readonly spec: FractionsLessonSpec;
  readonly sessionNumber: number;
  readonly puzzleIndex: number;
  readonly puzzleAttempt: number;
  readonly phase: FractionsPhase;
  readonly seenExampleKinds: readonly FractionsPuzzleKind[];
  readonly exampleOrigin: FractionsExampleOrigin;
  readonly exampleStep: FractionsExampleStep;
  readonly selectedChoice: string | null;
  readonly cuts: number;
  readonly shaded: number;
  readonly pinPlaced: boolean;
  readonly pinValue: number;
  readonly selectedMultiIds: readonly string[];
  readonly orderSlots: OrderSlotsTuple;
  readonly feedback: FractionsFeedback | null;
  readonly attempts: readonly FractionsAttemptRecord[];
  readonly currentPuzzleFirstTryCorrect: boolean | null;
  readonly currentPuzzleFirstDiagnostic: FractionsDiagnosticCode | null;
  readonly currentPuzzleSubmissions: number;
  readonly vfxTriggerCount: number;
  readonly completionTier: FractionsCompletionTier | null;
}

export type NumberLineStepDirection = 'left' | 'right' | 'home' | 'end';

export type FractionsMsg =
  | { readonly type: 'SelectChoice'; readonly value: string }
  | { readonly type: 'SelectCut'; readonly cuts: number }
  | { readonly type: 'ToggleSegment'; readonly segmentIndex: number }
  | { readonly type: 'SetShadedCount'; readonly shaded: number }
  | { readonly type: 'SetNumberLinePos'; readonly value: number }
  | {
      readonly type: 'StepNumberLine';
      readonly direction: NumberLineStepDirection;
      readonly fine?: boolean;
    }
  | { readonly type: 'ToggleMultiSelect'; readonly id: string }
  | {
      readonly type: 'PlaceOrderTile';
      readonly tileId: string;
      readonly slotIndex?: OrderSlotIndex;
    }
  | { readonly type: 'RemoveOrderSlot'; readonly slotIndex: OrderSlotIndex }
  | { readonly type: 'ResetPuzzle' }
  | { readonly type: 'SubmitAnswer' }
  | { readonly type: 'RetryPuzzle' }
  | { readonly type: 'AdvancePuzzle' }
  | { readonly type: 'RestartLesson' }
  | { readonly type: 'AdvanceExampleStep' }
  | { readonly type: 'StepBackExample' }
  | { readonly type: 'SkipExample' }
  | { readonly type: 'OpenExample' }
  | { readonly type: 'CloseExample' };

export type FractionsEffect =
  | { readonly type: 'TriggerBurstVfx'; readonly triggerCount: number }
  | { readonly type: 'TriggerCompletionStars'; readonly poolIndex: number }
  | { readonly type: 'PlayAudioCue'; readonly cueId: string };

export type FractionsTransition = readonly [FractionsState, readonly FractionsEffect[]];

/**
 * Pure geometry view-model types for bar, ladder, number-line, duel, and ordering proofs.
 */
export type BarDualCueFill = 'solid' | 'diagonal-hatch-45';

export interface BarSegmentGeometry {
  readonly index: number;
  readonly leftPct: number;
  readonly widthPct: number;
  readonly rightPct: number;
  readonly shaded: boolean;
  readonly tone: FractionsTone;
  readonly fillCue: BarDualCueFill;
}

export interface BarSeamGeometry {
  readonly index: number;
  readonly leftPct: number;
  readonly shadedEdge: boolean;
  readonly merging: boolean;
  readonly finalOpacity: 0 | 1;
}

export interface EqualBarGeometry {
  readonly cuts: number;
  readonly shaded: number;
  readonly shadedPct: number;
  readonly tone: FractionsTone;
  readonly fillCue: BarDualCueFill;
  readonly segments: readonly BarSegmentGeometry[];
  readonly seams: readonly BarSeamGeometry[];
  readonly overlaySeamsPct: readonly number[];
}

export interface BrokenClaimPieceGeometry {
  readonly index: number;
  readonly widthPct: number;
  readonly initialLeftPct: number;
  readonly initialRightPct: number;
  readonly stackedLeftPct: 0;
  readonly stackedRowIndex: number;
  readonly isShaded: boolean;
  readonly isShorterThanQuarter: boolean;
}

export interface BrokenClaimGeometry {
  readonly referenceQuarters: readonly BarSegmentGeometry[];
  readonly quarterGuidePct: 25;
  readonly pieces: readonly BrokenClaimPieceGeometry[];
}

export interface GapBracketGeometry {
  readonly leftPct: number;
  readonly widthPct: number;
  readonly rightPct: number;
  readonly midPct: number;
  readonly direction: 'short' | 'long' | 'exact';
}

export interface NumberLineTickGeometry {
  readonly value: number;
  readonly pct: number;
  readonly label: string | null;
  readonly kind: 'major' | 'interior' | 'proof';
}

export interface NumberLineHopArcGeometry {
  readonly index: number;
  readonly startPct: number;
  readonly endPct: number;
  readonly x1: number;
  readonly xm: number;
  readonly x2: number;
  readonly yBase: number;
  readonly yPeak: number;
  readonly tone: 'leaf' | 'sky' | 'amber' | 'muted';
  readonly dashed: boolean;
}

export type NumberLineAttempt1Landmark =
  | {
      readonly kind: 'span-highlight';
      readonly leftPct: number;
      readonly widthPct: number;
      readonly label: string | null;
      readonly labelPct: number | null;
    }
  | {
      readonly kind: 'amber-tick';
      readonly pct: number;
      readonly label: string;
    };

export interface NumberLineGeometry {
  readonly maxVal: 1 | 2;
  readonly endpoints: readonly NumberLineTickGeometry[];
  readonly pinPct: number | null;
  readonly attempt1Landmark: NumberLineAttempt1Landmark | null;
  readonly proofTicks: readonly NumberLineTickGeometry[];
  readonly hopArcs: readonly NumberLineHopArcGeometry[];
  readonly targetPct: number | null;
  readonly wholePillLabel: string | null;
}

export interface TickMistakeGeometry {
  readonly endpoints: readonly NumberLineTickGeometry[];
  readonly interiorTicks: readonly NumberLineTickGeometry[];
  readonly pinPct: number;
  readonly trueMarkerPct: number | null;
  readonly hopArcs: readonly NumberLineHopArcGeometry[];
}

export interface MultiSelectProofRowGeometry {
  readonly id: string;
  readonly num: number;
  readonly den: number;
  readonly isHalf: boolean;
  readonly bar: EqualBarGeometry;
  readonly shortfallRangePct: readonly [number, number] | null;
}

export interface MultiSelectProofGeometry {
  readonly landmarkPct: 50;
  readonly rows: readonly MultiSelectProofRowGeometry[];
}

export interface DuelProofGeometry {
  readonly proofStyle: DuelCompareProofStyle;
  readonly leftBar: EqualBarGeometry;
  readonly rightBar: EqualBarGeometry;
  readonly guidePct: 50 | 100;
  readonly leftResidualPct: number;
  readonly rightResidualPct: number;
  readonly leftResidualLabel: string | null;
  readonly rightResidualLabel: string | null;
}

export interface OrderThreeRulerTick {
  readonly value: number;
  readonly pct: number;
  readonly label: string;
}

export interface OrderThreeStaircaseRow {
  readonly slotIndex: OrderSlotIndex;
  readonly tileId: string;
  readonly num: number;
  readonly den: number;
  readonly tone: FractionsTone;
  readonly fillCue: BarDualCueFill;
  readonly fillPct: number;
  readonly isOutOfOrder: boolean;
}

export interface OrderThreeProofGeometry {
  readonly rulerTicks: readonly [OrderThreeRulerTick, OrderThreeRulerTick, OrderThreeRulerTick];
  readonly rows: readonly OrderThreeStaircaseRow[];
}

export interface FractionsGeometryVerification {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export type FractionsVisualState =
  | {
      readonly kind: 'veiled-compare';
      readonly revealProof: boolean;
      readonly showSegments: boolean;
      readonly showCuts: boolean;
      readonly shutterClosed: boolean;
      readonly winnerPct: number | null;
      readonly proofPill: string | null;
      readonly topBar: EqualBarGeometry | null;
      readonly botBar: EqualBarGeometry | null;
      readonly ghostSlice: { readonly leftPct: number; readonly widthPct: number } | null;
    }
  | {
      readonly kind: 'broken-claim';
      readonly revealProof: boolean;
      readonly showReferenceBar: boolean;
      readonly showStackedLadder: boolean;
      readonly geometry: BrokenClaimGeometry;
    }
  | {
      readonly kind: 'mystery-bar';
      readonly revealProof: boolean;
      readonly revealTargetValue: boolean;
      readonly showAlignmentGuide: boolean;
      readonly showLockLine: boolean;
      readonly showUserBadge: boolean;
      readonly gapDirection: 'short' | 'long' | null;
      readonly gapBracket: GapBracketGeometry | null;
      readonly targetPct: number;
      readonly userBar: EqualBarGeometry;
    }
  | {
      readonly kind: 'open-constraint';
      readonly revealProof: boolean;
      readonly showAlignmentGuide: boolean;
      readonly showUpperBoundGuide: boolean;
      readonly showLowerBoundBar: boolean;
      readonly showLowerBoundGuide: boolean;
      readonly upperBar: EqualBarGeometry;
      readonly userBar: EqualBarGeometry;
      readonly lowerBar: EqualBarGeometry | null;
    }
  | {
      readonly kind: 'tick-mistake';
      readonly revealProof: boolean;
      readonly showProofArcs: boolean;
      readonly showTrueFractionMarker: boolean;
      readonly geometry: TickMistakeGeometry;
    }
  | {
      readonly kind: 'number-line';
      readonly revealProof: boolean;
      readonly pinPlaced: boolean;
      readonly showProofArcs: boolean;
      readonly showTargetTick: boolean;
      readonly showPreCommitReadout: false;
      readonly geometry: NumberLineGeometry;
    }
  | {
      readonly kind: 'equiv-bar';
      readonly revealProof: boolean;
      readonly showAlignmentGuide: boolean;
      readonly showLockLine: boolean;
      readonly mergeOddRefSeams: boolean;
      readonly pulseCutPicker: boolean;
      readonly gapBracket: GapBracketGeometry | null;
      readonly refBar: EqualBarGeometry;
      readonly userBar: EqualBarGeometry;
    }
  | {
      readonly kind: 'multi-select-equiv';
      readonly revealProof: boolean;
      readonly showProofBars: boolean;
      readonly proof: MultiSelectProofGeometry | null;
    }
  | {
      readonly kind: 'duel-compare';
      readonly revealProof: boolean;
      readonly showProofBars: boolean;
      readonly proof: DuelProofGeometry | null;
    }
  | {
      readonly kind: 'order-three';
      readonly revealProof: boolean;
      readonly showProofBars: boolean;
      readonly proof: OrderThreeProofGeometry | null;
    };
