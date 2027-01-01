/**
 * Pure Elm-inspired MVU state machine for Stage 1 Math 01. Subitizing.
 *
 * - Zero Svelte, DOM, timer, or network side effects (returns typed `SubitizingEffect[]`).
 * - Exhaustive discriminated unions with `assertNever` compile-time checking.
 * - Coordinates perceptual and conceptual rounds, celebration particle triggers,
 *   and three-tier completion feedback with scaffold fading separated from accessibility mode.
 */

import { PRECOMPUTED_STAR_POOL_SIZE } from '#lib/domain/exercises/celebration-vfx.ts';
import { deriveRoundSeed, normalizeSeed } from '#lib/domain/exercises/prng.ts';
import {
  buildRemediationRound,
  classifyAttempt,
  SERIAL_COUNTING_PEEK_THRESHOLD,
} from '#lib/domain/exercises/subitizing/diagnostics.ts';
import { generateStimulus } from '#lib/domain/exercises/subitizing/geometry.ts';
import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import type {
  AttemptRecord,
  CompletionTier,
  DiagnosticCode,
  FeedbackHintKind,
  FeedbackSummary,
  SteadyOrigin,
  StimulusSpec,
  SubitizingEffect,
  SubitizingLessonSpec,
  SubitizingMsg,
  SubitizingPhase,
  SubitizingRoundSpec,
  SubitizingState,
  SubitizingTeachSpec,
  SubitizingTransition,
  TeachStep,
  VisualMatchChoiceId,
} from '#lib/domain/exercises/subitizing/types.ts';

const MAX_SANITY_LATENCY_MS = 600_000;

function assertNever(value: never): never {
  throw new Error(`Unhandled subitizing message: ${JSON.stringify(value)}`);
}

export function sanitizeLatencyMs(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
    return 0;
  }
  return Math.min(Math.round(raw), MAX_SANITY_LATENCY_MS);
}

export function computeCompletionTier(params: {
  readonly correctCount: number;
  readonly totalAttempts: number;
  readonly steadyMode: boolean;
  readonly steadyOrigin: SteadyOrigin;
}): CompletionTier {
  const { correctCount, totalAttempts, steadyMode, steadyOrigin } = params;
  if (
    !Number.isFinite(correctCount) ||
    !Number.isFinite(totalAttempts) ||
    totalAttempts <= 0 ||
    correctCount <= 0
  ) {
    return 'tricky';
  }
  const safeTotal = Math.trunc(totalAttempts);
  const safeCorrect = Math.min(Math.trunc(correctCount), safeTotal);
  if (safeTotal <= 0 || safeCorrect <= 0) {
    return 'tricky';
  }
  if (safeCorrect * 5 >= safeTotal * 4) {
    if (steadyMode && steadyOrigin === 'scaffold') {
      return 'graduate';
    }
    return 'strong';
  }
  if (safeCorrect * 5 >= safeTotal * 2) {
    return 'growing';
  }
  return 'tricky';
}

function chooseFeedbackHint(params: {
  readonly correct: boolean;
  readonly pickedAnswer: number;
  readonly round: SubitizingRoundSpec;
  readonly stimulus: StimulusSpec;
  readonly diagnosticCode: DiagnosticCode | null;
  readonly queuedRemediationRound: SubitizingRoundSpec | null;
}): FeedbackHintKind {
  const { correct, pickedAnswer, round, stimulus, diagnosticCode, queuedRemediationRound } = params;

  if (diagnosticCode === 'serial-counting-regression' && queuedRemediationRound !== null) {
    return queuedRemediationRound.targetCount < round.targetCount ? 'step-down' : 'tidy-retry';
  }

  if (correct) {
    if (round.band === 'transfer' || round.remediationFor === 'canonical-rigidity') {
      return 'layout-confirm';
    }
    if (stimulus.parts !== null) {
      return 'parts-confirm';
    }
    return 'small-confirm';
  }

  if (
    round.emptyWellOutline === true &&
    round.layout === 'ten-frame' &&
    pickedAnswer === 10 - round.targetCount
  ) {
    return 'miss-empty-spots';
  }

  if (stimulus.parts !== null) {
    if (
      !isSteadyTaskRound(round) &&
      round.uniformStimulusColor !== true &&
      (pickedAnswer === stimulus.parts[0] || pickedAnswer === stimulus.parts[1])
    ) {
      return 'miss-single-part';
    }
    return 'miss-parts';
  }
  return 'miss-reveal';
}

export interface InitSubitizingOptions {
  readonly spec?: SubitizingLessonSpec;
  readonly seed?: number;
  readonly prefersReducedMotion?: boolean;
  readonly initialSteadyMode?: boolean;
  readonly initialSteadyOrigin?: SteadyOrigin;
  readonly sessionNumber?: number;
}

export function isFillToTargetRound(round: SubitizingRoundSpec): boolean {
  return round.taskMode === 'fill-to-target';
}

export function isVisualMatchRound(round: SubitizingRoundSpec): boolean {
  return round.taskMode === 'visual-match';
}

export function isBuildOtherWayRound(round: SubitizingRoundSpec): boolean {
  return round.taskMode === 'build-other-way';
}

export function isConstructiveRound(round: SubitizingRoundSpec): boolean {
  return round.taskMode === 'fill-to-target' || round.taskMode === 'build-other-way';
}

export function isSteadyTaskRound(round: SubitizingRoundSpec): boolean {
  return (
    round.taskMode === 'fill-to-target' ||
    round.taskMode === 'visual-match' ||
    round.taskMode === 'build-other-way'
  );
}

export function canRetryOnMiss(state: SubitizingState, round: SubitizingRoundSpec): boolean {
  return state.roundAttempt === 1 && !isVisualMatchRound(round);
}

function chooseRetryHintKind(
  state: SubitizingState,
  round: SubitizingRoundSpec,
): 'retry-flash' | 'retry-steady' | 'retry-constructive' {
  if (isConstructiveRound(round)) {
    return 'retry-constructive';
  }
  return state.steadyMode ? 'retry-steady' : 'retry-flash';
}

export function buildRoundStimulus(round: SubitizingRoundSpec, seed: number): StimulusSpec {
  if (isFillToTargetRound(round) && round.wholeCount !== undefined) {
    const parts =
      round.parts ??
      (round.givenPart !== undefined
        ? ([round.givenPart, round.wholeCount - round.givenPart] as const)
        : undefined);
    return generateStimulus(
      {
        ...round,
        targetCount: round.wholeCount,
        ...(parts !== undefined ? { parts } : {}),
      },
      seed,
    );
  }
  return generateStimulus(round, seed);
}

export function hasStartedPractice(state: SubitizingState): boolean {
  return (
    state.hasStartedPractice === true ||
    state.roundIndex > 0 ||
    state.attempts.length > 0 ||
    state.feedback !== null ||
    state.phase !== 'teach'
  );
}

function resolveNonCollidingTeachSpec(
  base: SubitizingTeachSpec,
  round: SubitizingRoundSpec,
): SubitizingTeachSpec {
  const normalizedBase: SubitizingTeachSpec = {
    ...base,
    ctaLabel: 'Back to Practice',
  };

  if (base.layout === 'five-frame') {
    if (isFillToTargetRound(round)) {
      if (round.givenPart === 1 && round.targetCount === 4) {
        return {
          ...normalizedBase,
          id: `${base.id}-alt-fill-3-2`,
          targetCount: 5,
          parts: [3, 2],
          step1Caption: 'First, 3 green counters.',
          caption: "3 and 2 fill the whole row. That's 5!",
        };
      }
      return {
        ...normalizedBase,
        id: `${base.id}-alt-fill-1-4`,
        targetCount: 5,
        parts: [1, 4],
        step1Caption: 'First, 1 green counter.',
        caption: "1 and 4 fill the whole row. That's 5!",
      };
    }

    if (round.targetCount === base.targetCount) {
      if (base.targetCount === 5) {
        return {
          ...normalizedBase,
          id: `${base.id}-alt-4`,
          targetCount: 4,
          parts: [3, 1],
          step1Caption: 'First, 3 green counters.',
          caption: "3 and 1 leave 1 open spot. That's 4!",
        };
      }
      return {
        ...normalizedBase,
        id: `${base.id}-alt-5`,
        targetCount: 5,
        parts: [3, 2],
        step1Caption: 'First, 3 green counters.',
        caption: "3 and 2 fill the whole row. That's 5!",
      };
    }

    return normalizedBase;
  }

  if (base.layout === 'ten-frame') {
    const activeTotal = round.wholeCount ?? round.targetCount;
    if (activeTotal === base.targetCount) {
      if (base.targetCount === 6) {
        return {
          ...normalizedBase,
          id: `${base.id}-alt-7`,
          targetCount: 7,
          parts: [5, 2],
          step1Caption: 'First, a full top row of 5.',
          caption: 'A full top row is 5. Two more on the bottom make 7!',
        };
      }
      return {
        ...normalizedBase,
        id: `${base.id}-alt-6`,
        targetCount: 6,
        parts: [5, 1],
        step1Caption: 'First, a full top row of 5.',
        caption: 'A full top row is 5. One more on the bottom makes 6!',
      };
    }
    return normalizedBase;
  }

  if (base.layout === 'twin-frame') {
    const activeWhole = round.wholeCount ?? round.targetCount;
    if (activeWhole === base.targetCount) {
      if (base.targetCount === 4) {
        return {
          ...normalizedBase,
          id: `${base.id}-alt-5`,
          targetCount: 5,
          referenceParts: [3, 2],
          parts: [4, 1],
          step1Caption: 'First, 3 and 2 make 5.',
          caption: 'Different parts, same total: 3 and 2 is 5, and 4 and 1 is 5.',
        };
      }
      return {
        ...normalizedBase,
        id: `${base.id}-alt-4`,
        targetCount: 4,
        referenceParts: [2, 2],
        parts: [3, 1],
        step1Caption: 'First, 2 and 2 make 4.',
        caption: 'Different parts, same total: 2 and 2 is 4, and 3 and 1 is 4.',
      };
    }
    return normalizedBase;
  }

  return normalizedBase;
}

export function getActiveTeachSpec(state: SubitizingState): SubitizingTeachSpec | null {
  const primary = state.spec.teach ?? null;
  if (primary === null) {
    return null;
  }
  if (!hasStartedPractice(state)) {
    return primary;
  }
  const round = getCurrentRound(state);
  const variants = state.spec.teachVariants;
  const matched = variants?.find((variant) => variant.layout === round.layout) ?? primary;
  return resolveNonCollidingTeachSpec(matched, round);
}

/**
 * Returns the stimulus to display for the current state and phase:
 * - Teach phase renders the worked-example frame for `teachStep`.
 * - Final feedback always reveals the canonical two-color decomposition (and both twin trays with lit equals).
 * - Non-spoiling retry feedback veils Flash keypad rounds (`null`), keeps unspoiled steady stimuli
 *   visible without color splits or part hints, and preserves learner-placed counters on constructive rounds.
 * - Visual-match rounds hide the target comparison tray until feedback.
 * - Constructive `fill-to-target` and `build-other-way` rounds display locked Group A counters plus learner-placed Group B counters.
 * - `uniformStimulusColor` rounds mask Group B as Group A during stimulus flash/ask and reveal on final feedback.
 */
export function getVisibleStimulus(state: SubitizingState): StimulusSpec | null {
  if (state.phase === 'teach') {
    const activeTeach = getActiveTeachSpec(state);
    if (activeTeach !== null) {
      return buildTeachStimulus(activeTeach, state.teachStep);
    }
  }

  const isRetryFeedback = state.phase === 'feedback' && state.feedback?.isRetry === true;

  if ((state.phase === 'feedback' && !isRetryFeedback) || state.phase === 'complete') {
    return state.stimulus;
  }

  const round = getCurrentRound(state);

  if (isRetryFeedback && !state.steadyMode && !isSteadyTaskRound(round)) {
    return null;
  }

  if (isVisualMatchRound(round) && state.stimulus.kind === 'twin-frame') {
    return {
      ...state.stimulus,
      showTargetTray: false,
      equalsLit: false,
    };
  }

  if (
    isBuildOtherWayRound(round) &&
    round.givenPart !== undefined &&
    state.stimulus.kind === 'twin-frame'
  ) {
    const givenPart = round.givenPart;
    const placed = new Set(state.placedWellIndices);
    const liveTotal = givenPart + state.placedWellIndices.length;
    const cells = state.stimulus.targetFrame.cells.map((cell) => {
      if (cell.index < givenPart) {
        return { index: cell.index, group: 'A' as const };
      }
      if (placed.has(cell.index)) {
        return { index: cell.index, group: 'B' as const };
      }
      return { index: cell.index, group: null };
    });
    return {
      ...state.stimulus,
      targetFrame: {
        ...state.stimulus.targetFrame,
        targetCount: liveTotal,
        parts: null,
        cells,
      },
      showTargetTray: true,
      equalsLit: isRetryFeedback ? false : liveTotal === state.stimulus.wholeCount,
    };
  }

  if (
    isFillToTargetRound(round) &&
    round.givenPart !== undefined &&
    (state.stimulus.kind === 'five-frame' || state.stimulus.kind === 'ten-frame')
  ) {
    const givenPart = round.givenPart;
    const placed = new Set(state.placedWellIndices);
    const cells = state.stimulus.cells.map((cell) => {
      if (cell.index < givenPart) {
        return { index: cell.index, group: 'A' as const };
      }
      if (placed.has(cell.index)) {
        return { index: cell.index, group: 'B' as const };
      }
      return { index: cell.index, group: null };
    });
    return {
      ...state.stimulus,
      targetCount: givenPart + state.placedWellIndices.length,
      parts: null,
      cells,
    };
  }

  if (round.uniformStimulusColor === true) {
    if (state.stimulus.kind === 'five-frame' || state.stimulus.kind === 'ten-frame') {
      return {
        ...state.stimulus,
        parts: isRetryFeedback ? null : state.stimulus.parts,
        cells: state.stimulus.cells.map((cell) => ({
          index: cell.index,
          group: cell.group !== null ? ('A' as const) : null,
        })),
      };
    }
    if (state.stimulus.kind === 'dots') {
      return {
        ...state.stimulus,
        parts: isRetryFeedback ? null : state.stimulus.parts,
        tokens: state.stimulus.tokens.map((token) => ({
          ...token,
          group: 'A' as const,
        })),
      };
    }
  }

  if (isRetryFeedback && state.stimulus.kind !== 'twin-frame') {
    return {
      ...state.stimulus,
      parts: null,
    };
  }

  return state.stimulus;
}

export function buildTeachStimulus(teach: SubitizingTeachSpec, step: TeachStep): StimulusSpec {
  if (teach.layout === 'twin-frame') {
    const maxKeys: 5 | 10 = teach.targetCount <= 5 ? 5 : 10;
    const base = generateStimulus(
      {
        id: `${teach.id}-step-${step}`,
        layout: 'twin-frame',
        taskMode: 'build-other-way',
        targetCount: teach.targetCount,
        wholeCount: teach.targetCount,
        referenceParts: teach.referenceParts,
        parts: teach.parts,
        maxKeys,
        shape: teach.shape,
        flashMs: 0,
        band: 'conceptual',
      },
      1,
    );
    if (base.kind === 'twin-frame') {
      return {
        ...base,
        showTargetTray: step === 2,
        equalsLit: step === 2,
      };
    }
    return base;
  }

  const maxKeys: 5 | 10 = teach.layout === 'five-frame' ? 5 : 10;
  if (step === 1) {
    return generateStimulus(
      {
        id: `${teach.id}-step-1`,
        layout: teach.layout,
        targetCount: teach.parts[0],
        maxKeys,
        shape: teach.shape,
        flashMs: 1000,
        band: 'conceptual',
      },
      1,
    );
  }
  return generateStimulus(
    {
      id: `${teach.id}-step-2`,
      layout: teach.layout,
      targetCount: teach.targetCount,
      parts: teach.parts,
      maxKeys,
      shape: teach.shape,
      flashMs: 1000,
      band: 'conceptual',
    },
    1,
  );
}

export function initSubitizing(options: InitSubitizingOptions = {}): SubitizingTransition {
  const spec = options.spec ?? SUBITIZING_DEFAULT_SPEC;
  if (!Array.isArray(spec.rounds) || spec.rounds.length === 0) {
    throw new Error(
      'Cannot initialize subitizing engine: lesson spec must contain at least one round.',
    );
  }
  const baseSeed = normalizeSeed(options.seed ?? 1);
  const sessionNumber =
    typeof options.sessionNumber === 'number' && Number.isInteger(options.sessionNumber)
      ? Math.max(1, options.sessionNumber)
      : 1;
  const prefersReducedMotion = Boolean(options.prefersReducedMotion);

  const steadyMode =
    options.initialSteadyMode === undefined
      ? prefersReducedMotion
      : Boolean(options.initialSteadyMode);
  let steadyOrigin: SteadyOrigin;

  if (!steadyMode) {
    steadyOrigin = 'none';
  } else if (prefersReducedMotion) {
    steadyOrigin = 'reduced-motion';
  } else if (
    options.initialSteadyOrigin === 'manual' ||
    options.initialSteadyOrigin === 'scaffold'
  ) {
    steadyOrigin = options.initialSteadyOrigin;
  } else {
    steadyOrigin = 'manual';
  }

  const rounds = [...spec.rounds];
  const firstRound = rounds[0];
  const stimulus = buildRoundStimulus(firstRound, deriveRoundSeed(baseSeed, 0, sessionNumber));
  const startInTeach = spec.teach !== undefined && sessionNumber === 1;
  const teachStep: TeachStep = prefersReducedMotion || steadyMode ? 2 : 1;
  const phase: SubitizingPhase = startInTeach
    ? 'teach'
    : steadyMode || isSteadyTaskRound(firstRound)
      ? 'awaiting-answer'
      : 'ready';

  const state: SubitizingState = {
    spec,
    baseSeed,
    sessionNumber,
    rounds,
    roundIndex: 0,
    roundAttempt: 1,
    firstAttemptDiagnostic: null,
    remediationCount: 0,
    phase,
    hasStartedPractice: !startInTeach,
    teachStep,
    stimulus,
    placedWellIndices: [],
    selectedChoiceId: null,
    steadyMode,
    steadyOrigin,
    prefersReducedMotion,
    peekCount: 0,
    showSteadyNudge: false,
    feedback: null,
    attempts: [],
    correctCount: 0,
    vfxTriggerCount: 0,
    completionTier: null,
  };

  return { state, effects: [] };
}

export function getCurrentRound(state: SubitizingState): SubitizingRoundSpec {
  return state.rounds[state.roundIndex];
}

function evaluateSubmittedAnswer(
  state: SubitizingState,
  round: SubitizingRoundSpec,
  answer: number,
  rawLatencyMs: unknown,
  selectedChoiceId?: VisualMatchChoiceId,
): SubitizingTransition {
  const latencyMs = sanitizeLatencyMs(rawLatencyMs);
  const correct = answer === round.targetCount;
  const isSteadyTask = isSteadyTaskRound(round);
  const classifiedDiagnostic = classifyAttempt({
    round,
    answeredCount: answer,
    peekCount: state.peekCount,
    latencyMs,
    usedSteadyMode: state.steadyMode || isSteadyTask,
    priorAttempts: state.attempts,
  });

  if (!correct && canRetryOnMiss(state, round)) {
    const retryFeedback: FeedbackSummary = {
      correct: false,
      isRetry: true,
      pickedAnswer: answer,
      expectedAnswer: round.targetCount,
      parts: null,
      hintKind: chooseRetryHintKind(state, round),
      diagnosticCode: classifiedDiagnostic,
    };

    return {
      state: {
        ...state,
        phase: 'feedback',
        firstAttemptDiagnostic: classifiedDiagnostic,
        selectedChoiceId: null,
        showSteadyNudge: false,
        feedback: retryFeedback,
      },
      effects: [],
    };
  }

  const fallbackDiagnostic =
    !correct &&
    state.firstAttemptDiagnostic != null &&
    !(
      state.firstAttemptDiagnostic === 'serial-counting-regression' &&
      (state.steadyMode || isSteadyTask)
    )
      ? state.firstAttemptDiagnostic
      : null;
  const diagnosticCode = classifiedDiagnostic ?? fallbackDiagnostic;

  const canInsertRemediation =
    diagnosticCode !== null &&
    round.band !== 'remediation' &&
    state.remediationCount < state.spec.maxRemediationRounds;

  let nextRounds = state.rounds;
  let nextRemediationCount = state.remediationCount;
  let queuedRemediationRound: SubitizingRoundSpec | null = null;

  if (canInsertRemediation) {
    const candidate = buildRemediationRound(
      diagnosticCode,
      round,
      state.remediationCount + 1,
      state.spec.timing,
    );
    const upcomingRound = state.rounds[state.roundIndex + 1];
    const duplicatesUpcoming =
      upcomingRound !== undefined &&
      upcomingRound.layout === candidate.layout &&
      upcomingRound.targetCount === candidate.targetCount &&
      upcomingRound.shape === candidate.shape &&
      (upcomingRound.taskMode ?? 'keypad') === (candidate.taskMode ?? 'keypad');

    if (!duplicatesUpcoming) {
      nextRemediationCount = state.remediationCount + 1;
      queuedRemediationRound = candidate;
      nextRounds = [
        ...state.rounds.slice(0, state.roundIndex + 1),
        candidate,
        ...state.rounds.slice(state.roundIndex + 1),
      ];
    }
  }

  const attempt: AttemptRecord = {
    roundId: round.id,
    layout: round.layout,
    band: round.band,
    targetCount: round.targetCount,
    answeredCount: answer,
    correct,
    peekCount: state.peekCount,
    latencyMs,
    usedSteadyMode: state.steadyMode,
    diagnosticCode,
  };

  const hintKind = chooseFeedbackHint({
    correct,
    pickedAnswer: answer,
    round,
    stimulus: state.stimulus,
    diagnosticCode,
    queuedRemediationRound,
  });
  const customTitle = !correct && round.missTitle !== undefined ? round.missTitle : undefined;
  const customSubtitle =
    hintKind === 'step-down' ||
    hintKind === 'tidy-retry' ||
    hintKind === 'miss-single-part' ||
    hintKind === 'miss-empty-spots'
      ? undefined
      : correct
        ? round.correctFeedback
        : round.missFeedback;

  const feedback: FeedbackSummary = {
    correct,
    isRetry: false,
    pickedAnswer: answer,
    expectedAnswer: round.targetCount,
    parts: state.stimulus.parts,
    hintKind,
    diagnosticCode,
    ...(customTitle !== undefined ? { customTitle } : {}),
    ...(customSubtitle !== undefined ? { customSubtitle } : {}),
    ...(selectedChoiceId !== undefined ? { selectedChoiceId } : {}),
  };

  const nextCorrectCount = correct ? state.correctCount + 1 : state.correctCount;
  const nextVfxCount = correct ? state.vfxTriggerCount + 1 : state.vfxTriggerCount;

  const effects: SubitizingEffect[] = correct
    ? [{ type: 'TriggerBurstVfx', answer, triggerCount: nextVfxCount }]
    : [];

  return {
    state: {
      ...state,
      rounds: nextRounds,
      remediationCount: nextRemediationCount,
      firstAttemptDiagnostic: null,
      phase: 'feedback',
      selectedChoiceId: selectedChoiceId ?? null,
      showSteadyNudge: false,
      feedback,
      attempts: [...state.attempts, attempt],
      correctCount: nextCorrectCount,
      vfxTriggerCount: nextVfxCount,
    },
    effects,
  };
}

function exitTeachToPractice(state: SubitizingState): SubitizingTransition {
  if (state.phase !== 'teach') {
    return { state, effects: [] };
  }
  if (state.feedback !== null) {
    return {
      state: { ...state, phase: 'feedback', hasStartedPractice: true },
      effects: [],
    };
  }
  const round = getCurrentRound(state);
  const preserveMidRound = hasStartedPractice(state);
  const initialResetFields = preserveMidRound
    ? {}
    : {
        roundAttempt: 1 as const,
        firstAttemptDiagnostic: null,
        placedWellIndices: [] as readonly number[],
        selectedChoiceId: null,
      };

  if (state.steadyMode || isSteadyTaskRound(round)) {
    return {
      state: {
        ...state,
        ...initialResetFields,
        phase: 'awaiting-answer',
        hasStartedPractice: true,
      },
      effects: [],
    };
  }
  return {
    state: {
      ...state,
      ...initialResetFields,
      phase: 'flashing',
      hasStartedPractice: true,
    },
    effects: [{ type: 'ScheduleFlashTimer', durationMs: round.flashMs }],
  };
}

export function updateSubitizing(state: SubitizingState, msg: SubitizingMsg): SubitizingTransition {
  switch (msg.type) {
    case 'AdvanceTeach': {
      if (state.phase !== 'teach' || state.teachStep === 2) {
        return { state, effects: [] };
      }
      const isInitialTeach = !hasStartedPractice(state);
      return {
        state: {
          ...state,
          teachStep: 2,
          ...(isInitialTeach ? { roundAttempt: 1 as const, firstAttemptDiagnostic: null } : {}),
        },
        effects: [],
      };
    }

    case 'StepBackTeach': {
      if (state.phase !== 'teach' || state.teachStep !== 2) {
        return { state, effects: [] };
      }
      return {
        state: {
          ...state,
          teachStep: 1,
        },
        effects: [],
      };
    }

    case 'StartPractice':
    case 'SkipTeach': {
      return exitTeachToPractice(state);
    }

    case 'OpenTeach': {
      if (
        getActiveTeachSpec(state) === null ||
        state.phase === 'teach' ||
        state.phase === 'complete'
      ) {
        return { state, effects: [] };
      }
      const effects: SubitizingEffect[] =
        state.phase === 'flashing' ? [{ type: 'CancelFlashTimer' }] : [];
      return {
        state: {
          ...state,
          phase: 'teach',
          hasStartedPractice: true,
          teachStep: state.prefersReducedMotion || state.steadyMode ? 2 : 1,
          showSteadyNudge: false,
        },
        effects,
      };
    }

    case 'StartFlash': {
      const round = getCurrentRound(state);
      if (state.phase !== 'ready' || state.steadyMode || isSteadyTaskRound(round)) {
        return { state, effects: [] };
      }
      return {
        state: { ...state, phase: 'flashing' },
        effects: [{ type: 'ScheduleFlashTimer', durationMs: round.flashMs }],
      };
    }

    case 'FlashElapsed': {
      if (state.phase !== 'flashing') {
        return { state, effects: [] };
      }
      return {
        state: { ...state, phase: 'awaiting-answer' },
        effects: [],
      };
    }

    case 'PeekAgain': {
      const round = getCurrentRound(state);
      if (state.phase !== 'awaiting-answer' || state.steadyMode || isSteadyTaskRound(round)) {
        return { state, effects: [] };
      }
      const nextPeekCount = state.peekCount + 1;
      const shouldShowNudge =
        state.showSteadyNudge || nextPeekCount === SERIAL_COUNTING_PEEK_THRESHOLD;

      return {
        state: {
          ...state,
          phase: 'flashing',
          peekCount: nextPeekCount,
          showSteadyNudge: shouldShowNudge,
        },
        effects: [{ type: 'ScheduleFlashTimer', durationMs: round.flashMs }],
      };
    }

    case 'ToggleWell': {
      if (state.phase !== 'awaiting-answer') {
        return { state, effects: [] };
      }
      const round = getCurrentRound(state);
      if (
        !isConstructiveRound(round) ||
        round.givenPart === undefined ||
        round.wholeCount === undefined
      ) {
        return { state, effects: [] };
      }
      const maxWellExclusive = isBuildOtherWayRound(round)
        ? state.stimulus.kind === 'twin-frame'
          ? state.stimulus.targetFrame.cells.length
          : round.wholeCount <= 5
            ? 5
            : 10
        : round.wholeCount;
      if (
        typeof msg.wellIndex !== 'number' ||
        !Number.isInteger(msg.wellIndex) ||
        msg.wellIndex < round.givenPart ||
        msg.wellIndex >= maxWellExclusive
      ) {
        return { state, effects: [] };
      }
      const exists = state.placedWellIndices.includes(msg.wellIndex);
      const nextPlaced = exists
        ? state.placedWellIndices.filter((index) => index !== msg.wellIndex)
        : [...state.placedWellIndices, msg.wellIndex].sort((a, b) => a - b);
      return {
        state: { ...state, placedWellIndices: nextPlaced },
        effects: [],
      };
    }

    case 'ClearPlaced': {
      if (state.phase !== 'awaiting-answer') {
        return { state, effects: [] };
      }
      const round = getCurrentRound(state);
      if (!isConstructiveRound(round) || state.placedWellIndices.length === 0) {
        return { state, effects: [] };
      }
      return {
        state: { ...state, placedWellIndices: [] },
        effects: [],
      };
    }

    case 'CheckConstructive': {
      if (state.phase !== 'awaiting-answer') {
        return { state, effects: [] };
      }
      const round = getCurrentRound(state);
      if (!isConstructiveRound(round) || state.placedWellIndices.length === 0) {
        return { state, effects: [] };
      }
      return evaluateSubmittedAnswer(
        state,
        round,
        state.placedWellIndices.length,
        msg.latencyMs ?? msg.nowMs,
      );
    }

    case 'SelectMatchChoice': {
      if (state.phase !== 'awaiting-answer') {
        return { state, effects: [] };
      }
      const round = getCurrentRound(state);
      if (!isVisualMatchRound(round) || state.stimulus.kind !== 'twin-frame') {
        return { state, effects: [] };
      }
      if (msg.choiceId !== 'match' && msg.choiceId !== 'distractor') {
        return { state, effects: [] };
      }
      const choices = state.stimulus.matchChoices;
      if (!choices) {
        return { state, effects: [] };
      }
      const chosen = choices.find((choice) => choice.id === msg.choiceId);
      if (!chosen) {
        return { state, effects: [] };
      }
      const wholeCount = round.wholeCount ?? round.targetCount;
      const pickedAnswer = chosen.isMatch ? wholeCount : chosen.total;
      return evaluateSubmittedAnswer(state, round, pickedAnswer, msg.latencyMs, msg.choiceId);
    }

    case 'SubmitAnswer': {
      if (state.phase !== 'awaiting-answer') {
        return { state, effects: [] };
      }
      const round = getCurrentRound(state);
      if (isVisualMatchRound(round)) {
        return { state, effects: [] };
      }
      if (
        typeof msg.answer !== 'number' ||
        !Number.isInteger(msg.answer) ||
        msg.answer < 1 ||
        msg.answer > round.maxKeys
      ) {
        return { state, effects: [] };
      }

      return evaluateSubmittedAnswer(state, round, msg.answer, msg.latencyMs);
    }

    case 'RetryRound': {
      if (state.phase !== 'feedback' || state.feedback?.isRetry !== true) {
        return { state, effects: [] };
      }
      const round = getCurrentRound(state);
      const isFlashKeypad = !state.steadyMode && !isSteadyTaskRound(round);
      const shouldShowNudge =
        isFlashKeypad && state.feedback.diagnosticCode === 'serial-counting-regression';

      if (isFlashKeypad) {
        return {
          state: {
            ...state,
            roundAttempt: 2,
            phase: 'flashing',
            feedback: null,
            selectedChoiceId: null,
            showSteadyNudge: shouldShowNudge,
          },
          effects: [{ type: 'ScheduleFlashTimer', durationMs: round.flashMs }],
        };
      }

      return {
        state: {
          ...state,
          roundAttempt: 2,
          phase: 'awaiting-answer',
          feedback: null,
          selectedChoiceId: null,
          showSteadyNudge: false,
        },
        effects: [],
      };
    }

    case 'AdvanceRound': {
      if (state.phase !== 'feedback' || state.feedback?.isRetry === true) {
        return { state, effects: [] };
      }
      const nextIndex = state.roundIndex + 1;
      if (nextIndex >= state.rounds.length) {
        const tier = computeCompletionTier({
          correctCount: state.correctCount,
          totalAttempts: state.attempts.length,
          steadyMode: state.steadyMode,
          steadyOrigin: state.steadyOrigin,
        });
        const celebrateStars = tier === 'strong' || tier === 'graduate';
        const nextVfxCount = celebrateStars ? state.vfxTriggerCount + 1 : state.vfxTriggerCount;
        const effects: SubitizingEffect[] = celebrateStars
          ? [
              {
                type: 'TriggerCompletionStars',
                poolIndex: (state.sessionNumber - 1 + nextVfxCount) % PRECOMPUTED_STAR_POOL_SIZE,
              },
            ]
          : [];

        return {
          state: {
            ...state,
            roundAttempt: 1,
            firstAttemptDiagnostic: null,
            phase: 'complete',
            feedback: null,
            showSteadyNudge: false,
            vfxTriggerCount: nextVfxCount,
            completionTier: tier,
          },
          effects,
        };
      }

      const nextRound = state.rounds[nextIndex];
      const nextStimulus = buildRoundStimulus(
        nextRound,
        deriveRoundSeed(state.baseSeed, nextIndex, state.sessionNumber),
      );

      if (state.steadyMode || isSteadyTaskRound(nextRound)) {
        return {
          state: {
            ...state,
            roundIndex: nextIndex,
            roundAttempt: 1,
            firstAttemptDiagnostic: null,
            phase: 'awaiting-answer',
            stimulus: nextStimulus,
            placedWellIndices: [],
            selectedChoiceId: null,
            peekCount: 0,
            showSteadyNudge: false,
            feedback: null,
          },
          effects: [],
        };
      }

      return {
        state: {
          ...state,
          roundIndex: nextIndex,
          roundAttempt: 1,
          firstAttemptDiagnostic: null,
          phase: 'flashing',
          stimulus: nextStimulus,
          placedWellIndices: [],
          selectedChoiceId: null,
          peekCount: 0,
          showSteadyNudge: false,
          feedback: null,
        },
        effects: [{ type: 'ScheduleFlashTimer', durationMs: nextRound.flashMs }],
      };
    }

    case 'SetSteadyMode': {
      if (msg.enabled) {
        const nextPrefersReducedMotion =
          state.prefersReducedMotion || msg.origin === 'reduced-motion';
        const nextOrigin: SteadyOrigin = nextPrefersReducedMotion
          ? 'reduced-motion'
          : state.steadyMode && state.steadyOrigin === 'manual' && msg.origin === 'scaffold'
            ? 'manual'
            : msg.origin;
        const currentRound = getCurrentRound(state);
        const nextPhase =
          state.phase === 'ready' || state.phase === 'flashing' ? 'awaiting-answer' : state.phase;
        const nextTeachStep: TeachStep = state.phase === 'teach' ? 2 : state.teachStep;
        const nextFeedback =
          state.feedback?.isRetry === true &&
          !isConstructiveRound(currentRound) &&
          state.feedback.hintKind !== 'retry-steady'
            ? { ...state.feedback, hintKind: 'retry-steady' as const }
            : state.feedback;
        const nextCompletionTier =
          state.phase === 'complete'
            ? computeCompletionTier({
                correctCount: state.correctCount,
                totalAttempts: state.attempts.length,
                steadyMode: true,
                steadyOrigin: nextOrigin,
              })
            : state.completionTier;
        const effects: SubitizingEffect[] = [];
        if (state.phase === 'flashing') {
          effects.push({ type: 'CancelFlashTimer' });
        }
        if (!state.steadyMode && !nextPrefersReducedMotion && nextOrigin === 'scaffold') {
          effects.push({ type: 'HighlightSteadyControl' });
        }

        if (
          state.steadyMode &&
          state.steadyOrigin === nextOrigin &&
          state.prefersReducedMotion === nextPrefersReducedMotion &&
          state.phase === nextPhase &&
          state.teachStep === nextTeachStep &&
          state.feedback === nextFeedback &&
          !state.showSteadyNudge &&
          state.completionTier === nextCompletionTier &&
          effects.length === 0
        ) {
          return { state, effects: [] };
        }

        return {
          state: {
            ...state,
            steadyMode: true,
            steadyOrigin: nextOrigin,
            prefersReducedMotion: nextPrefersReducedMotion,
            showSteadyNudge: false,
            phase: nextPhase,
            teachStep: nextTeachStep,
            feedback: nextFeedback,
            completionTier: nextCompletionTier,
          },
          effects,
        };
      }

      if (!state.steadyMode) {
        return { state, effects: [] };
      }

      const currentRound = getCurrentRound(state);
      const nextPhase =
        state.phase === 'awaiting-answer' && !isSteadyTaskRound(currentRound)
          ? 'ready'
          : state.phase;
      const nextFeedback =
        state.feedback?.isRetry === true &&
        !isConstructiveRound(currentRound) &&
        state.feedback.hintKind !== 'retry-flash'
          ? { ...state.feedback, hintKind: 'retry-flash' as const }
          : state.feedback;
      const nextCompletionTier =
        state.phase === 'complete'
          ? computeCompletionTier({
              correctCount: state.correctCount,
              totalAttempts: state.attempts.length,
              steadyMode: false,
              steadyOrigin: 'none',
            })
          : state.completionTier;
      return {
        state: {
          ...state,
          steadyMode: false,
          steadyOrigin: 'none',
          phase: nextPhase,
          feedback: nextFeedback,
          completionTier: nextCompletionTier,
        },
        effects: state.phase === 'flashing' ? [{ type: 'CancelFlashTimer' }] : [],
      };
    }

    case 'DismissSteadyNudge': {
      if (!state.showSteadyNudge) {
        return { state, effects: [] };
      }
      return {
        state: { ...state, showSteadyNudge: false },
        effects: [],
      };
    }

    case 'Restart': {
      const restarted = initSubitizing({
        spec: state.spec,
        seed: msg.nextSeed ?? state.baseSeed,
        prefersReducedMotion: state.prefersReducedMotion,
        initialSteadyMode: state.steadyMode,
        initialSteadyOrigin: state.steadyOrigin,
        sessionNumber: state.sessionNumber + 1,
      });
      return {
        state: restarted.state,
        effects: [{ type: 'CancelFlashTimer' }],
      };
    }

    case 'TrySteadyAndRestart': {
      const origin: SteadyOrigin = state.prefersReducedMotion
        ? 'reduced-motion'
        : state.steadyMode && state.steadyOrigin === 'manual'
          ? 'manual'
          : 'scaffold';
      const restarted = initSubitizing({
        spec: state.spec,
        seed: msg.nextSeed ?? state.baseSeed,
        prefersReducedMotion: state.prefersReducedMotion,
        initialSteadyMode: true,
        initialSteadyOrigin: origin,
        sessionNumber: state.sessionNumber + 1,
      });
      const effects: SubitizingEffect[] = [{ type: 'CancelFlashTimer' }];
      if (!state.steadyMode && !state.prefersReducedMotion) {
        effects.push({ type: 'HighlightSteadyControl' });
      }
      return {
        state: restarted.state,
        effects,
      };
    }

    case 'GraduateToFlashAndRestart': {
      if (state.prefersReducedMotion || !state.steadyMode || state.steadyOrigin !== 'scaffold') {
        return { state, effects: [] };
      }
      const restarted = initSubitizing({
        spec: state.spec,
        seed: msg.nextSeed ?? state.baseSeed,
        prefersReducedMotion: state.prefersReducedMotion,
        initialSteadyMode: false,
        initialSteadyOrigin: 'none',
        sessionNumber: state.sessionNumber + 1,
      });
      return {
        state: restarted.state,
        effects: [{ type: 'CancelFlashTimer' }, { type: 'HighlightSteadyControl' }],
      };
    }

    default:
      return assertNever(msg);
  }
}
