<script lang="ts">
  import { untrack } from 'svelte';
  import { resolve } from '$app/paths';
  import { Check, RotateCcw, X } from '@lucide/svelte';
  import { SUBITIZING_OVERVIEW_HREF } from '#lib/domain/curriculum/catalog.ts';
  import {
    getCurrentRound,
    getVisibleStimulus,
    initSubitizing,
    isBuildOtherWayRound,
    isConstructiveRound,
    isSteadyTaskRound,
    isVisualMatchRound,
    updateSubitizing,
    type FeedbackSummary,
    type SubitizingLessonSpec,
    type SubitizingMsg,
    type SubitizingState,
    type VisualMatchChoiceId,
  } from '#lib/domain/exercises/subitizing/index.ts';
  import type {
    LessonPracticeMode,
    RecordLessonCompletionInput,
  } from '#lib/domain/progress/index.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import CelebrationVfx from '#lib/components/atoms/CelebrationVfx.svelte';
  import DotFlashCanvas from '#lib/components/molecules/DotFlashCanvas.svelte';
  import GuestSaveStrip from '#lib/components/molecules/GuestSaveStrip.svelte';
  import LessonFeedbackCard from '#lib/components/molecules/LessonFeedbackCard.svelte';
  import LessonHeader from '#lib/components/molecules/LessonHeader.svelte';
  import NumberKeyPad from '#lib/components/molecules/NumberKeyPad.svelte';
  import TenFrameSvg from '#lib/components/molecules/TenFrameSvg.svelte';

  type ProgressSyncStatus = 'idle' | 'saving' | 'saved' | 'error';

  type NextLessonLink = {
    readonly title: string;
    readonly href: string;
  };

  type Props = {
    lessonId?: string;
    isGuest?: boolean;
    activeChildName?: string | null;
    initialSeed?: number;
    spec?: SubitizingLessonSpec;
    initialState?: SubitizingState;
    nextLesson?: NextLessonLink | null;
    exitHref?: string;
    overviewHref?: string | null;
  };

  function hasControlOrWhitespaceChar(value: string): boolean {
    for (let i = 0; i < value.length; i += 1) {
      const code = value.charCodeAt(i);
      if (code <= 0x20 || (code >= 0x7f && code <= 0x9f)) {
        return true;
      }
    }
    return false;
  }

  function normalizeSafeInternalPath(href: string, fallback: string): string {
    const trimmed = href.trim();
    if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
      return trimmed;
    }
    return fallback;
  }

  function splitInternalPath(path: string): { readonly pathname: string; readonly query: string } {
    const queryIndex = path.indexOf('?');
    if (queryIndex === -1) {
      return { pathname: path, query: '' };
    }
    return {
      pathname: path.slice(0, queryIndex),
      query: path.slice(queryIndex),
    };
  }

  const SAFE_MATH_PRACTICE_PATH_PATTERN = /^\/learn\/math\/[a-z0-9-]+\/[a-z0-9-]+\/practice$/;

  function normalizeSafeNextLessonHref(href: string | null | undefined): string | null {
    if (typeof href !== 'string') {
      return null;
    }
    const trimmed = href.trim();
    if (
      !trimmed.startsWith('/learn/math/') ||
      trimmed.startsWith('//') ||
      trimmed.includes('\\') ||
      trimmed.includes('..') ||
      hasControlOrWhitespaceChar(trimmed)
    ) {
      return null;
    }
    const { pathname, query } = splitInternalPath(trimmed);
    if (!SAFE_MATH_PRACTICE_PATH_PATTERN.test(pathname)) {
      return null;
    }
    if (query.length > 0 && query !== '?from=learn') {
      return null;
    }
    return `${pathname}${query}`;
  }

  let {
    lessonId,
    isGuest = true,
    activeChildName = null,
    initialSeed,
    spec,
    initialState,
    nextLesson = null,
    exitHref = '/learn',
    overviewHref = SUBITIZING_OVERVIEW_HREF,
  }: Props = $props();

  const safeExitPath = $derived(normalizeSafeInternalPath(exitHref, '/learn'));
  const exitParts = $derived(splitInternalPath(safeExitPath));
  const exitPathname = $derived(exitParts.pathname);
  const resolvedExitHref = $derived(`${resolve(exitPathname as '/')}${exitParts.query}`);
  const isLearnHomeExit = $derived(exitPathname === '/learn' || exitPathname === '/');
  const isPlaytestExit = $derived(exitPathname === '/try');
  const isSubitizingCourseExit = $derived(exitPathname === '/learn/math/subitizing');
  const isSubitizingLessonExit = $derived(exitPathname.startsWith('/learn/math/subitizing/'));

  const safeNextLessonPath = $derived(
    nextLesson && !isPlaytestExit ? normalizeSafeNextLessonHref(nextLesson.href) : null,
  );
  const nextLessonParts = $derived(
    safeNextLessonPath ? splitInternalPath(safeNextLessonPath) : null,
  );
  const resolvedNextLessonHref = $derived(
    nextLessonParts ? `${resolve(nextLessonParts.pathname as '/')}${nextLessonParts.query}` : null,
  );
  const nextLessonTitle = $derived(nextLesson?.title.trim() ?? '');

  const useSubitizingCourseCompletionExit = $derived(
    isSubitizingCourseExit || (resolvedNextLessonHref === null && isSubitizingLessonExit),
  );
  const completionExitHref = $derived(
    useSubitizingCourseCompletionExit ? resolve('/learn/math/subitizing' as '/') : resolvedExitHref,
  );
  const completionExitLabel = $derived(
    isPlaytestExit
      ? 'Back to Parent Guide'
      : isLearnHomeExit
        ? 'Back to Learn'
        : useSubitizingCourseCompletionExit
          ? 'Back to Subitizing'
          : 'Lesson Overview',
  );

  const componentId = $props.id();
  const safePrefix = $derived(componentId.replace(/[^a-zA-Z0-9_-]/g, ''));

  const IDLE_WELL_INITIAL_MS = 3500;
  const IDLE_WELL_FOLLOWUP_MS = 4500;

  let lessonState = $state<SubitizingState>(
    untrack(() => initialState ?? initSubitizing({ spec, seed: initialSeed }).state),
  );
  const effectiveLessonId = $derived.by(() => {
    const trimmed = lessonId?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : lessonState.spec.id;
  });
  let burstTriggerKey = $state(0);
  let completionStarPoolIndex = $state(0);
  let completionVfxKey = $state(0);
  let highlightControlKey = $state(0);
  let teachVisitCount = $state(0);
  let progressSyncStatus = $state<ProgressSyncStatus>('idle');
  let idleWellPulse = $state(false);

  let flashTimerId: ReturnType<typeof setTimeout> | null = null;
  let idleWellTimerId: ReturnType<typeof setTimeout> | null = null;
  let awaitingStartedAt: number | null = null;
  let hasUserToggledMode = false;
  let syncAbortController: AbortController | null = null;
  let lastSyncedSessionNumber: number | null = null;
  let pendingSyncPayload: RecordLessonCompletionInput | null = null;
  const matchCardButtons: Array<HTMLButtonElement | null> = [];

  const currentRound = $derived(getCurrentRound(lessonState));
  const activeTeach = $derived(lessonState.spec.teach ?? null);
  const isTeach = $derived(lessonState.phase === 'teach' && activeTeach !== null);
  const isFeedback = $derived(lessonState.phase === 'feedback' && lessonState.feedback !== null);
  const isRetryFeedback = $derived(isFeedback && lessonState.feedback?.isRetry === true);
  const isFinalFeedback = $derived(isFeedback && !isRetryFeedback);
  const isComplete = $derived(lessonState.phase === 'complete');
  const isConstructive = $derived(!isTeach && !isComplete && isConstructiveRound(currentRound));
  const isBuildOtherWay = $derived(!isTeach && !isComplete && isBuildOtherWayRound(currentRound));
  const isVisualMatch = $derived(!isTeach && !isComplete && isVisualMatchRound(currentRound));
  const isSteadyTask = $derived(!isTeach && !isComplete && isSteadyTaskRound(currentRound));
  const interactiveWells = $derived(isConstructive && lessonState.phase === 'awaiting-answer');
  const lockedWellCount = $derived(isConstructive ? (currentRound.givenPart ?? 0) : 0);
  const placedCount = $derived(lessonState.placedWellIndices.length);
  const neededToReachWhole = $derived(
    isConstructive && currentRound.wholeCount !== undefined && currentRound.givenPart !== undefined
      ? Math.max(0, currentRound.wholeCount - currentRound.givenPart)
      : 0,
  );
  const builderStatusText = $derived(
    placedCount === 0
      ? 'Tap empty spots above'
      : placedCount === 1
        ? '1 blue counter added'
        : `${placedCount} blue counters added`,
  );

  const activeStimulus = $derived(getVisibleStimulus(lessonState));
  const matchChoices = $derived(
    activeStimulus?.kind === 'twin-frame' ? (activeStimulus.matchChoices ?? null) : null,
  );

  const progressCurrent = $derived(
    isComplete ? lessonState.rounds.length : lessonState.roundIndex + 1,
  );
  const progressTotal = $derived(lessonState.rounds.length);
  const progressAnimateSheen = $derived(
    (isFeedback && lessonState.feedback?.correct === true) ||
      (isComplete &&
        (lessonState.completionTier === 'strong' || lessonState.completionTier === 'graduate')),
  );

  const showPeekButton = $derived(
    !lessonState.steadyMode && !isSteadyTask && lessonState.phase === 'awaiting-answer',
  );
  const showSeeExampleButton = $derived(
    activeTeach !== null &&
      (lessonState.phase === 'ready' || lessonState.phase === 'awaiting-answer'),
  );
  const showSteadyNudge = $derived(
    lessonState.showSteadyNudge &&
      !lessonState.steadyMode &&
      !isSteadyTask &&
      !isTeach &&
      !isFeedback &&
      !isComplete,
  );
  const isKeypadDisabled = $derived(lessonState.phase !== 'awaiting-answer');
  const keypadOutcome = $derived<'idle' | 'correct' | 'miss'>(
    isFeedback && lessonState.feedback
      ? lessonState.feedback.correct
        ? 'correct'
        : 'miss'
      : 'idle',
  );

  const showPartBrackets = $derived(isTeach || isFinalFeedback);
  const highlightEmptyWells = $derived(isFinalFeedback && Boolean(currentRound.emptyWellOutline));
  const feedbackActionLabel = $derived(isRetryFeedback ? 'Try Again' : 'Next');
  const completionTier = $derived(lessonState.completionTier ?? 'tricky');
  const showNextLessonPrimary = $derived(
    resolvedNextLessonHref !== null && completionTier === 'strong',
  );
  const showNextLessonSecondary = $derived(
    resolvedNextLessonHref !== null && completionTier === 'growing',
  );
  const canvasVfxMode = $derived<'none' | 'entry-snap' | 'reveal-sweep'>(
    lessonState.prefersReducedMotion
      ? 'none'
      : isFinalFeedback
        ? 'reveal-sweep'
        : isTeach ||
            lessonState.phase === 'flashing' ||
            ((lessonState.steadyMode || isSteadyTask) &&
              lessonState.phase === 'awaiting-answer' &&
              lessonState.roundAttempt === 1)
          ? 'entry-snap'
          : 'none',
  );
  const canvasVfxKey = $derived(
    isTeach
      ? `teach-${lessonState.sessionNumber}-${teachVisitCount}-${lessonState.teachStep}`
      : `s${lessonState.sessionNumber}-r${lessonState.roundIndex}-pk${lessonState.peekCount}-${lessonState.steadyMode ? 'st' : 'fl'}-${!lessonState.steadyMode && !isSteadyTask ? `a${lessonState.roundAttempt}-` : ''}${isFinalFeedback ? 'fb' : 'stim'}`,
  );

  const promptText = $derived.by(() => {
    if (isTeach && activeTeach) {
      return lessonState.teachStep === 1 ? activeTeach.step1Caption : activeTeach.caption;
    }
    if (!lessonState.steadyMode && !isSteadyTask && lessonState.phase === 'ready') {
      return 'Ready to see how many?';
    }
    if (!lessonState.steadyMode && !isSteadyTask && lessonState.phase === 'flashing') {
      return '';
    }
    if (isFinalFeedback) {
      if (
        lessonState.stimulus.kind === 'five-frame' ||
        lessonState.stimulus.kind === 'ten-frame' ||
        lessonState.stimulus.kind === 'twin-frame' ||
        lessonState.stimulus.parts !== null
      ) {
        return 'Take a look at the parts';
      }
      return 'Take a quick look';
    }
    if (currentRound.prompt !== undefined) {
      return currentRound.prompt;
    }
    if (isBuildOtherWay) {
      return `Add blue counters to make ${currentRound.wholeCount ?? currentRound.targetCount} a new way.`;
    }
    if (isVisualMatch) {
      return `Which tray also makes ${currentRound.wholeCount ?? currentRound.targetCount}?`;
    }
    if (isConstructive) {
      return 'How many more to fill 5?';
    }
    return 'How many dots did you see?';
  });

  function buildFeedbackCopy(feedback: FeedbackSummary | null): {
    tone: 'success' | 'miss';
    title: string;
    subtitle: string | undefined;
  } {
    if (!feedback) {
      return { tone: 'success', title: '', subtitle: undefined };
    }

    if (feedback.isRetry) {
      switch (feedback.hintKind) {
        case 'retry-flash':
          return {
            tone: 'miss',
            title: 'Almost there.',
            subtitle: 'Take another quick look and try again.',
          };
        case 'retry-constructive':
          return {
            tone: 'miss',
            title: 'Not quite yet.',
            subtitle: 'Adjust your blue counters and check again.',
          };
        case 'retry-steady':
        default:
          return {
            tone: 'miss',
            title: 'Not quite yet.',
            subtitle: 'Look closely at the groups and try again.',
          };
      }
    }

    const tone = feedback.correct ? 'success' : 'miss';
    const title =
      feedback.customTitle ??
      (feedback.correct
        ? `Yes, ${feedback.expectedAnswer}!`
        : `There were ${feedback.expectedAnswer}.`);

    if (feedback.customSubtitle !== undefined) {
      return {
        tone,
        title,
        subtitle: feedback.customSubtitle,
      };
    }

    switch (feedback.hintKind) {
      case 'small-confirm':
        return { tone, title, subtitle: undefined };
      case 'parts-confirm':
        return {
          tone,
          title,
          subtitle: feedback.parts
            ? `${feedback.parts[0]} and ${feedback.parts[1]} make ${feedback.expectedAnswer}.`
            : undefined,
        };
      case 'layout-confirm':
        return {
          tone,
          title,
          subtitle: `Different layout, still ${feedback.expectedAnswer}.`,
        };
      case 'miss-reveal':
        return {
          tone,
          title,
          subtitle: 'Take a quick look.',
        };
      case 'miss-parts':
        return {
          tone,
          title,
          subtitle: feedback.parts
            ? `See the two parts: ${feedback.parts[0]} and ${feedback.parts[1]} make ${feedback.expectedAnswer}.`
            : 'Take a quick look.',
        };
      case 'step-down':
        return {
          tone,
          title,
          subtitle: "Let's try a smaller group together.",
        };
      case 'retry-flash':
        return {
          tone: 'miss',
          title: 'Almost there.',
          subtitle: 'Take another quick look and try again.',
        };
      case 'retry-constructive':
        return {
          tone: 'miss',
          title: 'Not quite yet.',
          subtitle: 'Adjust your blue counters and check again.',
        };
      case 'retry-steady':
        return {
          tone: 'miss',
          title: 'Not quite yet.',
          subtitle: 'Look closely at the groups and try again.',
        };
    }
  }

  const feedbackCopy = $derived(buildFeedbackCopy(lessonState.feedback));

  const completionView = $derived.by(() => {
    const tier = lessonState.completionTier ?? 'tricky';
    const copy = lessonState.spec.completion;
    if (tier === 'strong') {
      return {
        isTricky: false,
        vfxKind: 'stars' as const,
        title: 'Nice work!',
        body: copy?.strongBody ?? 'You spotted small groups and parts at a glance.',
        primaryLabel: 'Practice Again',
        primaryAction: 'restart' as const,
        secondaryKind: 'exit' as const,
      };
    }
    if (tier === 'graduate') {
      return {
        isTricky: false,
        vfxKind: 'stars' as const,
        title: 'Nice work!',
        body: copy?.graduateBody ?? 'You spotted those groups clearly. Ready to try Quick flash?',
        primaryLabel: 'Try Quick Flash',
        primaryAction: 'graduate' as const,
        secondaryKind: 'keep-steady' as const,
      };
    }
    if (tier === 'growing') {
      return {
        isTricky: false,
        vfxKind: 'ring' as const,
        title: 'Good practice!',
        body:
          copy?.growingBody ??
          'You are getting faster at spotting groups. Try another round to build confidence.',
        primaryLabel: 'Practice Again',
        primaryAction: 'restart' as const,
        secondaryKind: 'exit' as const,
      };
    }
    return {
      isTricky: true,
      vfxKind: 'none' as const,
      title: 'That one was tricky.',
      body: lessonState.steadyMode
        ? (copy?.trickySteadyBody ??
          "You stuck with it to the end. Let's practice smaller groups together.")
        : (copy?.trickyFlashBody ??
          'You stuck with it to the end. Steady view lets you look as long as you need.'),
      primaryLabel: lessonState.steadyMode ? 'Try Again' : 'Try Steady View',
      primaryAction: lessonState.steadyMode ? ('restart' as const) : ('try-steady' as const),
      secondaryKind: 'exit' as const,
    };
  });

  function nowMs(): number {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') {
      return performance.now();
    }
    return Date.now();
  }

  function clearFlashTimer() {
    if (flashTimerId !== null) {
      clearTimeout(flashTimerId);
      flashTimerId = null;
    }
  }

  function clearIdleWellPulse() {
    if (idleWellTimerId !== null) {
      clearTimeout(idleWellTimerId);
      idleWellTimerId = null;
    }
    idleWellPulse = false;
  }

  function abortProgressSync() {
    if (syncAbortController !== null) {
      syncAbortController.abort();
      syncAbortController = null;
    }
  }

  function resetProgressSync() {
    abortProgressSync();
    progressSyncStatus = 'idle';
    pendingSyncPayload = null;
  }

  async function syncLessonProgress(
    payload: RecordLessonCompletionInput,
    sessionNumber: number,
  ): Promise<void> {
    if (isGuest || typeof fetch !== 'function') {
      return;
    }

    abortProgressSync();
    const controller = new AbortController();
    syncAbortController = controller;
    pendingSyncPayload = payload;
    progressSyncStatus = 'saving';

    try {
      const response = await fetch(resolve('/learn/progress'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (
        controller.signal.aborted ||
        lessonState.phase !== 'complete' ||
        lessonState.sessionNumber !== sessionNumber
      ) {
        return;
      }

      progressSyncStatus = response.ok ? 'saved' : 'error';
    } catch {
      if (
        controller.signal.aborted ||
        lessonState.phase !== 'complete' ||
        lessonState.sessionNumber !== sessionNumber
      ) {
        return;
      }

      progressSyncStatus = 'error';
    } finally {
      if (syncAbortController === controller) {
        syncAbortController = null;
      }
    }
  }

  function handleRetryProgressSync() {
    if (isGuest || lessonState.phase !== 'complete' || pendingSyncPayload === null) {
      return;
    }
    void syncLessonProgress(pendingSyncPayload, lessonState.sessionNumber);
  }

  function dispatch(msg: SubitizingMsg) {
    const prevPhase = lessonState.phase;
    const prevRoundIndex = lessonState.roundIndex;
    const prevSessionNumber = lessonState.sessionNumber;

    clearIdleWellPulse();

    if (
      msg.type === 'Restart' ||
      msg.type === 'TrySteadyAndRestart' ||
      msg.type === 'GraduateToFlashAndRestart'
    ) {
      resetProgressSync();
    }

    const transition = updateSubitizing(lessonState, msg);
    lessonState = transition.state;

    const enteredAwaiting =
      lessonState.phase === 'awaiting-answer' &&
      (prevPhase !== 'awaiting-answer' ||
        lessonState.roundIndex !== prevRoundIndex ||
        lessonState.sessionNumber !== prevSessionNumber);

    if (enteredAwaiting) {
      awaitingStartedAt = nowMs();
    } else if (lessonState.phase !== 'awaiting-answer') {
      awaitingStartedAt = null;
    }

    if (lessonState.phase === 'complete' && prevPhase !== 'complete') {
      completionVfxKey += 1;
      if (!isGuest && lastSyncedSessionNumber !== lessonState.sessionNumber) {
        lastSyncedSessionNumber = lessonState.sessionNumber;
        const practiceMode: LessonPracticeMode = lessonState.steadyMode ? 'steady' : 'flash';
        const payload: RecordLessonCompletionInput = {
          lessonId: effectiveLessonId,
          completionTier: lessonState.completionTier ?? 'tricky',
          practiceMode,
        };
        void syncLessonProgress(payload, lessonState.sessionNumber);
      }
    }

    for (const effect of transition.effects) {
      switch (effect.type) {
        case 'ScheduleFlashTimer': {
          clearFlashTimer();
          flashTimerId = setTimeout(() => {
            flashTimerId = null;
            dispatch({ type: 'FlashElapsed' });
          }, effect.durationMs);
          break;
        }
        case 'CancelFlashTimer': {
          clearFlashTimer();
          break;
        }
        case 'TriggerBurstVfx': {
          burstTriggerKey = effect.triggerCount;
          break;
        }
        case 'TriggerCompletionStars': {
          completionStarPoolIndex = effect.poolIndex;
          break;
        }
        case 'HighlightSteadyControl': {
          highlightControlKey += 1;
          break;
        }
        case 'PlayAudioCue': {
          break;
        }
      }
    }
  }

  function handleAdvanceTeach() {
    dispatch({ type: 'AdvanceTeach' });
  }

  function handleStartPractice() {
    dispatch({ type: 'StartPractice' });
  }

  function handleOpenTeach() {
    teachVisitCount += 1;
    dispatch({ type: 'OpenTeach' });
  }

  function handleStartFlash() {
    dispatch({ type: 'StartFlash' });
  }

  function handlePeekAgain() {
    dispatch({ type: 'PeekAgain' });
  }

  function handleToggleWell(wellIndex: number) {
    clearIdleWellPulse();
    dispatch({ type: 'ToggleWell', wellIndex });
  }

  function handleClearPlaced() {
    clearIdleWellPulse();
    dispatch({ type: 'ClearPlaced' });
  }

  function handleCheckConstructive() {
    clearIdleWellPulse();
    const latencyMs =
      awaitingStartedAt !== null ? Math.max(0, Math.round(nowMs() - awaitingStartedAt)) : 0;
    dispatch({ type: 'CheckConstructive', nowMs: Date.now(), latencyMs });
  }

  function handleSelectMatchChoice(choiceId: VisualMatchChoiceId) {
    if (lessonState.phase !== 'awaiting-answer') return;
    const latencyMs =
      awaitingStartedAt !== null ? Math.max(0, Math.round(nowMs() - awaitingStartedAt)) : 0;
    dispatch({ type: 'SelectMatchChoice', choiceId, latencyMs });
  }

  function focusMatchChoice(index: number) {
    matchCardButtons[index]?.focus();
  }

  function handleMatchCardKeydown(event: KeyboardEvent, index: number) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      focusMatchChoice((index + 1) % 2);
    }
  }

  function handleSelectAnswer(answer: number) {
    const latencyMs =
      awaitingStartedAt !== null ? Math.max(0, Math.round(nowMs() - awaitingStartedAt)) : 0;
    dispatch({ type: 'SubmitAnswer', answer, latencyMs });
  }

  function handleRetryRound() {
    dispatch({ type: 'RetryRound' });
  }

  function handleAdvanceRound() {
    dispatch({ type: 'AdvanceRound' });
  }

  function handleToggleSteady(enabled: boolean) {
    hasUserToggledMode = true;
    dispatch({ type: 'SetSteadyMode', enabled, origin: 'manual' });
  }

  function handleAcceptSteadyNudge() {
    dispatch({ type: 'SetSteadyMode', enabled: true, origin: 'scaffold' });
  }

  function handleDismissSteadyNudge() {
    dispatch({ type: 'DismissSteadyNudge' });
  }

  function handleCompletionPrimary() {
    if (completionView.primaryAction === 'graduate') {
      dispatch({ type: 'GraduateToFlashAndRestart' });
    } else if (completionView.primaryAction === 'try-steady') {
      dispatch({ type: 'TrySteadyAndRestart' });
    } else {
      dispatch({ type: 'Restart' });
    }
  }

  function handleCompletionKeepSteady() {
    dispatch({ type: 'Restart' });
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (lessonState.phase === 'complete') return;

    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    const activeControl = target?.closest(
      'a[href], button:not(:disabled), [role="button"]',
    ) as HTMLElement | null;

    if (event.key === ' ' || event.key === 'r' || event.key === 'R') {
      if (event.key === ' ' && activeControl) return;
      if (lessonState.phase === 'teach') {
        if (event.key === ' ') {
          event.preventDefault();
          if (lessonState.teachStep === 1) {
            handleAdvanceTeach();
          } else {
            handleStartPractice();
          }
        }
        return;
      }
      if (!lessonState.steadyMode && !isSteadyTask && lessonState.phase === 'ready') {
        event.preventDefault();
        handleStartFlash();
      } else if (
        !lessonState.steadyMode &&
        !isSteadyTask &&
        lessonState.phase === 'awaiting-answer'
      ) {
        event.preventDefault();
        handlePeekAgain();
      }
      return;
    }

    if (event.key === 'Enter') {
      if (activeControl) return;
      if (lessonState.phase === 'teach') {
        event.preventDefault();
        if (lessonState.teachStep === 1) {
          handleAdvanceTeach();
        } else {
          handleStartPractice();
        }
        return;
      }
      if (isConstructive && lessonState.phase === 'awaiting-answer' && placedCount > 0) {
        event.preventDefault();
        handleCheckConstructive();
        return;
      }
      if (lessonState.phase === 'feedback') {
        event.preventDefault();
        if (isRetryFeedback) {
          handleRetryRound();
        } else {
          handleAdvanceRound();
        }
      }
      return;
    }

    if (isVisualMatch && lessonState.phase === 'awaiting-answer') {
      if (event.key === '1' || event.key === '2') {
        const choice = matchChoices?.[event.key === '1' ? 0 : 1];
        if (choice) {
          event.preventDefault();
          handleSelectMatchChoice(choice.id);
        }
        return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        focusMatchChoice(event.key === 'ArrowLeft' ? 0 : 1);
        return;
      }
      return;
    }

    if (isConstructive && lessonState.phase === 'awaiting-answer') {
      if ((event.key === 'Backspace' || event.key === 'Delete') && placedCount > 0) {
        event.preventDefault();
        const lastPlaced = lessonState.placedWellIndices[lessonState.placedWellIndices.length - 1];
        if (lastPlaced !== undefined) {
          handleToggleWell(lastPlaced);
        }
        return;
      }
      if (event.key === 'Escape' && placedCount > 0) {
        event.preventDefault();
        handleClearPlaced();
        return;
      }
      return;
    }

    if (lessonState.phase === 'awaiting-answer' && /^[0-9]$/.test(event.key)) {
      const value = event.key === '0' ? 10 : Number(event.key);
      if (value >= 1 && value <= currentRound.maxKeys) {
        event.preventDefault();
        handleSelectAnswer(value);
      }
    }
  }

  // Schedule a gentle idle highlight on empty interactive wells and clean up on any change.
  $effect(() => {
    const canPulse =
      isConstructive && lessonState.phase === 'awaiting-answer' && placedCount < neededToReachWhole;
    const roundIdx = lessonState.roundIndex;
    const sessionNum = lessonState.sessionNumber;
    const placedKey = lessonState.placedWellIndices.join(',');

    clearIdleWellPulse();

    if (!canPulse || typeof window === 'undefined') {
      return () => {
        clearIdleWellPulse();
      };
    }

    const delayMs = placedCount === 0 ? IDLE_WELL_INITIAL_MS : IDLE_WELL_FOLLOWUP_MS;
    idleWellTimerId = setTimeout(() => {
      idleWellTimerId = null;
      if (
        isConstructive &&
        lessonState.phase === 'awaiting-answer' &&
        lessonState.roundIndex === roundIdx &&
        lessonState.sessionNumber === sessionNum &&
        lessonState.placedWellIndices.join(',') === placedKey &&
        placedCount < neededToReachWhole
      ) {
        idleWellPulse = true;
      }
    }, delayMs);

    return () => {
      clearIdleWellPulse();
    };
  });

  // Sync reduced-motion accommodation after mount to avoid SSR hydration mismatches.
  $effect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return () => {
        clearFlashTimer();
        clearIdleWellPulse();
        abortProgressSync();
      };
    }

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncReducedMotion = (reduced: boolean) => {
      untrack(() => {
        if (reduced && !hasUserToggledMode) {
          if (
            lessonState.attempts.length === 0 &&
            lessonState.roundIndex === 0 &&
            !lessonState.steadyMode &&
            (lessonState.phase === 'teach' || lessonState.phase === 'ready')
          ) {
            clearFlashTimer();
            lessonState = initSubitizing({
              spec: lessonState.spec,
              seed: lessonState.baseSeed,
              prefersReducedMotion: true,
              sessionNumber: lessonState.sessionNumber,
            }).state;
            awaitingStartedAt = lessonState.phase === 'awaiting-answer' ? nowMs() : null;
          } else if (!lessonState.prefersReducedMotion) {
            lessonState = { ...lessonState, prefersReducedMotion: true };
            dispatch({ type: 'SetSteadyMode', enabled: true, origin: 'reduced-motion' });
          }
        } else if (!reduced && lessonState.prefersReducedMotion) {
          lessonState = { ...lessonState, prefersReducedMotion: false };
        } else if (lessonState.phase === 'awaiting-answer' && awaitingStartedAt === null) {
          awaitingStartedAt = nowMs();
        }
      });
    };

    syncReducedMotion(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      syncReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
      clearFlashTimer();
      clearIdleWellPulse();
      abortProgressSync();
    };
  });
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="subitizing-lesson">
  <h1 class="sr-only">{lessonState.spec.title}</h1>

  <LessonHeader
    title={lessonState.spec.title}
    meta={lessonState.spec.meta}
    current={progressCurrent}
    total={progressTotal}
    steadyMode={lessonState.steadyMode}
    {exitHref}
    {overviewHref}
    animateSheen={progressAnimateSheen}
    {highlightControlKey}
    onToggleSteady={handleToggleSteady}
  />

  <div class="lesson-shell">
    {#if isComplete}
      <main class="complete-screen" aria-labelledby="complete-heading">
        <div class="complete-badge" class:complete-badge--tricky={completionView.isTricky}>
          {#if completionView.isTricky}
            <svg
              class="complete-sprout"
              width="32"
              height="32"
              viewBox="0 0 36 36"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z"
                stroke="currentColor"
                stroke-width="2.6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <circle cx="18" cy="7" r="2.5" fill="currentColor" />
            </svg>
          {:else}
            <span class="complete-check-icon" aria-hidden="true">
              <Check size={30} strokeWidth={2.6} />
            </span>
          {/if}

          {#if completionView.vfxKind === 'stars'}
            <CelebrationVfx
              kind="stars"
              spreadMode="random-precomputed"
              poolIndex={completionStarPoolIndex}
              triggerKey={completionVfxKey}
            />
          {:else if completionView.vfxKind === 'ring'}
            <CelebrationVfx kind="ring" triggerKey={completionVfxKey} />
          {/if}
        </div>

        <h2 id="complete-heading" class="complete-title">{completionView.title}</h2>
        <p class="complete-body">{completionView.body}</p>

        <div
          class="complete-actions"
          class:complete-actions--with-next={showNextLessonPrimary || showNextLessonSecondary}
        >
          {#if showNextLessonPrimary && resolvedNextLessonHref}
            <Button
              variant="primary"
              size="lg"
              fullWidth
              href={resolvedNextLessonHref}
              class="complete-actions__primary complete-actions__next"
              aria-label={nextLessonTitle ? `Next Lesson: ${nextLessonTitle}` : undefined}
            >
              Next Lesson
            </Button>
            <Button variant="outline" size="md" fullWidth onclick={handleCompletionPrimary}>
              {completionView.primaryLabel}
            </Button>
            <Button variant="outline" size="md" fullWidth href={completionExitHref}>
              {completionExitLabel}
            </Button>
          {:else if showNextLessonSecondary && resolvedNextLessonHref}
            <Button
              variant="primary"
              size="lg"
              fullWidth
              class="complete-actions__primary"
              onclick={handleCompletionPrimary}
            >
              {completionView.primaryLabel}
            </Button>
            <Button
              variant="outline"
              size="md"
              fullWidth
              href={resolvedNextLessonHref}
              aria-label={nextLessonTitle ? `Next Lesson: ${nextLessonTitle}` : undefined}
            >
              Next Lesson
            </Button>
            <Button variant="outline" size="md" fullWidth href={completionExitHref}>
              {completionExitLabel}
            </Button>
          {:else}
            <Button
              variant="primary"
              size="lg"
              fullWidth
              class="complete-actions__primary"
              onclick={handleCompletionPrimary}
            >
              {completionView.primaryLabel}
            </Button>
            {#if completionView.secondaryKind === 'keep-steady'}
              <Button variant="outline" size="md" fullWidth onclick={handleCompletionKeepSteady}>
                Practice Again
              </Button>
              <Button variant="outline" size="md" fullWidth href={completionExitHref}>
                {completionExitLabel}
              </Button>
            {:else}
              <Button
                variant="outline"
                size="md"
                fullWidth
                class="complete-actions__solo-secondary"
                href={completionExitHref}
              >
                {completionExitLabel}
              </Button>
            {/if}
          {/if}
        </div>

        {#if isGuest && lessonState.completionTier !== null}
          <GuestSaveStrip
            lessonId={effectiveLessonId}
            completionTier={lessonState.completionTier}
            practiceMode={lessonState.steadyMode ? 'steady' : 'flash'}
            sessionNumber={lessonState.sessionNumber}
          />
        {:else if !isGuest && progressSyncStatus !== 'idle'}
          <div class="complete-sync" role="status" aria-live="polite">
            {#if progressSyncStatus === 'saving'}
              <span class="complete-sync__text">Saving progress...</span>
            {:else if progressSyncStatus === 'saved'}
              <span class="complete-sync__icon" aria-hidden="true">
                <Check size={14} strokeWidth={2.25} />
              </span>
              <span class="complete-sync__text complete-sync__text--saved">
                {#if activeChildName}
                  Saved to {activeChildName}'s profile. Your parent or guardian can see your
                  progress.
                {:else}
                  Progress saved to your account.
                {/if}
              </span>
            {:else if progressSyncStatus === 'error'}
              <span class="complete-sync__text">Could not save progress right now.</span>
              <button type="button" class="complete-sync__retry" onclick={handleRetryProgressSync}>
                Retry save
              </button>
            {/if}
          </div>
        {/if}
      </main>
    {:else}
      <main class="lesson-main" aria-label={lessonState.spec.title}>
        <div class="prompt-bar">
          <div class="prompt-left">
            {#if isTeach && activeTeach}
              <span class="teach-pill">{activeTeach.badge}</span>
            {/if}
            <p class="prompt-text" class:prompt-text--teach={isTeach} aria-live="polite">
              {promptText}
            </p>
          </div>
          <div class="prompt-bar__action">
            {#if showSeeExampleButton}
              <Button variant="outline" size="sm" class="see-example-btn" onclick={handleOpenTeach}>
                <span>See Example</span>
              </Button>
            {/if}
            {#if showPeekButton}
              <Button variant="outline" size="sm" class="peek-again-btn" onclick={handlePeekAgain}>
                <RotateCcw size={14} strokeWidth={2} aria-hidden="true" />
                <span>Peek Again</span>
              </Button>
            {/if}
          </div>
        </div>

        <DotFlashCanvas
          stimulus={activeStimulus}
          phase={lessonState.phase}
          steadyMode={lessonState.steadyMode}
          steadyTask={isSteadyTask}
          cheerTokens={isFinalFeedback && lessonState.feedback?.correct === true}
          showRevealBars={showPartBrackets}
          partBrackets={showPartBrackets}
          buildLayout={isBuildOtherWay && isRetryFeedback}
          {highlightEmptyWells}
          vfxMode={canvasVfxMode}
          reducedMotion={lessonState.prefersReducedMotion}
          vfxKey={canvasVfxKey}
          {interactiveWells}
          {lockedWellCount}
          placedWellIndices={interactiveWells ? lessonState.placedWellIndices : undefined}
          idlePulse={interactiveWells && idleWellPulse}
          onToggleWell={interactiveWells ? handleToggleWell : undefined}
          idPrefix="{safePrefix}-stage"
          onStartFlash={handleStartFlash}
          class="lesson-canvas"
        />

        <div class="answer-slot" class:answer-slot--feedback={isFeedback}>
          <div class="keypad-slot">
            {#if isTeach && activeTeach}
              <div class="teach-answer-zone">
                {#if lessonState.teachStep === 1}
                  <Button
                    variant="primary"
                    size="lg"
                    class="teach-primary-btn"
                    onclick={handleAdvanceTeach}
                  >
                    {activeTeach.step1ButtonLabel}
                  </Button>
                {:else}
                  <Button
                    variant="primary"
                    size="lg"
                    class="teach-primary-btn"
                    onclick={handleStartPractice}
                  >
                    {activeTeach.ctaLabel}
                  </Button>
                {/if}
              </div>
            {:else if isVisualMatch && matchChoices}
              <div
                class="match-answer-zone"
                data-reduced-motion={lessonState.prefersReducedMotion ? 'true' : undefined}
              >
                <div class="match-cards-grid" role="group" aria-label="Tray choices">
                  {#each matchChoices as choice, idx (choice.id)}
                    {@const isCorrectCard = isFeedback && choice.isMatch}
                    {@const isPickedCorrect =
                      isCorrectCard && lessonState.feedback?.correct === true}
                    {@const isPickedMiss =
                      isFeedback && !choice.isMatch && lessonState.selectedChoiceId === choice.id}
                    {@const isDimmed = isFeedback && !isCorrectCard && !isPickedMiss}
                    <button
                      type="button"
                      class="match-card-btn"
                      class:match-card-btn--correct={isCorrectCard}
                      class:match-card-btn--pop={isPickedCorrect &&
                        !lessonState.prefersReducedMotion}
                      class:match-card-btn--miss={isPickedMiss}
                      class:match-card-btn--dimmed={isDimmed}
                      disabled={lessonState.phase !== 'awaiting-answer'}
                      aria-label="Tray with {choice.parts[0]} green and {choice
                        .parts[1]} blue counters"
                      aria-pressed={lessonState.selectedChoiceId === choice.id}
                      data-choice-id={choice.id}
                      data-choice-index={idx}
                      bind:this={matchCardButtons[idx]}
                      onclick={() => handleSelectMatchChoice(choice.id)}
                      onkeydown={(event) => handleMatchCardKeydown(event, idx)}
                    >
                      <span class="match-card-keyhint" aria-hidden="true">{idx + 1}</span>
                      <TenFrameSvg
                        stimulus={choice.frame}
                        showTokens={true}
                        showRevealBars={false}
                        partBrackets={false}
                        reducedMotion={lessonState.prefersReducedMotion}
                        idPrefix="{safePrefix}-match-{idx}"
                        class="match-card-svg"
                      />
                      {#if isPickedCorrect}
                        <CelebrationVfx
                          kind="burst"
                          spreadMode="even"
                          triggerKey={burstTriggerKey}
                        />
                      {/if}
                    </button>
                  {/each}
                </div>
              </div>
            {:else if isConstructive}
              <div class="builder-answer-zone">
                <div class="well-tap-check-bar">
                  <div class="sky-count-badge" role="status" aria-live="polite">
                    <svg
                      class="sky-count-badge__pip"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                      aria-hidden="true"
                      focusable="false"
                    >
                      <rect
                        x="2"
                        y="2"
                        width="20"
                        height="20"
                        rx="7"
                        fill="var(--manip-b-top)"
                        stroke="var(--manip-b-rim)"
                        stroke-width="1.5"
                      />
                      <path
                        d="M8 13 Q12 17 16 13"
                        fill="none"
                        stroke="rgba(255, 255, 255, 0.94)"
                        stroke-width="2"
                        stroke-linecap="round"
                      />
                    </svg>
                    <span>{builderStatusText}</span>
                  </div>
                  <div class="well-tap-actions">
                    <Button
                      variant="outline"
                      size="md"
                      class="well-clear-btn"
                      disabled={placedCount === 0 || isFeedback}
                      onclick={handleClearPlaced}
                    >
                      Clear
                    </Button>
                    <Button
                      variant="primary"
                      size="lg"
                      class="well-check-btn"
                      disabled={placedCount === 0 || isFeedback}
                      onclick={handleCheckConstructive}
                    >
                      Check
                    </Button>
                  </div>
                </div>
              </div>
            {:else}
              <NumberKeyPad
                max={currentRound.maxKeys}
                disabled={isKeypadDisabled}
                pickedAnswer={lessonState.feedback?.pickedAnswer ?? null}
                expectedAnswer={isRetryFeedback
                  ? null
                  : (lessonState.feedback?.expectedAnswer ?? null)}
                outcome={keypadOutcome}
                {burstTriggerKey}
                onSelect={handleSelectAnswer}
              />
            {/if}
          </div>

          {#if isFeedback}
            <div class="landscape-feedback">
              <LessonFeedbackCard
                variant="inline"
                visible={true}
                tone={feedbackCopy.tone}
                title={feedbackCopy.title}
                subtitle={feedbackCopy.subtitle}
                nextLabel={feedbackActionLabel}
                isRetry={isRetryFeedback}
                onNext={isRetryFeedback ? handleRetryRound : handleAdvanceRound}
              />
            </div>
          {/if}
        </div>
      </main>

      <LessonFeedbackCard
        variant="sheet"
        visible={isFeedback}
        tone={feedbackCopy.tone}
        title={feedbackCopy.title}
        subtitle={feedbackCopy.subtitle}
        nextLabel={feedbackActionLabel}
        isRetry={isRetryFeedback}
        onNext={isRetryFeedback ? handleRetryRound : handleAdvanceRound}
      />
    {/if}
  </div>

  {#if showSteadyNudge}
    <div class="steady-nudge-host">
      <AlertBanner
        tone="info"
        compact
        title="Want more time to look?"
        message="Switch to Steady view to keep the dots visible as long as you need."
        class="steady-nudge-banner"
      >
        {#snippet action()}
          <Button variant="outline" size="sm" onclick={handleAcceptSteadyNudge}>Steady view</Button>
          <button
            type="button"
            class="nudge-dismiss"
            aria-label="Dismiss tip"
            onclick={handleDismissSteadyNudge}
          >
            <X size={16} strokeWidth={1.9} aria-hidden="true" />
          </button>
        {/snippet}
      </AlertBanner>
    </div>
  {/if}
</div>

<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }

  .subitizing-lesson {
    min-height: 100svh;
    width: 100%;
    display: flex;
    flex-direction: column;
    background-color: var(--color-bg);
    color: var(--color-text);
  }

  .lesson-shell {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    position: relative;
  }

  .lesson-main {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    max-width: 600px;
    margin: 0 auto;
    padding: 18px 20px 14px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  .prompt-bar {
    width: 100%;
    height: 44px;
    margin-bottom: 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-shrink: 0;
  }

  .prompt-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex: 1 1 auto;
  }

  .teach-pill {
    display: inline-flex;
    align-items: center;
    padding: 3px 10px;
    border-radius: var(--radius-full);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.25;
    background-color: var(--av-sage-bg);
    border: 1px solid var(--av-sage-bd);
    color: var(--av-sage-fg);
    white-space: nowrap;
    flex-shrink: 0;
  }

  .prompt-text {
    font-family: var(--font-display);
    font-size: 21px;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
    color: var(--color-text);
  }

  .prompt-text--teach {
    font-size: 16px;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.01em;
  }

  .prompt-bar__action {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .prompt-bar__action :global(.peek-again-btn),
  .prompt-bar__action :global(.see-example-btn) {
    min-height: 44px;
    min-width: 44px;
    height: 44px;
    padding: 0 12px 2px;
  }

  .lesson-main :global(.lesson-canvas) {
    margin-bottom: 36px;
  }

  .answer-slot {
    width: 100%;
    flex-shrink: 0;
  }

  .keypad-slot {
    width: 100%;
  }

  .teach-answer-zone {
    width: 100%;
    height: 126px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .teach-answer-zone :global(.teach-primary-btn) {
    min-height: 52px;
    height: 52px;
    min-width: 196px;
    padding: 0 26px 2px;
    border-radius: 14px;
    font-family: var(--font-display);
    font-size: 16.5px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  .builder-answer-zone {
    width: 100%;
    height: 126px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .match-answer-zone {
    width: 100%;
    height: 126px;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .match-cards-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    width: 100%;
    height: 118px;
  }

  .match-card-btn {
    position: relative;
    min-height: 56px;
    height: 100%;
    padding: 8px 12px;
    border-radius: var(--radius-lg);
    background-color: var(--color-btn-outline-bg);
    border: 1px solid var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -3px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    user-select: none;
    transition:
      transform 80ms cubic-bezier(0.2, 0, 0, 1),
      box-shadow 80ms ease,
      background-color 120ms ease,
      border-color 120ms ease,
      opacity 160ms ease;
  }

  .match-card-btn:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .match-card-btn:active:not(:disabled) {
    transform: translateY(1.5px);
    box-shadow: inset 0 1.5px 2px rgba(0, 0, 0, 0.22);
  }

  .match-card-btn:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .match-card-btn:disabled {
    cursor: default;
  }

  .match-card-btn--correct {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-btn-primary-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-selected-sheen),
      inset 0 -3px 0 var(--color-brand-lip),
      0 0 0 3px var(--color-focus-ring);
    z-index: 4;
  }

  .match-card-btn--pop {
    animation: match-card-pop 380ms cubic-bezier(0.175, 0.885, 0.32, 1.35) 1;
  }

  @keyframes match-card-pop {
    0% {
      transform: scale(1);
    }
    38% {
      transform: scale(1.04);
    }
    70% {
      transform: scale(0.99);
    }
    100% {
      transform: scale(1);
    }
  }

  .match-card-btn--miss {
    background-color: var(--color-miss-bg);
    border-color: var(--color-miss-border);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.35),
      inset 0 -3px 0 var(--color-miss-lip);
    animation: match-card-wiggle 240ms ease-in-out 1;
  }

  @keyframes match-card-wiggle {
    0%,
    100% {
      transform: translateX(0);
    }
    25% {
      transform: translateX(-3px);
    }
    75% {
      transform: translateX(3px);
    }
  }

  .match-card-btn--dimmed {
    opacity: 0.45;
  }

  .match-answer-zone[data-reduced-motion='true'] .match-card-btn {
    transition: none;
  }

  .match-answer-zone[data-reduced-motion='true'] .match-card-btn--pop,
  .match-answer-zone[data-reduced-motion='true'] .match-card-btn--miss {
    animation: none;
  }

  .match-card-btn :global(.match-card-svg) {
    width: 100%;
    max-width: 215px;
    height: auto;
    display: block;
    pointer-events: none;
  }

  .match-card-keyhint {
    position: absolute;
    top: 7px;
    left: 9px;
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 700;
    line-height: 1;
    color: var(--color-text-secondary);
  }

  .well-tap-check-bar {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 0 4px;
  }

  .sky-count-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 14px;
    border-radius: 12px;
    background-color: var(--av-sky-bg);
    border: 1px solid var(--av-sky-bd);
    color: var(--av-sky-fg);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .sky-count-badge__pip {
    display: block;
    flex-shrink: 0;
  }

  .well-tap-actions {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }

  .builder-answer-zone :global(.well-clear-btn) {
    min-height: 44px;
    min-width: 44px;
    height: 44px;
    padding: 0 16px 2px;
  }

  .builder-answer-zone :global(.well-check-btn) {
    min-height: 52px;
    height: 52px;
    min-width: 112px;
    padding: 0 24px 2px;
    border-radius: 14px;
    font-family: var(--font-display);
    font-size: 16.5px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }

  .landscape-feedback {
    display: none;
  }

  /* Floating moment-of-need steady-view nudge anchored without affecting layout flow. */
  .steady-nudge-host {
    position: fixed;
    left: 16px;
    right: 16px;
    bottom: 16px;
    z-index: var(--z-sticky-bar);
    display: flex;
    justify-content: center;
    pointer-events: none;
  }

  .steady-nudge-host :global(.steady-nudge-banner) {
    pointer-events: auto;
    width: 100%;
    max-width: 600px;
    box-shadow: var(--shadow-md);
  }

  .nudge-dismiss {
    min-width: 44px;
    min-height: 44px;
    width: 44px;
    height: 44px;
    border-radius: var(--radius-sm);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: inherit;
    opacity: 0.78;
    transition: opacity var(--transition-fast);
  }

  .nudge-dismiss:hover {
    opacity: 1;
  }

  .nudge-dismiss:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  /* Completion screen */
  .complete-screen {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding: 28px 20px;
    gap: 16px;
    max-width: 480px;
    width: 100%;
    margin: 0 auto;
  }

  .complete-badge {
    width: 64px;
    height: 64px;
    border-radius: var(--radius-full);
    background-color: var(--color-btn-selected-bg);
    border: 1.5px solid var(--color-btn-selected-border);
    color: var(--color-success-icon);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    position: relative;
  }

  .complete-badge--tricky {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-dot);
  }

  .complete-check-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .complete-check-icon :global(svg path) {
    stroke-dasharray: 28;
    stroke-dashoffset: 28;
    animation: draw-complete-check 320ms cubic-bezier(0.22, 1, 0.36, 1) 80ms forwards;
  }

  @keyframes draw-complete-check {
    to {
      stroke-dashoffset: 0;
    }
  }

  .complete-sprout {
    display: block;
  }

  .complete-title {
    font-family: var(--font-display);
    font-size: 30px;
    font-weight: 700;
    line-height: 1.15;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .complete-body {
    font-size: 15px;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 42ch;
  }

  .complete-actions {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    width: 100%;
    max-width: 360px;
    margin-top: 6px;
  }

  .complete-actions :global(.complete-actions__primary) {
    grid-column: 1 / -1;
    min-height: 52px;
    height: 52px;
  }

  .complete-actions :global(.complete-actions__solo-secondary) {
    grid-column: 1 / -1;
  }

  .complete-sync {
    min-height: 22px;
    margin-top: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--color-text-muted);
  }

  .complete-sync__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-success-icon);
    flex-shrink: 0;
  }

  .complete-sync__text--saved {
    color: var(--color-text-secondary);
  }

  .complete-sync__retry {
    font-size: 12.5px;
    font-weight: 600;
    line-height: 1.5;
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
    transition: opacity var(--transition-fast);
  }

  .complete-sync__retry:hover {
    opacity: 0.85;
  }

  .complete-sync__retry:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  @media (max-width: 640px) {
    .lesson-main {
      max-width: 100%;
      padding: 14px 16px 12px;
    }

    .prompt-bar {
      height: 44px;
      margin-bottom: 8px;
      gap: 6px;
    }

    .prompt-text {
      font-size: 15.5px;
      line-height: 1.18;
    }

    .prompt-text--teach {
      font-size: 14px;
      line-height: 1.2;
    }

    .prompt-bar__action {
      gap: 6px;
    }

    .prompt-bar__action :global(.peek-again-btn),
    .prompt-bar__action :global(.see-example-btn) {
      padding: 0 10px 2px;
      font-size: 12.5px;
    }

    .teach-answer-zone,
    .builder-answer-zone,
    .match-answer-zone {
      height: 120px;
    }

    .match-cards-grid {
      gap: 10px;
      height: 108px;
    }

    .match-card-btn {
      padding: 6px 8px;
    }

    .match-card-keyhint {
      top: 5px;
      left: 7px;
      font-size: 10.5px;
    }

    .well-tap-check-bar {
      flex-direction: column;
      justify-content: center;
      gap: 10px;
      padding: 0;
    }

    .sky-count-badge {
      min-height: 36px;
      padding: 0 12px;
      font-size: 14px;
    }

    .well-tap-actions {
      width: 100%;
      justify-content: center;
    }

    .lesson-main :global(.lesson-canvas) {
      margin-bottom: 32px;
    }

    .complete-title {
      font-size: 26px;
    }
  }

  @media (max-width: 400px) {
    .complete-actions {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .lesson-main {
      max-width: 790px;
      padding: 6px 18px 10px;
      display: grid;
      grid-template-rows: 44px 240px;
      grid-template-columns: 1.15fr 0.85fr;
      align-content: center;
      align-items: center;
      column-gap: 22px;
      row-gap: 8px;
    }

    .prompt-bar {
      grid-column: 1 / -1;
      height: 44px;
      margin-bottom: 0;
    }

    .prompt-text {
      font-size: 16px;
    }

    .prompt-text--teach {
      font-size: 15px;
    }

    .lesson-main :global(.lesson-canvas) {
      margin-bottom: 0;
    }

    .answer-slot {
      height: 100%;
      display: flex;
      align-items: center;
    }

    .teach-answer-zone,
    .builder-answer-zone,
    .match-answer-zone {
      height: 100%;
    }

    .match-cards-grid {
      gap: 8px;
      height: 108px;
    }

    .match-card-btn {
      padding: 6px 8px;
    }

    .well-tap-check-bar {
      flex-direction: column;
      justify-content: center;
      gap: 12px;
    }

    .answer-slot--feedback .keypad-slot {
      display: none;
    }

    .answer-slot--feedback .landscape-feedback {
      display: block;
      width: 100%;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .nudge-dismiss,
    .complete-sync__retry,
    .match-card-btn {
      transition: none;
    }

    .match-card-btn:active:not(:disabled) {
      transform: none;
    }

    .match-card-btn--pop,
    .match-card-btn--miss {
      animation: none;
    }

    .complete-check-icon :global(svg path) {
      animation: none;
      stroke-dasharray: none;
      stroke-dashoffset: 0;
    }
  }
</style>
