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
  readonly round: SubitizingRoundSpec;
  readonly stimulus: StimulusSpec;
  readonly diagnosticCode: DiagnosticCode | null;
  readonly queuedRemediation: boolean;
}): FeedbackHintKind {
  const { correct, round, stimulus, diagnosticCode, queuedRemediation } = params;

  if (diagnosticCode === 'serial-counting-regression' && queuedRemediation) {
    return 'step-down';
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

  if (stimulus.parts !== null) {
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

export function buildTeachStimulus(teach: SubitizingTeachSpec, step: TeachStep): StimulusSpec {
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
  const stimulus = generateStimulus(firstRound, deriveRoundSeed(baseSeed, 0, sessionNumber));
  const startInTeach = spec.teach !== undefined && sessionNumber === 1;
  const teachStep: TeachStep = prefersReducedMotion || steadyMode ? 2 : 1;
  const phase: SubitizingPhase = startInTeach ? 'teach' : steadyMode ? 'awaiting-answer' : 'ready';

  const state: SubitizingState = {
    spec,
    baseSeed,
    sessionNumber,
    rounds,
    roundIndex: 0,
    remediationCount: 0,
    phase,
    teachStep,
    stimulus,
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

export function updateSubitizing(state: SubitizingState, msg: SubitizingMsg): SubitizingTransition {
  switch (msg.type) {
    case 'AdvanceTeach': {
      if (state.phase !== 'teach' || state.teachStep === 2) {
        return { state, effects: [] };
      }
      return {
        state: { ...state, teachStep: 2 },
        effects: [],
      };
    }

    case 'StartPractice': {
      if (state.phase !== 'teach') {
        return { state, effects: [] };
      }
      if (state.feedback !== null) {
        return {
          state: { ...state, phase: 'feedback' },
          effects: [],
        };
      }
      if (state.steadyMode) {
        return {
          state: { ...state, phase: 'awaiting-answer' },
          effects: [],
        };
      }
      const round = getCurrentRound(state);
      return {
        state: { ...state, phase: 'flashing' },
        effects: [{ type: 'ScheduleFlashTimer', durationMs: round.flashMs }],
      };
    }

    case 'OpenTeach': {
      if (state.spec.teach === undefined || state.phase === 'teach' || state.phase === 'complete') {
        return { state, effects: [] };
      }
      const effects: SubitizingEffect[] =
        state.phase === 'flashing' ? [{ type: 'CancelFlashTimer' }] : [];
      return {
        state: {
          ...state,
          phase: 'teach',
          teachStep: state.prefersReducedMotion || state.steadyMode ? 2 : 1,
          showSteadyNudge: false,
        },
        effects,
      };
    }

    case 'StartFlash': {
      if (state.phase !== 'ready' || state.steadyMode) {
        return { state, effects: [] };
      }
      const round = getCurrentRound(state);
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
      if (state.phase !== 'awaiting-answer' || state.steadyMode) {
        return { state, effects: [] };
      }
      const round = getCurrentRound(state);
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

    case 'SubmitAnswer': {
      if (state.phase !== 'awaiting-answer') {
        return { state, effects: [] };
      }
      const round = getCurrentRound(state);
      if (
        typeof msg.answer !== 'number' ||
        !Number.isInteger(msg.answer) ||
        msg.answer < 1 ||
        msg.answer > round.maxKeys
      ) {
        return { state, effects: [] };
      }

      const latencyMs = sanitizeLatencyMs(msg.latencyMs);
      const correct = msg.answer === round.targetCount;
      const diagnosticCode = classifyAttempt({
        round,
        answeredCount: msg.answer,
        peekCount: state.peekCount,
        latencyMs,
        usedSteadyMode: state.steadyMode,
        priorAttempts: state.attempts,
      });

      const canInsertRemediation =
        diagnosticCode !== null &&
        round.band !== 'remediation' &&
        state.remediationCount < state.spec.maxRemediationRounds;

      let nextRounds = state.rounds;
      let nextRemediationCount = state.remediationCount;

      if (canInsertRemediation) {
        nextRemediationCount = state.remediationCount + 1;
        const remediationRound = buildRemediationRound(
          diagnosticCode,
          round,
          nextRemediationCount,
          state.spec.timing,
        );
        nextRounds = [
          ...state.rounds.slice(0, state.roundIndex + 1),
          remediationRound,
          ...state.rounds.slice(state.roundIndex + 1),
        ];
      }

      const attempt: AttemptRecord = {
        roundId: round.id,
        layout: round.layout,
        band: round.band,
        targetCount: round.targetCount,
        answeredCount: msg.answer,
        correct,
        peekCount: state.peekCount,
        latencyMs,
        usedSteadyMode: state.steadyMode,
        diagnosticCode,
      };

      const feedback: FeedbackSummary = {
        correct,
        pickedAnswer: msg.answer,
        expectedAnswer: round.targetCount,
        parts: state.stimulus.parts,
        hintKind: chooseFeedbackHint({
          correct,
          round,
          stimulus: state.stimulus,
          diagnosticCode,
          queuedRemediation: canInsertRemediation,
        }),
        diagnosticCode,
      };

      const nextCorrectCount = correct ? state.correctCount + 1 : state.correctCount;
      const nextVfxCount = correct ? state.vfxTriggerCount + 1 : state.vfxTriggerCount;

      const effects: SubitizingEffect[] = correct
        ? [{ type: 'TriggerBurstVfx', answer: msg.answer, triggerCount: nextVfxCount }]
        : [];

      return {
        state: {
          ...state,
          rounds: nextRounds,
          remediationCount: nextRemediationCount,
          phase: 'feedback',
          showSteadyNudge: false,
          feedback,
          attempts: [...state.attempts, attempt],
          correctCount: nextCorrectCount,
          vfxTriggerCount: nextVfxCount,
        },
        effects,
      };
    }

    case 'AdvanceRound': {
      if (state.phase !== 'feedback') {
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
      const nextStimulus = generateStimulus(
        nextRound,
        deriveRoundSeed(state.baseSeed, nextIndex, state.sessionNumber),
      );

      if (state.steadyMode) {
        return {
          state: {
            ...state,
            roundIndex: nextIndex,
            phase: 'awaiting-answer',
            stimulus: nextStimulus,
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
          phase: 'flashing',
          stimulus: nextStimulus,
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
        const nextPhase =
          state.phase === 'ready' || state.phase === 'flashing' ? 'awaiting-answer' : state.phase;
        const nextTeachStep: TeachStep = state.phase === 'teach' ? 2 : state.teachStep;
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
            completionTier: nextCompletionTier,
          },
          effects,
        };
      }

      if (!state.steadyMode) {
        return { state, effects: [] };
      }

      const nextPhase = state.phase === 'awaiting-answer' ? 'ready' : state.phase;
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
