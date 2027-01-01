/**
 * Pure TypeScript 6 domain types for Stage 3 Pre-Algebra interactive exercises.
 *
 * Strictly zero Svelte, DOM, Worker, Node, or notation runtime dependencies so the
 * state machine stays deterministic, eval-auditable, and portable across clients.
 */

export type PreAlgebraSpecId =
  | 'variables-and-structure'
  | 'like-terms-and-distributing'
  | 'equations-as-balanced-scales'
  | 'two-step-equations-undoing';

export type PreAlgebraMisconceptionId =
  | 'concatenation-place-value'
  | 'conjoining-unlike-terms'
  | 'negative-distribution-sign-drop'
  | 'operational-equals-unbalanced-move';

export type PreAlgebraDiagnosticCode = PreAlgebraMisconceptionId;

export type PreAlgebraReviewStatus = 'in-review' | 'human-reviewed' | 'released';

export type PreAlgebraPhase = 'example' | 'active' | 'feedback' | 'complete';

export type PreAlgebraExampleOrigin = 'first-visit' | 'mid-puzzle';

export type PreAlgebraExampleStep = 1 | 2;

export type PreAlgebraCompletionTier = 'strong' | 'growing' | 'tricky';

export type PreAlgebraPracticeMode = 'standard';

export type PreAlgebraTileKind = 'x-pos' | 'one-pos' | 'x-neg' | 'one-neg';

export interface PreAlgebraDualCue {
  readonly xPos: 'leaf-solid';
  readonly onePos: 'sky-hatch';
  readonly neg: 'coral-crosshatch';
}

export type PreAlgebraPuzzleKind =
  | 'rule-machine-eval'
  | 'broken-claim'
  | 'rule-machine-probe'
  | 'rule-machine-build'
  | 'rule-machine-constrain'
  | 'multi-select-equiv'
  | 'tile-canvas-choice'
  | 'area-canvas'
  | 'tile-canvas-build'
  | 'balance-predict'
  | 'equation-stepper';

export type EquationStepperVisualMode =
  'pan-balance' | 'linked-pan' | 'signed-zero-pair' | 'symbolic-only';

export type PreAlgebraExampleFormat =
  | 'rule-machine'
  | 'broken-claim'
  | 'tile-builder'
  | 'constraint-builder'
  | 'multi-select-equiv'
  | 'tile-simplify-choice'
  | 'area-distribute'
  | 'balance-predict'
  | 'stepper-pan'
  | 'stepper-signed';

export type PreAlgebraExampleKey = PreAlgebraExampleFormat | 'tile-builder:zero-pair';

export interface PreAlgebraExampleCopy {
  readonly format: PreAlgebraExampleFormat;
  readonly exampleKey: PreAlgebraExampleKey;
  readonly showZeroPairNote: boolean;
  readonly step1Caption: string;
  readonly step1CtaLabel: string;
  readonly step2Caption: string;
}

export interface PreAlgebraExampleSpec {
  readonly format: PreAlgebraExampleFormat;
  readonly title: string;
  readonly bullets: readonly string[];
  readonly showZeroPairNote?: boolean;
  readonly katexKeys?: readonly string[];
}

export interface PanTermLoad {
  readonly x: number;
  readonly ones: number;
  readonly alignGroups?: number;
  readonly cancelledPairs?: number;
}

export interface IntroEquationStepSpec {
  readonly equationKey: string;
  readonly opTag: string | null;
}

export interface PreAlgebraIntroBase {
  readonly pillLabel: string;
  readonly heading: string;
  readonly caption: string;
  readonly startCtaLabel: string;
  readonly katexKeys: readonly string[];
}

export interface RuleMachineIntroSpec extends PreAlgebraIntroBase {
  readonly variant: 'rule-machine';
  readonly dummyRuleKey: string;
  readonly dummyCoeff: number;
  readonly dummyConstant: number;
  readonly toggleInputs: readonly [number, number];
  readonly toggleLabels: readonly [string, string];
}

export interface TilesAndAreaIntroSpec extends PreAlgebraIntroBase {
  readonly variant: 'tiles-and-area';
  readonly dummyAreaExprKey: string;
  readonly dummyFactorKey: string;
  readonly dummyLeftHeaderKey: string;
  readonly dummyRightHeaderKey: string;
  readonly dummyLeftProductKey: string;
  readonly dummyRightProductKey: string;
  readonly dummyZeroPairLabel: string;
}

export interface BalanceScaleIntroSpec extends PreAlgebraIntroBase {
  readonly variant: 'balance-scale';
  readonly dummyEquationKey: string;
  readonly dummyResolvedKey: string;
  readonly startLeft: PanTermLoad;
  readonly startRight: PanTermLoad;
  readonly afterLeft: PanTermLoad;
  readonly afterRight: PanTermLoad;
  readonly previewLabel: string;
  readonly resetLabel: string;
}

export interface TwoStepUndoingIntroSpec extends PreAlgebraIntroBase {
  readonly variant: 'two-step-undoing';
  readonly transitionBadge: string;
  readonly steps: readonly IntroEquationStepSpec[];
  readonly dummyCheckKey: string;
}

export type PreAlgebraIntroSpec =
  RuleMachineIntroSpec | TilesAndAreaIntroSpec | BalanceScaleIntroSpec | TwoStepUndoingIntroSpec;

export interface PreAlgebraFeedbackCopy {
  readonly title: string;
  readonly body: string;
}

export interface PreAlgebraFeedbackTemplateCopy {
  readonly title: string;
  readonly bodyTemplate: string;
}

export interface PreAlgebraChoiceOption {
  readonly value: string;
  readonly label?: string;
  readonly exprKey?: string;
}

export interface PreAlgebraCompletionCopySpec {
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

export interface PreAlgebraPuzzleBase {
  readonly id: string;
  readonly kind: PreAlgebraPuzzleKind;
  readonly diagnosticTag: PreAlgebraMisconceptionId;
  readonly prompt: string;
  readonly katexKeys: readonly string[];
  readonly exampleSpec?: PreAlgebraExampleSpec;
}

export interface RuleMachineEvalPuzzleSpec extends PreAlgebraPuzzleBase {
  readonly kind: 'rule-machine-eval';
  readonly expressionKey: string;
  readonly inputKey: string;
  readonly xValue: number;
  readonly copies: number;
  readonly proofKey: string;
  readonly proofPill: string;
  readonly choices: readonly [
    PreAlgebraChoiceOption,
    PreAlgebraChoiceOption,
    PreAlgebraChoiceOption,
  ];
  readonly correctValue: string;
  readonly concatChoiceValue?: string;
  readonly hit: PreAlgebraFeedbackCopy;
  readonly miss1Concat: PreAlgebraFeedbackCopy;
  readonly miss1Add: PreAlgebraFeedbackCopy;
  readonly miss2: PreAlgebraFeedbackCopy;
}

export type BrokenClaimRelation = '>' | '=' | '<';

export interface BrokenClaimProofRow {
  readonly inputKey: string;
  readonly leftVal: number;
  readonly rightVal: number;
  readonly relation: BrokenClaimRelation;
  readonly isCounter?: boolean;
}

export interface BrokenClaimPuzzleBase extends PreAlgebraPuzzleBase {
  readonly kind: 'broken-claim';
  readonly context: string;
  readonly choices: readonly [PreAlgebraChoiceOption, PreAlgebraChoiceOption];
  readonly correctValue: string;
  readonly hit: PreAlgebraFeedbackCopy;
  readonly miss: PreAlgebraFeedbackCopy;
}

export interface BrokenClaimTableCompareSpec extends BrokenClaimPuzzleBase {
  readonly claimVariant: 'table-compare';
  readonly leftKey: string;
  readonly rightKey: string;
  readonly proofRows: readonly BrokenClaimProofRow[];
}

export interface BrokenClaimTileCounterexampleSpec extends BrokenClaimPuzzleBase {
  readonly claimVariant: 'tile-counterexample';
  readonly leftKey: string;
  readonly rightKey: string;
  readonly proofTestX: number;
  readonly leftProofKey: string;
  readonly rightProofKey: string;
  readonly leftVal: number;
  readonly rightVal: number;
  readonly leftTiles: PanTermLoad;
  readonly rightTiles: PanTermLoad;
}

export interface BrokenClaimScaleTipSpec extends BrokenClaimPuzzleBase {
  readonly claimVariant: 'scale-tip';
  readonly equationKey: string;
  readonly leftStart: PanTermLoad;
  readonly leftAfter: PanTermLoad;
  readonly rightPan: PanTermLoad;
  readonly panTiltDelta: number;
}

export interface BrokenClaimPartialDivisionSpec extends BrokenClaimPuzzleBase {
  readonly claimVariant: 'partial-division';
  readonly equationKey: string;
  readonly badStepKey: string;
  readonly goodStepKey: string;
  readonly badRootKey: string;
  readonly badCheckKey: string;
  readonly goodCheckKey: string;
}

export type BrokenClaimPuzzleSpec =
  | BrokenClaimTableCompareSpec
  | BrokenClaimTileCounterexampleSpec
  | BrokenClaimScaleTipSpec
  | BrokenClaimPartialDivisionSpec;

export interface RuleMachineInitialProbe {
  readonly input: number;
  readonly inputKey: string;
  readonly output: number;
}

export interface RuleMachineProbeRow {
  readonly input: number;
  readonly inputKey: string;
  readonly output: number;
  readonly proofKey: string;
}

export interface RuleMachineProbePuzzleSpec extends PreAlgebraPuzzleBase {
  readonly kind: 'rule-machine-probe';
  readonly initialProbe: RuleMachineInitialProbe;
  readonly probes: readonly RuleMachineProbeRow[];
  readonly choices: readonly [
    PreAlgebraChoiceOption,
    PreAlgebraChoiceOption,
    PreAlgebraChoiceOption,
  ];
  readonly correctValue: string;
  readonly correctExprKey: string;
  readonly hit: PreAlgebraFeedbackCopy;
  readonly miss1OneProbe: PreAlgebraFeedbackCopy;
  readonly miss1MultiProbe: PreAlgebraFeedbackCopy;
  readonly miss2: PreAlgebraFeedbackCopy;
}

export interface RuleMachineBuildPuzzleSpec extends PreAlgebraPuzzleBase {
  readonly kind: 'rule-machine-build';
  readonly targetExprKey: string;
  readonly targetX: number;
  readonly targetOnes: number;
  readonly maxX: number;
  readonly maxOnes: number;
  readonly hit: PreAlgebraFeedbackCopy;
  readonly miss1Collapsed: PreAlgebraFeedbackCopy;
  readonly miss1Count: PreAlgebraFeedbackCopy;
  readonly missReveal: PreAlgebraFeedbackCopy;
}

export interface RuleMachineConstraintCanonicalReveal {
  readonly coeff: number;
  readonly constant: number;
  readonly exprKey: string;
}

export interface RuleMachineConstrainPuzzleSpec extends PreAlgebraPuzzleBase {
  readonly kind: 'rule-machine-constrain';
  readonly xValue: number;
  readonly targetTotal: number;
  readonly coeffOptions: readonly number[];
  readonly lockedCoeffs: readonly number[];
  readonly constOptions: readonly number[];
  readonly canonicalReveal: RuleMachineConstraintCanonicalReveal;
  readonly hit: PreAlgebraFeedbackTemplateCopy;
  readonly miss1Low: PreAlgebraFeedbackCopy;
  readonly miss1High: PreAlgebraFeedbackCopy;
  readonly missReveal: PreAlgebraFeedbackCopy;
}

export interface MultiSelectAlgebraOption {
  readonly id: string;
  readonly exprKey: string;
  readonly isMatch: boolean;
  readonly valAtTestX: number;
  readonly xCount: number;
  readonly oneCount: number;
}

export interface MultiSelectEquivPuzzleSpec extends PreAlgebraPuzzleBase {
  readonly kind: 'multi-select-equiv';
  readonly targetExprKey: string;
  readonly proofTestX: number;
  readonly options: readonly MultiSelectAlgebraOption[];
  readonly hit: PreAlgebraFeedbackCopy;
  readonly miss1Missing: PreAlgebraFeedbackCopy;
  readonly miss1Wrong: PreAlgebraFeedbackCopy;
  readonly miss2: PreAlgebraFeedbackCopy;
}

export interface ScatteredTileGroup {
  readonly kind: PreAlgebraTileKind;
  readonly count: number;
}

export interface TileCanvasChoicePuzzleSpec extends PreAlgebraPuzzleBase {
  readonly kind: 'tile-canvas-choice';
  readonly sourceExprKey: string;
  readonly scatteredGroups: readonly ScatteredTileGroup[];
  readonly groupedX: number;
  readonly groupedOnes: number;
  readonly choices: readonly [
    PreAlgebraChoiceOption,
    PreAlgebraChoiceOption,
    PreAlgebraChoiceOption,
  ];
  readonly correctValue: string;
  readonly conjoinChoiceValue?: string;
  readonly hit: PreAlgebraFeedbackCopy;
  readonly miss1Conjoin: PreAlgebraFeedbackCopy;
  readonly miss1AddOne: PreAlgebraFeedbackCopy;
  readonly miss2: PreAlgebraFeedbackCopy;
}

export interface AreaCanvasPuzzleBase extends PreAlgebraPuzzleBase {
  readonly kind: 'area-canvas';
  readonly exprKey: string;
  readonly factorKey: string;
  readonly leftHeaderKey: string;
  readonly rightHeaderKey: string;
  readonly leftOptions: readonly string[];
  readonly rightOptions: readonly string[];
  readonly correctLeft: string;
  readonly correctRight: string;
  readonly resultExprKey: string;
  readonly hit: PreAlgebraFeedbackCopy;
  readonly miss1General: PreAlgebraFeedbackCopy;
  readonly missReveal: PreAlgebraFeedbackCopy;
}

export interface AreaCanvasPositiveSpec extends AreaCanvasPuzzleBase {
  readonly isNegativeFactor: false;
  readonly rows: number;
  readonly onesPerRow: number;
  readonly miss1DropSecond: PreAlgebraFeedbackCopy;
}

export interface AreaCanvasNegativeSpec extends AreaCanvasPuzzleBase {
  readonly isNegativeFactor: true;
  readonly leftProofNote: string;
  readonly rightProofNote: string;
  readonly miss1SignDrop: PreAlgebraFeedbackCopy;
}

export type AreaCanvasPuzzleSpec = AreaCanvasPositiveSpec | AreaCanvasNegativeSpec;

export interface TileReferenceTraySpec {
  readonly xPos: number;
  readonly xNeg: number;
  readonly onePos: number;
  readonly oneGroups: readonly number[];
}

export interface TileCanvasBuildPuzzleSpec extends PreAlgebraPuzzleBase {
  readonly kind: 'tile-canvas-build';
  readonly sourceExprKey: string;
  readonly targetExprKey: string;
  readonly targetX: number;
  readonly targetOnes: number;
  readonly maxX: number;
  readonly maxOnes: number;
  readonly referenceTray: TileReferenceTraySpec;
  readonly hit: PreAlgebraFeedbackCopy;
  readonly miss1AddedNegX: PreAlgebraFeedbackCopy;
  readonly miss1Count: PreAlgebraFeedbackCopy;
  readonly missReveal: PreAlgebraFeedbackCopy;
}

export interface BalancePredictVeiledSpec extends PreAlgebraPuzzleBase {
  readonly kind: 'balance-predict';
  readonly veiled: true;
  readonly equationKey: string;
  readonly resolvedEquationKey: string;
  readonly leftBlocks: readonly [number, number];
  readonly leftTotal: number;
  readonly rightKnown: number;
  readonly operationalChoiceValue?: string;
  readonly choices: readonly [
    PreAlgebraChoiceOption,
    PreAlgebraChoiceOption,
    PreAlgebraChoiceOption,
  ];
  readonly correctValue: string;
  readonly hit: PreAlgebraFeedbackCopy;
  readonly miss1Operational: PreAlgebraFeedbackCopy;
  readonly miss1High: PreAlgebraFeedbackCopy;
  readonly miss2: PreAlgebraFeedbackCopy;
}

export interface BalancePredictOpenSpec extends PreAlgebraPuzzleBase {
  readonly kind: 'balance-predict';
  readonly veiled: false;
  readonly equationKey: string;
  readonly intermediateKey: string;
  readonly resolvedEquationKey: string;
  readonly substitutionKey: string;
  readonly left: PanTermLoad;
  readonly right: PanTermLoad;
  readonly resolvedLeft?: PanTermLoad;
  readonly resolvedRight?: PanTermLoad;
  readonly choices: readonly PreAlgebraChoiceOption[];
  readonly correctValue: string;
  readonly hit: PreAlgebraFeedbackCopy;
  readonly miss1: PreAlgebraFeedbackCopy;
  readonly miss2: PreAlgebraFeedbackCopy;
}

export type BalancePredictPuzzleSpec = BalancePredictVeiledSpec | BalancePredictOpenSpec;

export type ScaleGhostSpec =
  | {
      readonly type: 'remove-ones' | 'remove-x';
      readonly count: number;
      readonly side?: 'both' | 'left-only';
    }
  | {
      readonly type: 'split-groups';
      readonly groups: number;
    };

export interface EquationStepValidActionSpec {
  readonly id: string;
  readonly label: string;
  readonly opTag: string;
  readonly previewTag: string;
  readonly ghost?: ScaleGhostSpec;
  readonly nextNodeId: string;
}

export interface EquationStepMissActionSpec {
  readonly id: string;
  readonly label: string;
  readonly previewTag: string;
  readonly miss: PreAlgebraFeedbackCopy;
  readonly diagnosticTag?: PreAlgebraMisconceptionId;
}

export type EquationStepActionSpec = EquationStepValidActionSpec | EquationStepMissActionSpec;

export interface EquationStepNodeSpec {
  readonly equationKey: string;
  readonly left?: PanTermLoad;
  readonly right?: PanTermLoad;
  readonly groups?: number;
  readonly groupContents?: PanTermLoad;
  readonly splitHighlight?: boolean;
  readonly actions: readonly EquationStepActionSpec[];
}

export interface EquationStepperPuzzleSpec extends PreAlgebraPuzzleBase {
  readonly kind: 'equation-stepper';
  readonly visualMode: EquationStepperVisualMode;
  readonly transitionBadge?: string;
  readonly splitGroups?: number;
  readonly subLeftPendingKey?: string;
  readonly subRightPendingKey?: string;
  readonly startNodeId: string;
  readonly targetNodeId: string;
  readonly substitutionKey: string;
  readonly canonicalPath: readonly string[];
  readonly nodes: Readonly<Record<string, EquationStepNodeSpec>>;
  readonly hit: PreAlgebraFeedbackCopy;
  readonly missReveal: PreAlgebraFeedbackCopy;
}

export type PreAlgebraPuzzleSpec =
  | RuleMachineEvalPuzzleSpec
  | BrokenClaimPuzzleSpec
  | RuleMachineProbePuzzleSpec
  | RuleMachineBuildPuzzleSpec
  | RuleMachineConstrainPuzzleSpec
  | MultiSelectEquivPuzzleSpec
  | TileCanvasChoicePuzzleSpec
  | AreaCanvasPuzzleSpec
  | TileCanvasBuildPuzzleSpec
  | BalancePredictPuzzleSpec
  | EquationStepperPuzzleSpec;

export interface PreAlgebraLessonSpec {
  readonly schemaVersion: 2;
  readonly id: string;
  readonly slug: string;
  readonly subject: 'mathematics';
  readonly stage: 3;
  readonly unitNumber: number;
  readonly lessonNumber: number;
  readonly title: string;
  readonly mobileTitle: string;
  readonly meta: string;
  readonly license: 'CC-BY-SA-4.0';
  readonly reviewStatus: PreAlgebraReviewStatus;
  readonly prerequisites: readonly string[];
  readonly isCourseFinale?: boolean;
  readonly dualCue: PreAlgebraDualCue;
  readonly intro?: PreAlgebraIntroSpec;
  readonly completion: PreAlgebraCompletionCopySpec;
  readonly puzzles: readonly PreAlgebraPuzzleSpec[];
}

export type PreAlgebraFeedbackOutcome = 'correct' | 'retry' | 'reveal-miss';

export type PreAlgebraMissDetail =
  | 'concatenation'
  | 'additive-juxtaposition'
  | 'insufficient-probes'
  | 'rule-mismatch'
  | 'collapsed-terms'
  | 'wrong-tile-count'
  | 'below-target'
  | 'above-target'
  | 'missing-match'
  | 'wrong-pick'
  | 'conjoined-terms'
  | 'lone-x-as-one'
  | 'dropped-second-term'
  | 'negative-sign-drop'
  | 'wrong-area'
  | 'added-negative-x'
  | 'operational-equals'
  | 'wrong-balance-value'
  | 'wrong-step'
  | 'wrong-choice';

export interface PreAlgebraFeedback {
  readonly outcome: PreAlgebraFeedbackOutcome;
  readonly isRetry: boolean;
  readonly revealProof: boolean;
  readonly allowTryAgainOnReveal: boolean;
  readonly title: string;
  readonly body: string;
  readonly diagnosticCode: PreAlgebraMisconceptionId | null;
  readonly missDetail: PreAlgebraMissDetail | null;
}

/**
 * Local session attempt record containing strictly non-PII pedagogical telemetry.
 */
export interface PreAlgebraAttemptRecord {
  readonly puzzleId: string;
  readonly kind: PreAlgebraPuzzleKind;
  readonly firstTryCorrect: boolean;
  readonly attemptsOnPuzzle: number;
  readonly solved: boolean;
  readonly diagnosticCode: PreAlgebraMisconceptionId | null;
}

export interface EquationStepHistoryEntry {
  readonly nodeId: string;
  readonly equationKey: string;
  readonly opTag: string;
}

export type AreaRegionKey = 'left' | 'right';

export interface PreAlgebraState {
  readonly spec: PreAlgebraLessonSpec;
  readonly sessionNumber: number;
  readonly puzzleIndex: number;
  readonly puzzleAttempt: number;
  readonly phase: PreAlgebraPhase;
  readonly seenExampleFormats: readonly PreAlgebraExampleKey[];
  readonly exampleOrigin: PreAlgebraExampleOrigin;
  readonly exampleStep: PreAlgebraExampleStep;
  readonly selectedChoice: string | null;
  readonly testedProbeInputs: readonly number[];
  readonly activeProbeInput: number | null;
  readonly xTileCount: number;
  readonly oneTileCount: number;
  readonly zeroPairCancelled: boolean;
  readonly selectedConstraintCoeff: number | null;
  readonly selectedConstraintConst: number | null;
  readonly selectedMultiIds: readonly string[];
  readonly activeAreaRegion: AreaRegionKey;
  readonly areaLeftPick: string | null;
  readonly areaRightPick: string | null;
  readonly currentStepNodeId: string | null;
  readonly selectedStepActionId: string | null;
  readonly stepHistory: readonly EquationStepHistoryEntry[];
  readonly lastScaleGhost: ScaleGhostSpec | null;
  readonly feedback: PreAlgebraFeedback | null;
  readonly attempts: readonly PreAlgebraAttemptRecord[];
  readonly currentPuzzleFirstTryCorrect: boolean | null;
  readonly currentPuzzleFirstDiagnostic: PreAlgebraMisconceptionId | null;
  readonly currentPuzzleSubmissions: number;
  readonly vfxTriggerCount: number;
  readonly completionTier: PreAlgebraCompletionTier | null;
}

export type PreAlgebraMsg =
  | { readonly type: 'AdvanceExampleStep' }
  | { readonly type: 'StepBackExample' }
  | { readonly type: 'SkipExample' }
  | { readonly type: 'OpenExample' }
  | { readonly type: 'CloseExample' }
  | { readonly type: 'SelectChoice'; readonly value: string }
  | { readonly type: 'ProbeInput'; readonly input: number }
  | { readonly type: 'AdjustTile'; readonly tile: 'x' | 'one'; readonly delta: 1 | -1 }
  | { readonly type: 'CancelZeroPair' }
  | { readonly type: 'SelectConstraintCoeff'; readonly coeff: number }
  | { readonly type: 'SelectConstraintConst'; readonly constant: number }
  | { readonly type: 'ToggleMultiSelect'; readonly id: string }
  | { readonly type: 'SetActiveAreaRegion'; readonly region: AreaRegionKey }
  | {
      readonly type: 'SelectAreaChoice';
      readonly choice: string;
      readonly region?: AreaRegionKey;
    }
  | { readonly type: 'SelectEquationStep'; readonly actionId: string }
  | { readonly type: 'ApplyEquationStep' }
  | { readonly type: 'ResetPuzzle' }
  | { readonly type: 'SubmitAnswer' }
  | { readonly type: 'RetryPuzzle' }
  | { readonly type: 'AdvancePuzzle' }
  | { readonly type: 'RestartLesson' };

export type ScaleActionEffectPayload =
  | { readonly kind: 'tilt'; readonly fromDeg: number; readonly toDeg: number }
  | { readonly kind: 'lift-off'; readonly ghost: ScaleGhostSpec; readonly rebound: boolean }
  | { readonly kind: 'split-groups'; readonly groups: number }
  | { readonly kind: 'level-lock' }
  | { readonly kind: 'zero-pair-cancel'; readonly count: number };

export type PreAlgebraEffect =
  | { readonly type: 'TriggerBurstVfx'; readonly triggerCount: number }
  | { readonly type: 'TriggerCompletionStars'; readonly poolIndex: number }
  | { readonly type: 'TriggerScaleAction'; readonly action: ScaleActionEffectPayload }
  | { readonly type: 'PlayAudioCue'; readonly cueId: string };

export type PreAlgebraTransition = readonly [PreAlgebraState, readonly PreAlgebraEffect[]];

/**
 * Pure geometry view-model types for Roberval balance kinematics, subitizable
 * pan token layouts, algebra tile racks, area rectangles, and zero-pair rails.
 */
export interface Point2D {
  readonly x: number;
  readonly y: number;
}

export interface Rect2D {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type FulcrumDialGlyph = '?' | '=' | '<' | '>';

export interface RobervalKinematics {
  readonly angleDeg: number;
  readonly clamped: boolean;
  readonly fulcrumGlyph: FulcrumDialGlyph;
  readonly isLevel: boolean;
  readonly upperBeamLeftPin: Point2D;
  readonly upperBeamRightPin: Point2D;
  readonly lowerTieLeftPin: Point2D;
  readonly lowerTieRightPin: Point2D;
  readonly leftPanTranslation: { readonly dx: number; readonly dy: number };
  readonly rightPanTranslation: { readonly dx: number; readonly dy: number };
  readonly leftPanUpperPin: Point2D;
  readonly rightPanUpperPin: Point2D;
  readonly leftPanLowerPin: Point2D;
  readonly rightPanLowerPin: Point2D;
  readonly leftRockerTop: Point2D;
  readonly leftRockerBottom: Point2D;
  readonly rightRockerTop: Point2D;
  readonly rightRockerBottom: Point2D;
  readonly leftPanCenter: Point2D;
  readonly rightPanCenter: Point2D;
  readonly leftPanPlatterRect: Rect2D;
  readonly rightPanPlatterRect: Rect2D;
  readonly pointerBase: Point2D;
  readonly pointerTip: Point2D;
  readonly maxPinDriftPx: number;
}

export type PanTokenShape = 'x-bar' | 'five-bar' | 'one-tile' | 'block';

export interface PanTokenRect extends Rect2D {
  readonly id: string;
  readonly shape: PanTokenShape;
  readonly label: string;
  readonly lane: 'x' | 'const' | 'blocks' | 'crate' | 'group';
  readonly grounded: boolean;
  readonly dimmed: boolean;
  readonly localRect: Rect2D;
}

export interface PanContainerFrame extends Rect2D {
  readonly rowIndex: number;
  readonly highlighted: boolean;
  readonly dimmed: boolean;
  readonly localRect: Rect2D;
}

export type PanLayoutInput =
  | {
      readonly kind: 'terms';
      readonly x: number;
      readonly ones: number;
      readonly alignGroups?: number;
      readonly panCenter: Point2D;
    }
  | {
      readonly kind: 'blocks';
      readonly items: readonly (number | '?')[];
      readonly panCenter: Point2D;
    }
  | {
      readonly kind: 'crates';
      readonly rows: number;
      readonly xPerRow: number;
      readonly onesPerRow: number;
      readonly keepRows?: number;
      readonly panCenter: Point2D;
    }
  | {
      readonly kind: 'equal-groups';
      readonly rows: number;
      readonly xPerRow: number;
      readonly onesPerRow: number;
      readonly keepRows?: number;
      readonly panCenter: Point2D;
    };

export interface PanTokenLayout {
  readonly kind: PanLayoutInput['kind'];
  readonly panCenter: Point2D;
  readonly bundles: readonly (5 | 1)[];
  readonly tokens: readonly PanTokenRect[];
  readonly frames: readonly PanContainerFrame[];
  readonly xBarAspectRatio: number | null;
  readonly hasSplitFloorLanes: boolean;
  readonly maxStackHeight: number;
}

export interface TileRackItem extends Rect2D {
  readonly index: number;
  readonly kind: PreAlgebraTileKind;
  readonly label: string;
  readonly aspectRatio: number;
}

export interface TileRackGeometry {
  readonly compact: boolean;
  readonly xItems: readonly TileRackItem[];
  readonly oneItems: readonly TileRackItem[];
  readonly xBarAspectRatio: number;
  readonly oneTileAspectRatio: number;
  readonly width: number;
  readonly height: number;
}

export interface AreaRegionBox {
  readonly region: AreaRegionKey;
  readonly widthPct: number;
  readonly leftPct: number;
  readonly rightPct: number;
  readonly headerKey: string;
  readonly selectedChoice: string | null;
  readonly tone: 'idle' | 'active' | 'filled' | 'miss' | 'leaf' | 'sky' | 'neg';
}

export interface AreaCanvasGeometry {
  readonly isNegativeFactor: boolean;
  readonly factorKey: string;
  readonly leftBox: AreaRegionBox;
  readonly rightBox: AreaRegionBox;
  readonly unfoldedRowCount: number;
  readonly onesPerRow: number;
  readonly polarityFlipRevealed: boolean;
}

export interface SignedZeroPairItem {
  readonly id: string;
  readonly kind: PreAlgebraTileKind;
  readonly pairIndex: number | null;
  readonly cancelled: boolean;
  readonly finalOpacity: 0 | 1;
}

export interface SignedZeroPairGeometry {
  readonly leftItems: readonly SignedZeroPairItem[];
  readonly rightItems: readonly SignedZeroPairItem[];
  readonly cancelledPairCount: number;
  readonly preservesOpacityZeroInReducedMotion: true;
}

export interface PreAlgebraGeometryVerification {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export type PreAlgebraVisualState =
  | {
      readonly kind: 'example';
      readonly format: PreAlgebraExampleFormat;
      readonly exampleKey: PreAlgebraExampleKey;
      readonly origin: PreAlgebraExampleOrigin;
      readonly step: PreAlgebraExampleStep;
      readonly copy: PreAlgebraExampleCopy;
      readonly showZeroPairNote: boolean;
      readonly kinematics: RobervalKinematics | null;
      readonly leftPanLayout: PanTokenLayout | null;
      readonly rightPanLayout: PanTokenLayout | null;
      readonly signedZeroPairGeometry: SignedZeroPairGeometry | null;
      readonly hideActiveHelperCaption: false;
    }
  | {
      readonly kind: 'rule-machine-eval';
      readonly revealProof: boolean;
      readonly outputShutterClosed: boolean;
      readonly bayShutterClosed: boolean;
      readonly showProofBars: boolean;
      readonly proofBars: readonly { readonly index: number; readonly label: string }[];
      readonly proofPill: string | null;
      readonly proofKey: string | null;
      readonly hideActiveHelperCaption: boolean;
    }
  | {
      readonly kind: 'broken-claim';
      readonly claimVariant: BrokenClaimPuzzleSpec['claimVariant'];
      readonly revealProof: boolean;
      readonly showCounterexample: boolean;
      readonly visibleRowCount: number;
      readonly kinematics: RobervalKinematics | null;
      readonly leftPanLayout: PanTokenLayout | null;
      readonly rightPanLayout: PanTokenLayout | null;
      readonly hideActiveHelperCaption: boolean;
    }
  | {
      readonly kind: 'rule-machine-probe';
      readonly revealProof: boolean;
      readonly chamberShutterClosed: boolean;
      readonly revealedRuleKey: string | null;
      readonly activeProbeInput: number;
      readonly activeProbeOutput: number;
      readonly testedInputs: readonly number[];
      readonly nextUntestedInput: number | null;
      readonly visibleLogRows: readonly (RuleMachineProbeRow & { readonly logged: boolean })[];
      readonly hideActiveHelperCaption: boolean;
    }
  | {
      readonly kind: 'rule-machine-build';
      readonly revealProof: boolean;
      readonly xCount: number;
      readonly oneCount: number;
      readonly builtExprKey: string;
      readonly rackGeometry: TileRackGeometry;
      readonly hideActiveHelperCaption: boolean;
    }
  | {
      readonly kind: 'rule-machine-constrain';
      readonly revealProof: boolean;
      readonly showEvaluatedOutput: boolean;
      readonly selectedCoeff: number | null;
      readonly selectedConst: number | null;
      readonly activeSlot: 'a' | 'b' | null;
      readonly lockedCoeffs: readonly number[];
      readonly evaluatedTotal: number | null;
      readonly builtExprKey: string | null;
      readonly substitutionCheckKey: string | null;
      readonly hideActiveHelperCaption: boolean;
    }
  | {
      readonly kind: 'multi-select-equiv';
      readonly revealProof: boolean;
      readonly showProofRows: boolean;
      readonly selectedIds: readonly string[];
      readonly amberCardIds: readonly string[];
      readonly proofRows: readonly MultiSelectAlgebraOption[];
      readonly hideActiveHelperCaption: boolean;
    }
  | {
      readonly kind: 'tile-canvas-choice';
      readonly revealProof: boolean;
      readonly showGroupedLanes: boolean;
      readonly scatteredGroups: readonly ScatteredTileGroup[];
      readonly groupedRackGeometry: TileRackGeometry | null;
      readonly hideActiveHelperCaption: boolean;
    }
  | {
      readonly kind: 'area-canvas';
      readonly revealProof: boolean;
      readonly activeRegion: AreaRegionKey;
      readonly leftPick: string | null;
      readonly rightPick: string | null;
      readonly areaGeometry: AreaCanvasGeometry;
      readonly hideActiveHelperCaption: boolean;
    }
  | {
      readonly kind: 'tile-canvas-build';
      readonly revealProof: boolean;
      readonly xCount: number;
      readonly oneCount: number;
      readonly builtExprKey: string;
      readonly zeroPairCancelled: boolean;
      readonly zeroPairGeometry: SignedZeroPairGeometry;
      readonly rackGeometry: TileRackGeometry;
      readonly hideActiveHelperCaption: boolean;
    }
  | {
      readonly kind: 'balance-predict';
      readonly veiled: boolean;
      readonly revealProof: boolean;
      readonly clamped: boolean;
      readonly angleDeg: number;
      readonly showResolvedProof: boolean;
      readonly kinematics: RobervalKinematics;
      readonly leftPanLayout: PanTokenLayout;
      readonly rightPanLayout: PanTokenLayout;
      readonly hideActiveHelperCaption: boolean;
    }
  | {
      readonly kind: 'equation-stepper';
      readonly visualMode: EquationStepperVisualMode;
      readonly revealProof: boolean;
      readonly currentNodeId: string;
      readonly currentEquationKey: string;
      readonly isSolvedNode: boolean;
      readonly stepHistory: readonly EquationStepHistoryEntry[];
      readonly selectedActionId: string | null;
      readonly armedPreviewText: string | null;
      readonly showSubstitutionProof: boolean;
      readonly substitutionKey: string | null;
      readonly activeGhost: ScaleGhostSpec | null;
      readonly kinematics: RobervalKinematics | null;
      readonly leftPanLayout: PanTokenLayout | null;
      readonly rightPanLayout: PanTokenLayout | null;
      readonly signedZeroPairGeometry: SignedZeroPairGeometry | null;
      readonly hideActiveHelperCaption: boolean;
    };
