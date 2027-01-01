/**
 * Pure TypeScript 6 domain types for Stage 1 Math 01. Subitizing.
 *
 * Strictly zero Svelte, DOM, Worker, or network dependencies so the engine
 * remains deterministic, testable by 1,000-seed Evals, and portable to Flutter.
 */

export type ManipulativeShape = 'cushion' | 'hex';
export type TokenGroup = 'A' | 'B';

export type StimulusLayoutKind =
  | 'irregular-scatter'
  | 'canonical-dice'
  | 'grouped-clusters'
  | 'five-frame'
  | 'ten-frame'
  | 'twin-frame';

export type RoundBand = 'perceptual' | 'conceptual' | 'transfer' | 'remediation';

export type SteadyOrigin = 'none' | 'reduced-motion' | 'manual' | 'scaffold';

export type CompletionTier = 'strong' | 'graduate' | 'growing' | 'tricky';

export type DiagnosticCode =
  | 'serial-counting-regression'
  | 'canonical-rigidity'
  | 'grouping-blindness'
  | 'off-by-one-boundary-slip';

export type SubitizingReviewStatus = 'in-review' | 'human-reviewed' | 'released';

export interface SubitizingTimingConfig {
  readonly warmupMs: number;
  readonly standardMs: number;
  readonly briskMs: number;
  readonly minFlashMs: number;
  readonly maxFlashMs: number;
}

export type TeachStep = 1 | 2;

export type SubitizingTaskMode = 'keypad' | 'fill-to-target' | 'visual-match' | 'build-other-way';

export type VisualMatchChoiceId = 'match' | 'distractor';

export interface SubitizingTeachSpec {
  readonly id: string;
  readonly badge: string;
  readonly layout: StimulusLayoutKind;
  readonly targetCount: number;
  readonly referenceParts?: readonly [number, number];
  readonly parts: readonly [number, number];
  readonly shape: ManipulativeShape;
  readonly step1Caption: string;
  readonly caption: string;
  readonly step1ButtonLabel: string;
  readonly ctaLabel: string;
}

export interface SubitizingCompletionCopySpec {
  readonly strongBody: string;
  readonly graduateBody?: string;
  readonly growingBody?: string;
  readonly trickyFlashBody?: string;
  readonly trickySteadyBody?: string;
}

export interface SubitizingRoundSpec {
  readonly id: string;
  readonly layout: StimulusLayoutKind;
  readonly targetCount: number;
  readonly parts?: readonly [number, number];
  readonly maxKeys: 5 | 10;
  readonly shape: ManipulativeShape;
  readonly flashMs: number;
  readonly band: RoundBand;
  readonly remediationFor?: DiagnosticCode;
  readonly taskMode?: SubitizingTaskMode;
  readonly wholeCount?: number;
  readonly givenPart?: number;
  readonly referenceParts?: readonly [number, number];
  readonly distractorParts?: readonly [number, number];
  readonly uniformStimulusColor?: boolean;
  readonly emptyWellOutline?: boolean;
  readonly prompt?: string;
  readonly correctFeedback?: string;
  readonly missTitle?: string;
  readonly missFeedback?: string;
}

export interface SubitizingLessonProvenance {
  readonly authoring: 'original-authoring';
  readonly rationalePath: string;
  readonly citationCount: number;
}

export interface SubitizingLessonSpec {
  readonly schemaVersion: 1;
  readonly id: string;
  readonly slug: string;
  readonly subject: string;
  readonly stage: number;
  readonly lessonNumber: number;
  readonly title: string;
  readonly meta: string;
  readonly license: 'CC-BY-SA-4.0';
  readonly reviewStatus: SubitizingReviewStatus;
  readonly reviewUrl: string;
  readonly prerequisites: readonly string[];
  readonly manipulativePreset: 'F3';
  readonly transferPreset: 'F5';
  readonly maxRemediationRounds: number;
  readonly timing: SubitizingTimingConfig;
  readonly teach?: SubitizingTeachSpec;
  readonly teachVariants?: readonly SubitizingTeachSpec[];
  readonly completion?: SubitizingCompletionCopySpec;
  readonly rounds: readonly SubitizingRoundSpec[];
  readonly provenance: SubitizingLessonProvenance;
}

export interface DotToken {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly group: TokenGroup;
  readonly shape: ManipulativeShape;
}

export interface FrameCell {
  readonly index: number;
  readonly group: TokenGroup | null;
}

export interface DotStimulus {
  readonly kind: 'dots';
  readonly layout: 'irregular-scatter' | 'canonical-dice' | 'grouped-clusters';
  readonly viewBox: { readonly width: 320; readonly height: 200 };
  readonly targetCount: number;
  readonly parts: readonly [number, number] | null;
  readonly tokens: readonly DotToken[];
}

export interface FiveFrameStimulus {
  readonly kind: 'five-frame';
  readonly layout: 'five-frame';
  readonly viewBox: { readonly width: 320; readonly height: 100 };
  readonly targetCount: number;
  readonly parts: readonly [number, number] | null;
  readonly shape: ManipulativeShape;
  readonly cells: readonly FrameCell[];
}

export interface TenFrameStimulus {
  readonly kind: 'ten-frame';
  readonly layout: 'ten-frame';
  readonly viewBox: { readonly width: 320; readonly height: 164 };
  readonly targetCount: number;
  readonly parts: readonly [number, number] | null;
  readonly shape: ManipulativeShape;
  readonly cells: readonly FrameCell[];
}

export interface VisualMatchChoice {
  readonly id: VisualMatchChoiceId;
  readonly parts: readonly [number, number];
  readonly total: number;
  readonly frame: FiveFrameStimulus | TenFrameStimulus;
  readonly isMatch: boolean;
}

export interface TwinFrameStimulus {
  readonly kind: 'twin-frame';
  readonly layout: 'twin-frame';
  readonly viewBox: { readonly width: number; readonly height: number };
  readonly wholeCount: number;
  readonly targetCount: number;
  readonly shape: ManipulativeShape;
  readonly referenceParts: readonly [number, number];
  readonly referenceFrame: FiveFrameStimulus | TenFrameStimulus;
  readonly targetParts: readonly [number, number];
  readonly targetFrame: FiveFrameStimulus | TenFrameStimulus;
  readonly parts: readonly [number, number];
  readonly matchChoices?: readonly [VisualMatchChoice, VisualMatchChoice];
  readonly showTargetTray: boolean;
  readonly equalsLit: boolean;
}

export type StimulusSpec = DotStimulus | FiveFrameStimulus | TenFrameStimulus | TwinFrameStimulus;

export type SubitizingPhase =
  'teach' | 'ready' | 'flashing' | 'awaiting-answer' | 'feedback' | 'complete';

export type FeedbackHintKind =
  | 'small-confirm'
  | 'parts-confirm'
  | 'layout-confirm'
  | 'miss-reveal'
  | 'miss-parts'
  | 'miss-single-part'
  | 'miss-empty-spots'
  | 'step-down'
  | 'tidy-retry'
  | 'retry-flash'
  | 'retry-steady'
  | 'retry-constructive';

export interface FeedbackSummary {
  readonly correct: boolean;
  readonly isRetry?: boolean;
  readonly pickedAnswer: number;
  readonly expectedAnswer: number;
  readonly parts: readonly [number, number] | null;
  readonly hintKind: FeedbackHintKind;
  readonly diagnosticCode: DiagnosticCode | null;
  readonly customTitle?: string;
  readonly customSubtitle?: string;
  readonly selectedChoiceId?: VisualMatchChoiceId;
}

/**
 * Local session attempt record containing strictly non-PII pedagogical telemetry.
 */
export interface AttemptRecord {
  readonly roundId: string;
  readonly layout: StimulusLayoutKind;
  readonly band: RoundBand;
  readonly targetCount: number;
  readonly answeredCount: number;
  readonly correct: boolean;
  readonly peekCount: number;
  readonly latencyMs: number;
  readonly usedSteadyMode: boolean;
  readonly diagnosticCode: DiagnosticCode | null;
}

export interface SubitizingState {
  readonly spec: SubitizingLessonSpec;
  readonly baseSeed: number;
  readonly sessionNumber: number;
  readonly rounds: readonly SubitizingRoundSpec[];
  readonly roundIndex: number;
  readonly roundAttempt: 1 | 2;
  readonly firstAttemptDiagnostic?: DiagnosticCode | null;
  readonly remediationCount: number;
  readonly phase: SubitizingPhase;
  readonly hasStartedPractice?: boolean;
  readonly teachStep: TeachStep;
  readonly stimulus: StimulusSpec;
  readonly placedWellIndices: readonly number[];
  readonly selectedChoiceId: VisualMatchChoiceId | null;
  readonly steadyMode: boolean;
  readonly steadyOrigin: SteadyOrigin;
  readonly prefersReducedMotion: boolean;
  readonly peekCount: number;
  readonly showSteadyNudge: boolean;
  readonly feedback: FeedbackSummary | null;
  readonly attempts: readonly AttemptRecord[];
  readonly correctCount: number;
  readonly vfxTriggerCount: number;
  readonly completionTier: CompletionTier | null;
}

export type SubitizingMsg =
  | { readonly type: 'AdvanceTeach' }
  | { readonly type: 'StepBackTeach' }
  | { readonly type: 'SkipTeach' }
  | { readonly type: 'StartPractice' }
  | { readonly type: 'OpenTeach' }
  | { readonly type: 'StartFlash' }
  | { readonly type: 'FlashElapsed' }
  | { readonly type: 'PeekAgain' }
  | { readonly type: 'ToggleWell'; readonly wellIndex: number }
  | { readonly type: 'ClearPlaced' }
  | { readonly type: 'CheckConstructive'; readonly nowMs?: number; readonly latencyMs?: number }
  | {
      readonly type: 'SelectMatchChoice';
      readonly choiceId: VisualMatchChoiceId;
      readonly latencyMs?: number;
    }
  | { readonly type: 'SubmitAnswer'; readonly answer: number; readonly latencyMs?: number }
  | { readonly type: 'RetryRound' }
  | { readonly type: 'AdvanceRound' }
  | {
      readonly type: 'SetSteadyMode';
      readonly enabled: boolean;
      readonly origin: Exclude<SteadyOrigin, 'none'>;
    }
  | { readonly type: 'DismissSteadyNudge' }
  | { readonly type: 'Restart'; readonly nextSeed?: number }
  | { readonly type: 'TrySteadyAndRestart'; readonly nextSeed?: number }
  | { readonly type: 'GraduateToFlashAndRestart'; readonly nextSeed?: number };

export type SubitizingEffect =
  | { readonly type: 'ScheduleFlashTimer'; readonly durationMs: number }
  | { readonly type: 'CancelFlashTimer' }
  | { readonly type: 'TriggerBurstVfx'; readonly answer: number; readonly triggerCount: number }
  | { readonly type: 'TriggerCompletionStars'; readonly poolIndex: number }
  | { readonly type: 'HighlightSteadyControl' }
  | { readonly type: 'PlayAudioCue'; readonly cueId: string };

export interface SubitizingTransition {
  readonly state: SubitizingState;
  readonly effects: readonly SubitizingEffect[];
}
