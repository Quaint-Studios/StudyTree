<script lang="ts">
  import { untrack } from 'svelte';
  import { ArrowLeft, ArrowRight, RotateCcw, X } from '@lucide/svelte';
  import {
    SUBITIZING_COURSE_HREF,
    SUBITIZING_OVERVIEW_HREF,
  } from '#lib/domain/curriculum/catalog.ts';
  import {
    getActiveTeachSpec,
    getCurrentRound,
    getVisibleStimulus,
    hasStartedPractice,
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
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import CelebrationVfx from '#lib/components/atoms/CelebrationVfx.svelte';
  import DotFlashCanvas from '#lib/components/molecules/DotFlashCanvas.svelte';
  import NumberKeyPad from '#lib/components/molecules/NumberKeyPad.svelte';
  import TenFrameSvg from '#lib/components/molecules/TenFrameSvg.svelte';
  import PracticeSessionChrome, {
    type PracticeCompletionState,
    type PracticeFeedbackState,
    type PracticeNextLessonLink,
    type PracticeUnifiedPromptState,
  } from '#lib/components/organisms/PracticeSessionChrome.svelte';

  type Props = {
    lessonId?: string;
    isGuest?: boolean;
    activeChildName?: string | null;
    initialSeed?: number;
    spec?: SubitizingLessonSpec;
    initialState?: SubitizingState;
    nextLesson?: PracticeNextLessonLink | null;
    exitHref?: string;
    overviewHref?: string | null;
    courseHref?: string | null;
    courseTitle?: string | null;
  };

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
    courseHref = SUBITIZING_COURSE_HREF,
    courseTitle = 'Subitizing',
  }: Props = $props();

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
  let highlightControlKey = $state(0);
  let teachVisitCount = $state(0);
  let idleWellPulse = $state(false);

  let flashTimerId: ReturnType<typeof setTimeout> | null = null;
  let idleWellTimerId: ReturnType<typeof setTimeout> | null = null;
  let awaitingStartedAt: number | null = null;
  let hasUserToggledMode = false;
  const matchCardButtons: Array<HTMLButtonElement | null> = [];

  const currentRound = $derived(getCurrentRound(lessonState));
  const activeTeach = $derived(getActiveTeachSpec(lessonState));
  const isMidRoundTeach = $derived(hasStartedPractice(lessonState));
  const teachCtaLabel = $derived(
    isMidRoundTeach ? 'Back to Practice' : (activeTeach?.ctaLabel ?? 'Start Practice'),
  );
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
  const builderStatusText = $derived.by(() => {
    if (isConstructive && isFinalFeedback) {
      if (isBuildOtherWay && currentRound.wholeCount !== undefined) {
        return neededToReachWhole === 1
          ? `1 blue counter matches ${currentRound.wholeCount}`
          : `${neededToReachWhole} blue counters match ${currentRound.wholeCount}`;
      }
      return neededToReachWhole === 1
        ? '1 blue counter completes the frame'
        : `${neededToReachWhole} blue counters complete the frame`;
    }
    if (placedCount === 0) {
      return 'Tap empty spots above';
    }
    return placedCount === 1 ? '1 blue counter added' : `${placedCount} blue counters added`;
  });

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
      if (lessonState.stimulus.kind === 'twin-frame' || lessonState.stimulus.parts !== null) {
        return 'Take a look at the parts';
      }
      return 'Here is the group';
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
    return lessonState.steadyMode
      ? 'How many counters do you see?'
      : 'How many counters did you see?';
  });

  function buildConstructiveRetrySubtitle(feedback: FeedbackSummary): string {
    if (feedback.pickedAnswer < feedback.expectedAnswer) {
      return 'That is too few blue counters. Add more and check again.';
    }
    if (feedback.pickedAnswer > feedback.expectedAnswer) {
      return 'That is too many blue counters. Remove some and check again.';
    }
    return 'Adjust your blue counters and check again.';
  }

  function buildFeedbackCopy(
    feedback: FeedbackSummary | null,
    hasVisibleParts: boolean,
    celebrateWholeCount: number | undefined,
  ): {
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
            title: 'Not quite yet.',
            subtitle: 'Take another quick look and try again.',
          };
        case 'retry-constructive':
          return {
            tone: 'miss',
            title: 'Not quite yet.',
            subtitle: buildConstructiveRetrySubtitle(feedback),
          };
        case 'retry-steady':
        default:
          return {
            tone: 'miss',
            title: 'Not quite yet.',
            subtitle: hasVisibleParts
              ? 'Look closely at the parts and try again.'
              : 'Look closely at the group and try again.',
          };
      }
    }

    const tone = feedback.correct ? 'success' : 'miss';
    const confirmedValue = celebrateWholeCount ?? feedback.expectedAnswer;
    const title =
      feedback.customTitle ??
      (feedback.correct ? `Yes, ${confirmedValue}!` : `There were ${feedback.expectedAnswer}.`);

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
          subtitle: 'Take a moment to see the whole group.',
        };
      case 'miss-parts':
        return {
          tone,
          title,
          subtitle: feedback.parts
            ? `See the two parts: ${feedback.parts[0]} and ${feedback.parts[1]} make ${feedback.expectedAnswer}.`
            : 'Take a moment to see the whole group.',
        };
      case 'miss-single-part':
        return {
          tone,
          title,
          subtitle: feedback.parts
            ? `You counted one color. Together, ${feedback.parts[0]} and ${feedback.parts[1]} make ${feedback.expectedAnswer}.`
            : 'Take a moment to see the whole group.',
        };
      case 'miss-empty-spots': {
        const emptySpots = 10 - feedback.expectedAnswer;
        const spotLabel = emptySpots === 1 ? '1 empty spot' : `${emptySpots} empty spots`;
        return {
          tone,
          title,
          subtitle: feedback.parts
            ? `You counted the ${spotLabel}. ${feedback.parts[0]} and ${feedback.parts[1]} make ${feedback.expectedAnswer}, which is ${emptySpots} away from 10.`
            : `You counted the ${spotLabel}. There were ${feedback.expectedAnswer}, which is ${emptySpots} away from 10.`,
        };
      }
      case 'step-down':
        return {
          tone,
          title,
          subtitle: "Let's try a smaller group together.",
        };
      case 'tidy-retry':
        return {
          tone,
          title,
          subtitle: "Let's try this group in a tidy pattern together.",
        };
      case 'retry-flash':
        return {
          tone: 'miss',
          title: 'Not quite yet.',
          subtitle: 'Take another quick look and try again.',
        };
      case 'retry-constructive':
        return {
          tone: 'miss',
          title: 'Not quite yet.',
          subtitle: buildConstructiveRetrySubtitle(feedback),
        };
      case 'retry-steady':
        return {
          tone: 'miss',
          title: 'Not quite yet.',
          subtitle: hasVisibleParts
            ? 'Look closely at the parts and try again.'
            : 'Look closely at the group and try again.',
        };
    }
  }

  const hasVisiblePartsForRetry = $derived(
    currentRound.parts !== undefined && currentRound.uniformStimulusColor !== true,
  );
  const celebrateWholeCount = $derived(isBuildOtherWay ? currentRound.wholeCount : undefined);
  const feedbackCopy = $derived(
    buildFeedbackCopy(lessonState.feedback, hasVisiblePartsForRetry, celebrateWholeCount),
  );

  const chromeFeedback = $derived<PracticeFeedbackState | null>(
    isFeedback
      ? {
          tone: feedbackCopy.tone,
          title: feedbackCopy.title,
          subtitle: feedbackCopy.subtitle,
          nextLabel: feedbackActionLabel,
          isRetry: isRetryFeedback,
          onNext: isRetryFeedback ? handleRetryRound : handleAdvanceRound,
        }
      : null,
  );

  const chromeUnifiedPrompt = $derived<PracticeUnifiedPromptState | null>(
    isComplete
      ? null
      : isTeach
        ? {
            headingId: `${safePrefix}-prompt-heading`,
            isExample: true,
            exampleBadgeLabel: 'Example',
            text: promptText,
            actionLabel: isMidRoundTeach ? 'Back to Practice' : 'Skip Example',
            actionId: `${safePrefix}-prompt-action`,
            actionIcon: 'none',
            actionHidden: !isMidRoundTeach && lessonState.teachStep === 2,
            onAction: handleSkipTeach,
          }
        : {
            headingId: `${safePrefix}-prompt-heading`,
            isExample: false,
            text: promptText,
            actionLabel: showSeeExampleButton ? 'See Example' : undefined,
            actionId: showSeeExampleButton ? `${safePrefix}-see-example-btn` : undefined,
            actionIcon: 'book',
            onAction: showSeeExampleButton ? handleOpenTeach : undefined,
          },
  );

  const completionView = $derived.by(() => {
    const tier = lessonState.completionTier ?? 'tricky';
    const copy = lessonState.spec.completion;
    if (tier === 'strong') {
      return {
        title: 'Nice work!',
        body: copy?.strongBody ?? 'You spotted small groups and parts at a glance.',
        primaryLabel: 'Practice Again',
        primaryAction: 'restart' as const,
        secondaryKind: 'exit' as const,
      };
    }
    if (tier === 'graduate') {
      return {
        title: 'Nice work!',
        body: copy?.graduateBody ?? 'You spotted those groups clearly. Ready to try Quick flash?',
        primaryLabel: 'Try Quick Flash',
        primaryAction: 'graduate' as const,
        secondaryKind: 'keep-steady' as const,
      };
    }
    if (tier === 'growing') {
      return {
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
      title: 'That one was tricky.',
      body: lessonState.steadyMode
        ? (copy?.trickySteadyBody ??
          'You stuck with it to the end. Try another run in Steady view whenever you are ready.')
        : (copy?.trickyFlashBody ??
          'You stuck with it to the end. Steady view lets you look as long as you need.'),
      primaryLabel: lessonState.steadyMode ? 'Try Again' : 'Try Steady View',
      primaryAction: lessonState.steadyMode ? ('restart' as const) : ('try-steady' as const),
      secondaryKind: 'exit' as const,
    };
  });

  const chromeCompletion = $derived<PracticeCompletionState | null>(
    isComplete
      ? {
          tier: lessonState.completionTier ?? 'tricky',
          title: completionView.title,
          body: completionView.body,
          primaryLabel: completionView.primaryLabel,
          secondaryActionLabel:
            completionView.secondaryKind === 'keep-steady' ? 'Practice Again' : undefined,
          onPrimaryAction: handleCompletionPrimary,
          onSecondaryAction:
            completionView.secondaryKind === 'keep-steady' ? handleCompletionKeepSteady : undefined,
          practiceMode: lessonState.steadyMode ? 'steady' : 'flash',
          sessionNumber: lessonState.sessionNumber,
          starPoolIndex: completionStarPoolIndex,
          showGuestSave: lessonState.completionTier !== null,
        }
      : null,
  );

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

  function dispatch(msg: SubitizingMsg) {
    const prevPhase = lessonState.phase;
    const prevRoundIndex = lessonState.roundIndex;
    const prevSessionNumber = lessonState.sessionNumber;

    clearIdleWellPulse();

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

  function handleStepBackTeach() {
    dispatch({ type: 'StepBackTeach' });
  }

  function handleSkipTeach() {
    dispatch({ type: 'SkipTeach' });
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

    if (event.key === 'Escape' && lessonState.phase === 'teach') {
      event.preventDefault();
      handleSkipTeach();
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

  // Schedule a subtle idle highlight on empty interactive wells and clean up on any change.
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
    };
  });
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#snippet steadyRoundPill()}
  <span class="steady-round-slot">
    <span class="steady-round-pill">Steady round</span>
  </span>
{/snippet}

<PracticeSessionChrome
  lessonId={effectiveLessonId}
  title={lessonState.spec.title}
  meta={lessonState.spec.meta}
  {progressCurrent}
  {progressTotal}
  {progressAnimateSheen}
  stageVariant="compact"
  {isGuest}
  {activeChildName}
  {exitHref}
  {overviewHref}
  {courseHref}
  {courseTitle}
  {nextLesson}
  steadyMode={isSteadyTask ? undefined : lessonState.steadyMode}
  headerRight={isSteadyTask ? steadyRoundPill : undefined}
  {highlightControlKey}
  onToggleSteady={handleToggleSteady}
  feedback={chromeFeedback}
  completion={chromeCompletion}
  unifiedPrompt={chromeUnifiedPrompt}
  class="subitizing-lesson"
>
  {#snippet promptExtraAction()}
    {#if showPeekButton}
      <Button variant="outline" size="md" class="peek-again-btn" onclick={handlePeekAgain}>
        <RotateCcw size={15} strokeWidth={2.1} aria-hidden="true" />
        <span>Peek Again</span>
      </Button>
    {/if}
  {/snippet}

  {#snippet stage()}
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
  {/snippet}

  {#snippet answerZone()}
    {#if isTeach && activeTeach}
      <div class="teach-answer-zone">
        <div class="teach-steps" aria-label="Step {lessonState.teachStep} of 2">
          <span
            class="teach-step-dot"
            class:is-active={lessonState.teachStep === 1}
            class:is-done={lessonState.teachStep > 1}
            aria-hidden="true"
          ></span>
          <span
            class="teach-step-dot"
            class:is-active={lessonState.teachStep === 2}
            aria-hidden="true"
          ></span>
          <span class="teach-step-label">Step {lessonState.teachStep} of 2</span>
        </div>

        <div class="teach-actions">
          {#if lessonState.teachStep === 2}
            <Button
              variant="outline"
              size="md"
              class="teach-back-btn"
              onclick={handleStepBackTeach}
            >
              <ArrowLeft size={15} strokeWidth={2.2} aria-hidden="true" />
              <span>Step Back</span>
            </Button>
          {/if}

          {#if lessonState.teachStep === 1}
            <Button
              variant="primary"
              size="lg"
              class="teach-primary-btn"
              onclick={handleAdvanceTeach}
            >
              <span>{activeTeach.step1ButtonLabel}</span>
              <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
            </Button>
          {:else}
            <Button
              variant="primary"
              size="lg"
              class="teach-primary-btn"
              onclick={handleStartPractice}
            >
              <span>{teachCtaLabel}</span>
              <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
            </Button>
          {/if}
        </div>
      </div>
    {:else if isVisualMatch && matchChoices}
      <div
        class="match-answer-zone"
        data-reduced-motion={lessonState.prefersReducedMotion ? 'true' : undefined}
      >
        <div class="match-cards-grid" role="group" aria-label="Tray choices">
          {#each matchChoices as choice, idx (choice.id)}
            {@const isCorrectCard = isFeedback && choice.isMatch}
            {@const isPickedCorrect = isCorrectCard && lessonState.feedback?.correct === true}
            {@const isPickedMiss =
              isFeedback && !choice.isMatch && lessonState.selectedChoiceId === choice.id}
            {@const isDimmed = isFeedback && !isCorrectCard && !isPickedMiss}
            <button
              type="button"
              class="match-card-btn"
              class:match-card-btn--correct={isCorrectCard}
              class:match-card-btn--pop={isPickedCorrect && !lessonState.prefersReducedMotion}
              class:match-card-btn--miss={isPickedMiss}
              class:match-card-btn--dimmed={isDimmed}
              disabled={lessonState.phase !== 'awaiting-answer'}
              aria-label="Tray with {choice.parts[0]} green and {choice.parts[1]} blue counters"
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
                <CelebrationVfx kind="burst" spreadMode="even" triggerKey={burstTriggerKey} />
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
        expectedAnswer={isRetryFeedback ? null : (lessonState.feedback?.expectedAnswer ?? null)}
        outcome={keypadOutcome}
        {burstTriggerKey}
        onSelect={handleSelectAnswer}
      />
    {/if}
  {/snippet}

  {#snippet overlay()}
    {#if showSteadyNudge}
      <div class="steady-nudge-host">
        <AlertBanner
          tone="info"
          compact
          title="Want more time to look?"
          message="Switch to Steady view to keep the counters visible as long as you need."
          class="steady-nudge-banner"
        >
          {#snippet action()}
            <Button variant="outline" size="sm" onclick={handleAcceptSteadyNudge}>
              Steady view
            </Button>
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
  {/snippet}
</PracticeSessionChrome>

<style>
  .steady-round-slot {
    display: inline-flex;
    align-items: center;
    min-height: 52px;
    flex-shrink: 0;
  }

  .steady-round-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 32px;
    padding: 0 11px;
    border-radius: var(--radius-full);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-btn-outline-border);
    color: var(--color-text-secondary);
    font-size: 12px;
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
  }

  :global(.practice-session-chrome.subitizing-lesson .prompt-bar) {
    height: 50px;
  }

  :global(.practice-session-chrome.subitizing-lesson .unified-prompt-heading) {
    font-size: 19.5px;
    line-height: 1.18;
  }

  :global(.practice-session-chrome.subitizing-lesson .unified-prompt-heading--example) {
    font-size: 15.5px;
    line-height: 1.22;
  }

  :global(
    .practice-session-chrome.subitizing-lesson .unified-prompt-actions .unified-prompt-action-btn
  ),
  :global(.practice-session-chrome.subitizing-lesson .unified-prompt-actions .peek-again-btn) {
    min-height: 44px;
    min-width: 44px;
    height: 44px;
    padding: 0 12px 2px;
    font-size: 14px;
    font-weight: 600;
  }

  .teach-answer-zone {
    width: 100%;
    height: 126px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }

  .teach-steps {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  .teach-step-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: var(--color-border);
    transition:
      background-color 160ms ease,
      width 160ms ease;
  }

  .teach-step-dot.is-active {
    width: 22px;
    border-radius: var(--radius-full);
    background-color: var(--color-brand);
  }

  .teach-step-dot.is-done {
    background-color: var(--color-brand-border);
  }

  .teach-step-label {
    font-size: 14px;
    font-weight: 600;
    line-height: 1.25;
    color: var(--color-text-secondary);
    margin-left: 4px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  .teach-actions {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    max-width: 100%;
  }

  .teach-answer-zone :global(.teach-back-btn) {
    min-height: 44px;
    min-width: 44px;
    height: 44px;
    padding: 0 16px 2px;
    font-size: 14px;
    font-weight: 600;
  }

  .teach-answer-zone :global(.teach-primary-btn) {
    min-height: 52px;
    height: 52px;
    min-width: 196px;
    padding: 0 24px 2px;
    border-radius: 14px;
    font-family: var(--font-display);
    font-size: 16.5px;
    font-weight: 700;
    letter-spacing: -0.01em;
    gap: 8px;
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

  @media (max-width: 639.98px) {
    .steady-round-slot {
      min-height: 44px;
    }

    .steady-round-pill {
      padding: 0 9px;
    }
  }

  @media (max-width: 640px) {
    :global(.practice-session-chrome.subitizing-lesson .prompt-bar) {
      height: 82px;
      margin-bottom: 8px;
      gap: 6px;
    }

    :global(.practice-session-chrome.subitizing-lesson .unified-prompt-left) {
      gap: 4px 6px;
    }

    :global(.practice-session-chrome.subitizing-lesson .unified-prompt-heading) {
      font-size: 15.5px;
      line-height: 1.18;
    }

    :global(.practice-session-chrome.subitizing-lesson .unified-prompt-heading--example) {
      font-size: 14px;
      line-height: 1.2;
    }

    :global(.practice-session-chrome.subitizing-lesson .unified-prompt-actions) {
      gap: 6px;
    }

    :global(
      .practice-session-chrome.subitizing-lesson .unified-prompt-actions .unified-prompt-action-btn
    ),
    :global(.practice-session-chrome.subitizing-lesson .unified-prompt-actions .peek-again-btn) {
      padding: 0 10px 2px;
      font-size: 13.5px;
    }

    .teach-answer-zone,
    .builder-answer-zone,
    .match-answer-zone {
      height: 120px;
    }

    .teach-answer-zone {
      gap: 10px;
    }

    .teach-actions {
      gap: 8px;
    }

    .teach-answer-zone :global(.teach-back-btn) {
      padding: 0 12px 2px;
    }

    .teach-answer-zone :global(.teach-primary-btn) {
      min-width: 168px;
      padding: 0 18px 2px;
      font-size: 15.5px;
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
  }

  @media (max-height: 480px) and (min-width: 560px) {
    :global(.practice-session-chrome.subitizing-lesson .prompt-bar) {
      height: 44px;
      margin-bottom: 0;
    }

    :global(.practice-session-chrome.subitizing-lesson .unified-prompt-left) {
      flex-wrap: nowrap;
      gap: 8px;
    }

    :global(.practice-session-chrome.subitizing-lesson .unified-prompt-heading) {
      font-size: 16.5px;
      line-height: 1.18;
    }

    :global(.practice-session-chrome.subitizing-lesson .unified-prompt-heading--example) {
      font-size: 14.5px;
      line-height: 1.18;
    }

    :global(
      .practice-session-chrome.subitizing-lesson .unified-prompt-actions .unified-prompt-action-btn
    ),
    :global(.practice-session-chrome.subitizing-lesson .unified-prompt-actions .peek-again-btn) {
      min-height: 44px;
      height: 44px;
      padding: 0 12px 2px;
      font-size: 13.5px;
    }

    .teach-answer-zone,
    .builder-answer-zone,
    .match-answer-zone {
      height: 100%;
    }

    .teach-actions {
      flex-direction: column;
      width: 100%;
      max-width: 220px;
      gap: 10px;
    }

    .teach-answer-zone :global(.teach-back-btn),
    .teach-answer-zone :global(.teach-primary-btn) {
      width: 100%;
      min-width: 0;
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
  }

  @media (prefers-reduced-motion: reduce) {
    .nudge-dismiss,
    .match-card-btn,
    .teach-step-dot {
      transition: none;
    }

    .match-card-btn:active:not(:disabled) {
      transform: none;
    }

    .match-card-btn--pop,
    .match-card-btn--miss {
      animation: none;
    }
  }
</style>
