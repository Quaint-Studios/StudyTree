<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { Check } from '@lucide/svelte';
  import {
    canSubmitFractionsAnswer,
    computeEqualBarGeometry,
    computeRefSplitOverlayFractions,
    formatFractionSpokenLabel,
    getCurrentFractionsPuzzle,
    getDefaultCutsForPuzzle,
    getFractionsExampleCopy,
    getFractionsVisualState,
    initFractions,
    NUMBER_LINE_ARC_VIEWBOX,
    updateFractions,
    type FractionsLessonSpec,
    type FractionsMsg,
    type FractionsState,
    type NumberLineGeometry,
    type NumberLineStepDirection,
    type OrderSlotIndex,
    type TickMistakeGeometry,
  } from '#lib/domain/exercises/fractions/index.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import FractionExpression from '#lib/components/atoms/FractionExpression.svelte';
  import FractionBarSvg from '#lib/components/molecules/FractionBarSvg.svelte';
  import FractionCutPicker from '#lib/components/molecules/FractionCutPicker.svelte';
  import FractionNumberLineSvg from '#lib/components/molecules/FractionNumberLineSvg.svelte';
  import LessonFeedbackCard from '#lib/components/molecules/LessonFeedbackCard.svelte';
  import PracticeSessionChrome, {
    type PracticeCompletionState,
    type PracticeNextLessonLink,
    type PracticeUnifiedPromptState,
  } from '#lib/components/organisms/PracticeSessionChrome.svelte';

  type Props = {
    lessonId?: string;
    spec: FractionsLessonSpec;
    renderedMathMap?: Readonly<Record<string, string>>;
    initialState?: FractionsState;
    isGuest?: boolean;
    activeChildName?: string | null;
    priorCourseLessonsCompleted?: boolean;
    nextLesson?: PracticeNextLessonLink | null;
    exitHref?: string;
    overviewHref?: string | null;
    courseHref?: string | null;
    courseTitle?: string | null;
  };

  const ORDER_SLOT_LABELS = ['Smallest', 'Middle', 'Largest'] as const;

  const NOOP = () => {};
  const NOOP_CUT: (cuts: number) => void = () => {};

  const EX_VEILED_TOP_BAR = computeEqualBarGeometry({ cuts: 2, shaded: 1, tone: 'leaf' });
  const EX_VEILED_BOT_BAR = computeEqualBarGeometry({ cuts: 6, shaded: 1, tone: 'sky' });
  const EX_VEILED_CHOICES = [
    { value: '1/2', label: '1/2 is bigger', selected: true },
    { value: '1/6', label: '1/6 is bigger', selected: false },
    { value: 'same', label: 'Same size', selected: false },
  ] as const;

  const EX_BROKEN_THIRDS = [0, 1, 2] as const;
  const EX_BROKEN_PIECES = [
    { index: 0, widthPct: 18, initialLeftPct: 0, stackedRowIndex: 0, isShaded: true },
    { index: 1, widthPct: 48, initialLeftPct: 18, stackedRowIndex: 1, isShaded: false },
    { index: 2, widthPct: 34, initialLeftPct: 66, stackedRowIndex: 2, isShaded: false },
  ] as const;
  const EX_BROKEN_CHOICES = [
    { value: 'yes', label: 'Yes, it is 1/3', selected: false },
    { value: 'no', label: 'No, it is not 1/3', selected: true },
  ] as const;

  const EX_MYSTERY_USER_STEP1 = computeEqualBarGeometry({ cuts: 4, shaded: 0, tone: 'sky' });
  const EX_MYSTERY_USER_STEP2 = computeEqualBarGeometry({ cuts: 4, shaded: 2, tone: 'sky' });

  const EX_OPEN_UPPER_BAR = computeEqualBarGeometry({ cuts: 2, shaded: 1, tone: 'leaf' });
  const EX_OPEN_USER_STEP1 = computeEqualBarGeometry({ cuts: 3, shaded: 0, tone: 'sky' });
  const EX_OPEN_USER_STEP2 = computeEqualBarGeometry({ cuts: 3, shaded: 1, tone: 'sky' });
  const EX_OPEN_LOWER_BAR = computeEqualBarGeometry({ cuts: 5, shaded: 1, tone: 'leaf' });

  const EX_TICK_MISTAKE_ENDPOINTS = [
    { value: 0, pct: 0, label: '0', kind: 'major' as const },
    { value: 1, pct: 100, label: '1', kind: 'major' as const },
  ] as const;
  const EX_TICK_MISTAKE_INTERIOR = [
    { value: 1 / 3, pct: 33.3333, label: null, kind: 'interior' as const },
    { value: 2 / 3, pct: 66.6667, label: null, kind: 'interior' as const },
  ] as const;
  const EX_TICK_MISTAKE_STEP1: TickMistakeGeometry = {
    endpoints: EX_TICK_MISTAKE_ENDPOINTS,
    interiorTicks: EX_TICK_MISTAKE_INTERIOR,
    pinPct: 33.3333,
    trueMarkerPct: null,
    hopArcs: [],
  };
  const EX_TICK_MISTAKE_STEP2: TickMistakeGeometry = {
    endpoints: EX_TICK_MISTAKE_ENDPOINTS,
    interiorTicks: EX_TICK_MISTAKE_INTERIOR,
    pinPct: 33.3333,
    trueMarkerPct: 33.3333,
    hopArcs: [
      {
        index: 0,
        startPct: 0,
        endPct: 33.3333,
        x1: 0,
        xm: 166.67,
        x2: 333.33,
        yBase: NUMBER_LINE_ARC_VIEWBOX.baseY,
        yPeak: NUMBER_LINE_ARC_VIEWBOX.peakY,
        tone: 'amber',
        dashed: false,
      },
      {
        index: 1,
        startPct: 33.3333,
        endPct: 66.6667,
        x1: 333.33,
        xm: 500,
        x2: 666.67,
        yBase: NUMBER_LINE_ARC_VIEWBOX.baseY,
        yPeak: NUMBER_LINE_ARC_VIEWBOX.peakY,
        tone: 'muted',
        dashed: true,
      },
      {
        index: 2,
        startPct: 66.6667,
        endPct: 100,
        x1: 666.67,
        xm: 833.33,
        x2: 1000,
        yBase: NUMBER_LINE_ARC_VIEWBOX.baseY,
        yPeak: NUMBER_LINE_ARC_VIEWBOX.peakY,
        tone: 'muted',
        dashed: true,
      },
    ],
  };
  const EX_TICK_CHOICES = [
    { value: 'ticks', label: 'Count the 2 tick marks', selected: false },
    { value: 'spaces', label: 'Count the 3 equal spaces', selected: true },
  ] as const;

  const EX_NL_STEP1: NumberLineGeometry = {
    maxVal: 1,
    endpoints: EX_TICK_MISTAKE_ENDPOINTS,
    pinPct: null,
    attempt1Landmark: null,
    proofTicks: [],
    hopArcs: [],
    targetPct: null,
    wholePillLabel: null,
  };
  const EX_NL_STEP2: NumberLineGeometry = {
    maxVal: 1,
    endpoints: EX_TICK_MISTAKE_ENDPOINTS,
    pinPct: 33.3333,
    attempt1Landmark: null,
    proofTicks: [
      { value: 1 / 3, pct: 33.3333, label: null, kind: 'proof' },
      { value: 2 / 3, pct: 66.6667, label: null, kind: 'proof' },
    ],
    hopArcs: [
      {
        index: 0,
        startPct: 0,
        endPct: 33.3333,
        x1: 0,
        xm: 166.67,
        x2: 333.33,
        yBase: NUMBER_LINE_ARC_VIEWBOX.baseY,
        yPeak: NUMBER_LINE_ARC_VIEWBOX.peakY,
        tone: 'leaf',
        dashed: false,
      },
      {
        index: 1,
        startPct: 33.3333,
        endPct: 66.6667,
        x1: 333.33,
        xm: 500,
        x2: 666.67,
        yBase: NUMBER_LINE_ARC_VIEWBOX.baseY,
        yPeak: NUMBER_LINE_ARC_VIEWBOX.peakY,
        tone: 'sky',
        dashed: true,
      },
      {
        index: 2,
        startPct: 66.6667,
        endPct: 100,
        x1: 666.67,
        xm: 833.33,
        x2: 1000,
        yBase: NUMBER_LINE_ARC_VIEWBOX.baseY,
        yPeak: NUMBER_LINE_ARC_VIEWBOX.peakY,
        tone: 'sky',
        dashed: true,
      },
    ],
    targetPct: 33.3333,
    wholePillLabel: null,
  };

  const EX_EQUIV_REF_STEP1 = computeEqualBarGeometry({ cuts: 2, shaded: 1, tone: 'leaf' });
  const EX_EQUIV_REF_STEP2 = computeEqualBarGeometry({
    cuts: 2,
    shaded: 1,
    tone: 'leaf',
    overlayFractions: computeRefSplitOverlayFractions(2, 4),
  });
  const EX_EQUIV_USER_STEP1 = computeEqualBarGeometry({ cuts: 4, shaded: 0, tone: 'sky' });
  const EX_EQUIV_USER_STEP2 = computeEqualBarGeometry({ cuts: 4, shaded: 2, tone: 'sky' });

  const EX_MS_OPTIONS = [
    {
      id: '2/6',
      isMatch: true,
      bar: computeEqualBarGeometry({ cuts: 6, shaded: 2, tone: 'leaf' }),
      shortfallRangePct: null,
    },
    {
      id: '2/5',
      isMatch: false,
      bar: computeEqualBarGeometry({ cuts: 5, shaded: 2, tone: 'sky' }),
      shortfallRangePct: [33.3333, 40] as const,
    },
    {
      id: '3/9',
      isMatch: true,
      bar: computeEqualBarGeometry({ cuts: 9, shaded: 3, tone: 'leaf' }),
      shortfallRangePct: null,
    },
  ] as const;

  const EX_DUEL_LEFT_BAR = computeEqualBarGeometry({ cuts: 3, shaded: 1, tone: 'leaf' });
  const EX_DUEL_RIGHT_BAR = computeEqualBarGeometry({ cuts: 4, shaded: 3, tone: 'sky' });
  const EX_DUEL_CHOICES = [
    { value: '1/3', label: '1/3 is bigger', selected: false },
    { value: '3/4', label: '3/4 is bigger', selected: true },
    { value: 'equal', label: 'They are equal', selected: false },
  ] as const;

  const EX_ORDER_TILES = [
    { id: '1/6', tone: 'leaf' as const, fillPct: 16.6667 },
    { id: '1/4', tone: 'sky' as const, fillPct: 25 },
    { id: '1/2', tone: 'amber' as const, fillPct: 50 },
  ] as const;
  const EX_ORDER_RULER_TICKS = [
    { label: '0', pct: 0 },
    { label: '1/2', pct: 50 },
    { label: '1', pct: 100 },
  ] as const;

  function sanitizeDomToken(value: string): string {
    return value.replace(/[^a-zA-Z0-9_-]/g, '-');
  }

  function safeSpokenFraction(exprKey: string): string {
    try {
      return formatFractionSpokenLabel(exprKey);
    } catch {
      return exprKey;
    }
  }

  function getDuelHalfLandmarkCallout(
    left: { readonly num: number; readonly den: number },
    right: { readonly num: number; readonly den: number },
  ): string {
    const leftExpr = `${left.num}/${left.den}`;
    const rightExpr = `${right.num}/${right.den}`;
    const leftBelowHalf = left.num * 2 < left.den;
    const leftAboveHalf = left.num * 2 > left.den;
    const rightBelowHalf = right.num * 2 < right.den;
    const rightAboveHalf = right.num * 2 > right.den;
    if (leftBelowHalf && rightAboveHalf) {
      return `${leftExpr} < 1/2 < ${rightExpr}`;
    }
    if (rightBelowHalf && leftAboveHalf) {
      return `${rightExpr} < 1/2 < ${leftExpr}`;
    }
    return '1/2 landmark';
  }

  let {
    lessonId,
    spec,
    renderedMathMap = {},
    initialState,
    isGuest = true,
    activeChildName = null,
    priorCourseLessonsCompleted = false,
    nextLesson = null,
    exitHref = '/learn',
    overviewHref = null,
    courseHref = null,
    courseTitle = null,
  }: Props = $props();

  const rawId = $props.id();
  const safePrefix = $derived(rawId.replace(/[^a-zA-Z0-9_-]/g, ''));

  let lessonState = $state<FractionsState>(untrack(() => initialState ?? initFractions(spec)));
  let burstTriggerKey = $state(0);
  let completionStarPoolIndex = $state(0);
  let commitAnimKey = $state(0);
  let selectedOrderTileId = $state<string | null>(null);
  let dragOverSlotIndex = $state<OrderSlotIndex | null>(null);

  function focusElementById(id: string) {
    if (typeof document === 'undefined') {
      return;
    }
    const target = document.getElementById(id);
    if (target instanceof HTMLElement) {
      target.focus({ preventScroll: true });
    }
  }

  const effectiveLessonId = $derived.by(() => {
    const trimmed = lessonId?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : lessonState.spec.id;
  });

  const currentPuzzle = $derived(getCurrentFractionsPuzzle(lessonState));
  const visualState = $derived(getFractionsVisualState(lessonState));
  const exampleCopy = $derived(getFractionsExampleCopy(currentPuzzle.kind));
  const isExample = $derived(lessonState.phase === 'example');
  const isComplete = $derived(lessonState.phase === 'complete');
  const isFeedback = $derived(lessonState.phase === 'feedback' && lessonState.feedback !== null);
  const isCorrectFeedback = $derived(isFeedback && lessonState.feedback?.outcome === 'correct');
  const isRetryFeedback = $derived(isFeedback && lessonState.feedback?.outcome === 'retry');
  const isRevealMissFeedback = $derived(
    isFeedback && lessonState.feedback?.outcome === 'reveal-miss',
  );
  const examplePrimaryLabel = $derived(
    lessonState.exampleStep === 1
      ? exampleCopy.step1CtaLabel
      : lessonState.exampleOrigin === 'mid-puzzle'
        ? 'Resume Practice'
        : 'Start Practice',
  );
  const unifiedPrompt = $derived.by<PracticeUnifiedPromptState | null>(() => {
    if (isComplete) {
      return null;
    }
    if (isExample) {
      return {
        text: lessonState.exampleStep === 1 ? exampleCopy.step1Caption : exampleCopy.step2Caption,
        headingId: `${safePrefix}-prompt-heading`,
        isExample: true,
        exampleBadgeLabel: 'Example',
        actionLabel:
          lessonState.exampleOrigin === 'mid-puzzle' ? 'Back to Practice' : 'Skip Example',
        actionId: `${safePrefix}-prompt-action`,
        actionIcon: 'none',
        actionHidden: lessonState.exampleOrigin === 'first-visit' && lessonState.exampleStep === 2,
        onAction: handleSkipOrCloseExample,
      };
    }
    return {
      text: currentPuzzle.prompt,
      headingId: `${safePrefix}-prompt-heading`,
      isExample: false,
      actionLabel: 'See Example',
      actionId: `${safePrefix}-prompt-action`,
      actionIcon: 'book',
      onAction: handleOpenExample,
    };
  });
  const canSubmit = $derived(canSubmitFractionsAnswer(lessonState));
  const defaultCuts = $derived(getDefaultCutsForPuzzle(currentPuzzle));
  const canResetBar = $derived(
    lessonState.phase === 'active' &&
      (lessonState.cuts !== defaultCuts || lessonState.shaded !== 0),
  );
  const canResetOrder = $derived(
    lessonState.phase === 'active' &&
      (lessonState.orderSlots[0] !== null ||
        lessonState.orderSlots[1] !== null ||
        lessonState.orderSlots[2] !== null),
  );
  const canResetNumberLine = $derived(lessonState.phase === 'active' && lessonState.pinPlaced);
  const canResetMultiSelect = $derived(
    lessonState.phase === 'active' && lessonState.selectedMultiIds.length > 0,
  );

  const progressCurrent = $derived(
    isComplete ? lessonState.spec.puzzles.length : lessonState.puzzleIndex + 1,
  );
  const progressTotal = $derived(lessonState.spec.puzzles.length);
  const progressAnimateSheen = $derived(
    isCorrectFeedback || (isComplete && lessonState.completionTier === 'strong'),
  );

  const earnedCourseFinale = $derived(
    Boolean(lessonState.spec.isCourseFinale && priorCourseLessonsCompleted),
  );

  const chromeCompletion = $derived.by<PracticeCompletionState | null>(() => {
    if (!isComplete) {
      return null;
    }
    const tier = lessonState.completionTier ?? 'tricky';
    const copy = lessonState.spec.completion;
    if (tier === 'strong') {
      return {
        tier,
        title: earnedCourseFinale
          ? (copy.courseCompleteTitle ?? copy.strongTitle)
          : copy.strongTitle,
        kicker: earnedCourseFinale
          ? (copy.courseCompleteKicker ?? copy.strongKicker)
          : copy.strongKicker,
        body: copy.strongBody,
        primaryLabel: 'Practice Again',
        onPrimaryAction: handleRestart,
        practiceMode: 'standard',
        sessionNumber: lessonState.sessionNumber,
        starPoolIndex: completionStarPoolIndex,
      };
    }
    if (tier === 'growing') {
      return {
        tier,
        title: copy.growingTitle,
        kicker: earnedCourseFinale
          ? (copy.courseCompleteKicker ?? copy.growingKicker)
          : copy.growingKicker,
        body: copy.growingBody,
        primaryLabel: 'Practice Again',
        onPrimaryAction: handleRestart,
        practiceMode: 'standard',
        sessionNumber: lessonState.sessionNumber,
        starPoolIndex: completionStarPoolIndex,
      };
    }
    return {
      tier: 'tricky',
      title: copy.trickyTitle,
      body: copy.trickyBody,
      primaryLabel: 'Try Again',
      onPrimaryAction: handleRestart,
      practiceMode: 'standard',
      sessionNumber: lessonState.sessionNumber,
    };
  });

  function dispatch(msg: FractionsMsg): boolean {
    const prevState = lessonState;
    const [nextState, effects] = updateFractions(prevState, msg);
    if (nextState === prevState && effects.length === 0) {
      return false;
    }

    lessonState = nextState;

    if (
      msg.type === 'SubmitAnswer' ||
      msg.type === 'AdvancePuzzle' ||
      msg.type === 'RestartLesson' ||
      msg.type === 'ResetPuzzle' ||
      msg.type === 'RetryPuzzle'
    ) {
      selectedOrderTileId = null;
      dragOverSlotIndex = null;
    } else if (msg.type === 'OpenExample') {
      dragOverSlotIndex = null;
    }

    if (
      msg.type === 'SubmitAnswer' ||
      msg.type === 'AdvanceExampleStep' ||
      msg.type === 'StepBackExample' ||
      msg.type === 'OpenExample'
    ) {
      commitAnimKey += 1;
    }

    for (const effect of effects) {
      switch (effect.type) {
        case 'TriggerBurstVfx':
          burstTriggerKey = effect.triggerCount;
          break;
        case 'TriggerCompletionStars':
          completionStarPoolIndex = effect.poolIndex;
          break;
        case 'PlayAudioCue':
          break;
      }
    }

    return true;
  }

  function handleSelectChoice(value: string) {
    dispatch({ type: 'SelectChoice', value });
  }

  function handleChoiceKeydown(
    event: KeyboardEvent,
    index: number,
    choices: readonly { readonly value: string; readonly label: string }[],
  ) {
    if (lessonState.phase !== 'active' || choices.length === 0) {
      return;
    }
    if (event.key === 'Enter') {
      const currentChoice = choices[index];
      if (currentChoice && lessonState.selectedChoice === currentChoice.value && canSubmit) {
        event.preventDefault();
        event.stopPropagation();
        handleSubmit();
      }
      return;
    }
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % choices.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + choices.length) % choices.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = choices.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      event.stopPropagation();
      const nextChoice = choices[nextIndex];
      if (nextChoice) {
        dispatch({ type: 'SelectChoice', value: nextChoice.value });
        focusElementById(`${safePrefix}-choice-${nextIndex}`);
      }
    }
  }

  function handleSelectCut(cuts: number) {
    dispatch({ type: 'SelectCut', cuts });
  }

  function handleToggleSegment(segmentIndex: number) {
    dispatch({ type: 'ToggleSegment', segmentIndex });
  }

  function handleSetShaded(shaded: number) {
    dispatch({ type: 'SetShadedCount', shaded });
  }

  function handleSetNumberLinePos(value: number) {
    dispatch({ type: 'SetNumberLinePos', value });
  }

  function handleStepNumberLine(direction: NumberLineStepDirection, fine: boolean) {
    dispatch({ type: 'StepNumberLine', direction, fine });
  }

  function handleToggleMultiSelect(id: string) {
    dispatch({ type: 'ToggleMultiSelect', id });
  }

  function handleMultiSelectKeydown(event: KeyboardEvent, index: number, total: number) {
    if (lessonState.phase !== 'active' || total === 0) {
      return;
    }
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % total;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + total) % total;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = total - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      event.stopPropagation();
      focusElementById(`${safePrefix}-ms-tile-${nextIndex}`);
    }
  }

  function handleFeedbackEnter() {
    if (!isFeedback) {
      return;
    }
    if (isCorrectFeedback || isRevealMissFeedback) {
      handleAdvance();
    } else {
      handleRetry();
    }
  }

  function handleStartOver() {
    dispatch({ type: 'ResetPuzzle' });
  }

  function handleSubmit() {
    dispatch({ type: 'SubmitAnswer' });
  }

  function handleRetry() {
    dispatch({ type: 'RetryPuzzle' });
  }

  function handleAdvance() {
    dispatch({ type: 'AdvancePuzzle' });
  }

  function handleRestart() {
    dispatch({ type: 'RestartLesson' });
  }

  function handleOpenExample() {
    dispatch({ type: 'OpenExample' });
  }

  function handleSkipOrCloseExample() {
    dispatch(
      lessonState.exampleOrigin === 'mid-puzzle'
        ? { type: 'CloseExample' }
        : { type: 'SkipExample' },
    );
  }

  function handleAdvanceExampleStep() {
    dispatch({ type: 'AdvanceExampleStep' });
  }

  function handleStepBackExample() {
    dispatch({ type: 'StepBackExample' });
  }

  function getFirstUnplacedTileId(slots: readonly (string | null)[]): string | null {
    if (currentPuzzle.kind !== 'order-three') {
      return null;
    }
    for (const tile of currentPuzzle.tiles) {
      if (!slots.includes(tile.id)) {
        return tile.id;
      }
    }
    return null;
  }

  async function placeOrderTileAndFocus(
    tileId: string,
    slotIndex: OrderSlotIndex,
    preferSlotFocus: boolean,
  ) {
    if (lessonState.phase !== 'active' || currentPuzzle.kind !== 'order-three') {
      return;
    }
    dispatch({ type: 'PlaceOrderTile', tileId, slotIndex });
    selectedOrderTileId = null;
    dragOverSlotIndex = null;
    await tick();

    const nextUnplaced = !preferSlotFocus ? getFirstUnplacedTileId(lessonState.orderSlots) : null;
    if (nextUnplaced) {
      focusElementById(`${safePrefix}-order-tile-${sanitizeDomToken(nextUnplaced)}`);
      return;
    }
    focusElementById(`${safePrefix}-order-slot-${slotIndex}`);
  }

  async function handleOrderTrayTileClick(tileId: string) {
    if (lessonState.phase !== 'active' || currentPuzzle.kind !== 'order-three') {
      return;
    }
    if (selectedOrderTileId === tileId) {
      selectedOrderTileId = null;
      return;
    }
    const emptyIndex = lessonState.orderSlots.indexOf(null);
    if (emptyIndex !== -1 && selectedOrderTileId === null) {
      await placeOrderTileAndFocus(tileId, emptyIndex as OrderSlotIndex, false);
      return;
    }
    selectedOrderTileId = tileId;
  }

  async function handleOrderSlotClick(slotIndex: OrderSlotIndex) {
    if (lessonState.phase !== 'active' || currentPuzzle.kind !== 'order-three') {
      return;
    }
    if (selectedOrderTileId !== null) {
      await placeOrderTileAndFocus(selectedOrderTileId, slotIndex, true);
      return;
    }
    if (lessonState.orderSlots[slotIndex] !== null) {
      dispatch({ type: 'RemoveOrderSlot', slotIndex });
      await tick();
      focusElementById(`${safePrefix}-order-slot-${slotIndex}`);
    }
  }

  async function handleOrderSlotKeydown(event: KeyboardEvent, slotIndex: OrderSlotIndex) {
    if (lessonState.phase !== 'active' || currentPuzzle.kind !== 'order-three') {
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      focusElementById(`${safePrefix}-order-slot-${(slotIndex + 1) % 3}`);
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      focusElementById(`${safePrefix}-order-slot-${(slotIndex + 2) % 3}`);
      return;
    }
    if (
      (event.key === 'Backspace' || event.key === 'Delete') &&
      lessonState.orderSlots[slotIndex] !== null
    ) {
      event.preventDefault();
      event.stopPropagation();
      dispatch({ type: 'RemoveOrderSlot', slotIndex });
      await tick();
      focusElementById(`${safePrefix}-order-slot-${slotIndex}`);
    }
  }

  function handleOrderTrayTileKeydown(
    event: KeyboardEvent,
    tileId: string,
    unplacedIds: readonly string[],
  ) {
    if (lessonState.phase !== 'active' || unplacedIds.length <= 1) {
      return;
    }
    const idx = unplacedIds.indexOf(tileId);
    if (idx === -1) {
      return;
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      event.stopPropagation();
      const nextId = unplacedIds[(idx + 1) % unplacedIds.length];
      if (nextId) {
        focusElementById(`${safePrefix}-order-tile-${sanitizeDomToken(nextId)}`);
      }
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      event.stopPropagation();
      const prevId = unplacedIds[(idx - 1 + unplacedIds.length) % unplacedIds.length];
      if (prevId) {
        focusElementById(`${safePrefix}-order-tile-${sanitizeDomToken(prevId)}`);
      }
    }
  }

  function handleTileDragStart(event: DragEvent, tileId: string) {
    if (lessonState.phase !== 'active') {
      event.preventDefault();
      return;
    }
    event.dataTransfer?.setData('text/plain', tileId);
  }

  function handleSlotDragOver(event: DragEvent, slotIndex: OrderSlotIndex) {
    if (lessonState.phase !== 'active') {
      return;
    }
    event.preventDefault();
    dragOverSlotIndex = slotIndex;
  }

  function handleSlotDragLeave(slotIndex: OrderSlotIndex) {
    if (dragOverSlotIndex === slotIndex) {
      dragOverSlotIndex = null;
    }
  }

  async function handleSlotDrop(event: DragEvent, slotIndex: OrderSlotIndex) {
    event.preventDefault();
    dragOverSlotIndex = null;
    if (lessonState.phase !== 'active' || currentPuzzle.kind !== 'order-three') {
      return;
    }
    const draggedId = event.dataTransfer?.getData('text/plain') ?? '';
    if (currentPuzzle.tiles.some((tile) => tile.id === draggedId)) {
      await placeOrderTileAndFocus(draggedId, slotIndex, true);
    }
  }

  async function handleWindowKeydown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey || isComplete) {
      return;
    }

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

    if (lessonState.phase === 'example') {
      if (event.key === 'Escape') {
        event.preventDefault();
        handleSkipOrCloseExample();
        return;
      }
      if (event.key === 'Enter') {
        const activeControl = target?.closest(
          'a[href], button:not(:disabled), [role="button"], [role="slider"]',
        ) as HTMLElement | null;
        if (!activeControl) {
          event.preventDefault();
          handleAdvanceExampleStep();
        }
      }
      return;
    }

    if (
      lessonState.phase === 'active' &&
      (currentPuzzle.kind === 'veiled-compare' ||
        currentPuzzle.kind === 'broken-claim' ||
        currentPuzzle.kind === 'tick-mistake' ||
        currentPuzzle.kind === 'duel-compare')
    ) {
      if (/^[1-9]$/.test(event.key)) {
        const choiceIndex = Number(event.key) - 1;
        const choice = currentPuzzle.choices[choiceIndex];
        if (choice) {
          event.preventDefault();
          dispatch({ type: 'SelectChoice', value: choice.value });
          focusElementById(`${safePrefix}-choice-${choiceIndex}`);
        }
        return;
      }
    }

    if (currentPuzzle.kind === 'multi-select-equiv' && lessonState.phase === 'active') {
      if (/^[1-9]$/.test(event.key)) {
        const optionIndex = Number(event.key) - 1;
        const option = currentPuzzle.options[optionIndex];
        if (option) {
          event.preventDefault();
          dispatch({ type: 'ToggleMultiSelect', id: option.id });
          focusElementById(`${safePrefix}-ms-tile-${optionIndex}`);
        }
        return;
      }
    }

    if (currentPuzzle.kind === 'order-three' && lessonState.phase === 'active') {
      if (event.key === 'Escape' && selectedOrderTileId !== null) {
        event.preventDefault();
        const prevSelected = selectedOrderTileId;
        selectedOrderTileId = null;
        await tick();
        focusElementById(`${safePrefix}-order-tile-${sanitizeDomToken(prevSelected)}`);
        return;
      }

      if (event.key === '1' || event.key === '2' || event.key === '3') {
        const slotIndex = (Number(event.key) - 1) as OrderSlotIndex;
        const tileId = selectedOrderTileId ?? getFirstUnplacedTileId(lessonState.orderSlots);
        if (tileId !== null) {
          event.preventDefault();
          await placeOrderTileAndFocus(tileId, slotIndex, false);
        }
        return;
      }
    }

    if (event.key === 'Enter') {
      const activeControl = target?.closest(
        'a[href], button:not(:disabled), [role="button"], [role="slider"]',
      ) as HTMLElement | null;
      if (activeControl) {
        return;
      }

      if (lessonState.phase === 'active' && canSubmit) {
        event.preventDefault();
        handleSubmit();
        return;
      }

      if (isFeedback) {
        event.preventDefault();
        if (isCorrectFeedback || isRevealMissFeedback) {
          handleAdvance();
        } else {
          handleRetry();
        }
      }
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#snippet skyStripeHatchSvg(patternId: string)}
  <svg class="tile-hatch-svg" aria-hidden="true" focusable="false">
    <defs>
      <pattern
        id={patternId}
        width="10"
        height="10"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <line x1="0" y1="0" x2="0" y2="10" stroke="var(--frac-hatch-stroke)" stroke-width="3" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#{patternId})" />
  </svg>
{/snippet}

{#snippet choiceControls(choices: readonly { readonly value: string; readonly label: string }[])}
  <div
    class="choices-grid choices-grid--{choices.length}"
    role="radiogroup"
    aria-label="Answer choices"
  >
    {#each choices as choice, idx (choice.value)}
      {@const isSelected = lessonState.selectedChoice === choice.value}
      {@const isMissChoice = isSelected && isFeedback && !isCorrectFeedback}
      <Button
        variant={isMissChoice ? 'miss' : isSelected ? 'selected' : 'outline'}
        size="lg"
        id="{safePrefix}-choice-{idx}"
        class="choice-btn"
        role="radio"
        aria-checked={isSelected}
        disabled={lessonState.phase !== 'active'}
        onclick={() => handleSelectChoice(choice.value)}
        onkeydown={(event: KeyboardEvent) => handleChoiceKeydown(event, idx, choices)}
      >
        {choice.label}
      </Button>
    {/each}
  </div>
{/snippet}

{#snippet exampleChoiceControls(
  choices: readonly {
    readonly value: string;
    readonly label: string;
    readonly selected: boolean;
  }[],
)}
  <div class="choices-grid choices-grid--{choices.length}" aria-hidden="true">
    {#each choices as choice (choice.value)}
      <Button
        variant={choice.selected ? 'selected' : 'outline'}
        size="lg"
        class="choice-btn"
        tabindex={-1}
        disabled={true}
        data-example-highlighted={choice.selected ? 'true' : undefined}
      >
        {choice.label}
      </Button>
    {/each}
  </div>
{/snippet}

{#key lessonState.sessionNumber}
  <PracticeSessionChrome
    lessonId={effectiveLessonId}
    title={lessonState.spec.title}
    mobileTitle={lessonState.spec.mobileTitle}
    meta={lessonState.spec.meta}
    {progressCurrent}
    {progressTotal}
    {progressAnimateSheen}
    stageVariant="spacious"
    {isGuest}
    {activeChildName}
    {exitHref}
    {overviewHref}
    {courseHref}
    {courseTitle}
    {nextLesson}
    {unifiedPrompt}
    completion={chromeCompletion}
    class="fractions-lesson"
  >
    {#snippet stage()}
      <div
        class="stage-shell"
        class:stage-shell--example={isExample}
        data-puzzle-id={currentPuzzle.id}
        data-puzzle-kind={currentPuzzle.kind}
        data-example-stage={isExample ? currentPuzzle.kind : undefined}
        data-example-step={isExample ? lessonState.exampleStep : undefined}
      >
        {#if isExample}
          {#if currentPuzzle.kind === 'veiled-compare'}
            {@const isStep2 = lessonState.exampleStep === 2}
            <div class="stage-visual">
              <div class="bars-stage">
                <div class="callout-lane">
                  {#if isStep2}
                    {#key commitAnimKey}
                      <div class="proof-pill proof-pill--leaf proof-pill--fade" style:left="50%">
                        1/2 is wider than 1/6
                      </div>
                    {/key}
                  {/if}
                </div>

                <div class="bars-body">
                  <div class="bars-guides-layer">
                    {#if isStep2}
                      {#key commitAnimKey}
                        <div
                          class="guide-vline guide-vline--leaf guide-vline--grow"
                          style:left="50%"
                        ></div>
                      {/key}
                    {/if}
                  </div>

                  <div class="bar-row">
                    <FractionBarSvg
                      tone="leaf"
                      veiled={!isStep2}
                      geometry={isStep2 ? EX_VEILED_TOP_BAR : null}
                      animateShutterReveal={isStep2}
                      shutterDelayMs={0}
                    />
                    <div class="bar-badge bar-badge--leaf">
                      <FractionExpression exprKey="1/2" {renderedMathMap} size="md" />
                    </div>
                  </div>

                  <div class="bar-row">
                    <FractionBarSvg
                      tone="sky"
                      veiled={!isStep2}
                      geometry={isStep2 ? EX_VEILED_BOT_BAR : null}
                      animateShutterReveal={isStep2}
                      shutterDelayMs={40}
                    />
                    <div class="bar-badge bar-badge--sky">
                      <FractionExpression exprKey="1/6" {renderedMathMap} size="md" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="stage-controls">
              {@render exampleChoiceControls(EX_VEILED_CHOICES)}
            </div>
          {:else if currentPuzzle.kind === 'broken-claim'}
            {@const isStep2 = lessonState.exampleStep === 2}
            <div class="stage-visual">
              <div class="claim-wrap">
                <p class="claim-context">Sam shaded 1 of 3 pieces and called it 1/3.</p>

                <div class="a2-arena-wrap">
                  <div class="a2-callout-lane">
                    {#if isStep2}
                      <span class="a2-section-label a2-reveal-fade">Equal thirds</span>
                    {/if}
                  </div>

                  <div class="a2-arena">
                    <div class="a2-whole-frame" class:is-faded={isStep2} aria-hidden="true"></div>

                    {#if isStep2}
                      <div
                        class="a2-ref-bar a2-ref-bar--thirds a2-reveal-fade"
                        aria-label="Reference whole bar split into 3 equal thirds"
                      >
                        {#each EX_BROKEN_THIRDS as thirdIdx (thirdIdx)}
                          <div class="a2-ref-cell {thirdIdx === 0 ? 'a2-ref-cell--first' : ''}">
                            1/3
                          </div>
                        {/each}
                      </div>

                      <div class="a2-stack-label a2-reveal-fade">Sam's 3 pieces</div>
                    {/if}

                    {#each EX_BROKEN_PIECES as piece (piece.index)}
                      <div
                        class="a2-piece {piece.isShaded ? 'a2-piece--shaded' : 'a2-piece--plain'}"
                        class:is-stacked={isStep2}
                        style:--start-left="{piece.initialLeftPct}%"
                        style:--piece-width="calc({piece.widthPct}% - 2px)"
                        style:--piece-idx={piece.stackedRowIndex}
                      ></div>
                    {/each}
                  </div>
                </div>
              </div>
            </div>

            <div class="stage-controls">
              {@render exampleChoiceControls(EX_BROKEN_CHOICES)}
            </div>
          {:else if currentPuzzle.kind === 'mystery-bar'}
            {@const isStep2 = lessonState.exampleStep === 2}
            <div class="stage-visual">
              <div class="bars-stage">
                <div class="callout-lane">
                  {#if isStep2}
                    {#key commitAnimKey}
                      <div class="proof-pill proof-pill--leaf proof-pill--fade" style:left="50%">
                        2/4 = 1/2
                      </div>
                    {/key}
                  {/if}
                </div>

                <div class="bars-body">
                  <div class="bars-guides-layer" class:is-slid={isStep2}>
                    {#if isStep2}
                      {#key commitAnimKey}
                        <div
                          class="guide-vline guide-vline--leaf guide-vline--fade"
                          style:left="50%"
                        ></div>
                      {/key}
                    {/if}
                  </div>

                  <div class="bar-row">
                    <FractionBarSvg
                      variant="mystery"
                      mysteryTargetPct={50}
                      mysteryCuts={2}
                      showMysteryCuts={isStep2}
                    />
                    <div class="bar-badge {isStep2 ? 'bar-badge--leaf' : 'bar-badge--amber'}">
                      {#if isStep2}
                        <FractionExpression exprKey="1/2" {renderedMathMap} size="md" />
                      {:else}
                        ?
                      {/if}
                    </div>
                  </div>

                  <div class="bar-row bar-row--user" class:is-slid-row={isStep2}>
                    <FractionBarSvg
                      interactive={false}
                      geometry={isStep2 ? EX_MYSTERY_USER_STEP2 : EX_MYSTERY_USER_STEP1}
                    />
                    <div class="bar-badge {isStep2 ? 'bar-badge--sky' : 'bar-badge--muted'}">
                      <FractionExpression
                        exprKey={isStep2 ? '2/4' : '0/4'}
                        {renderedMathMap}
                        size="md"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="stage-controls" aria-hidden="true">
              <FractionCutPicker
                cutOptions={[2, 3, 4, 6]}
                lockedCuts={[]}
                selectedCuts={4}
                disabled={true}
                canReset={false}
                onSelectCut={NOOP_CUT}
                onStartOver={NOOP}
              />
            </div>
          {:else if currentPuzzle.kind === 'open-constraint'}
            {@const isStep2 = lessonState.exampleStep === 2}
            <div class="stage-visual">
              <div class="bars-stage">
                <div class="callout-lane">
                  {#if isStep2}
                    {#key commitAnimKey}
                      <div class="proof-pill proof-pill--leaf proof-pill--left proof-pill--fade">
                        1/5 &lt; 1/3 &lt; 1/2
                      </div>
                    {/key}
                  {/if}
                </div>

                <div class="bars-body bars-body--compact">
                  <div class="bars-guides-layer">
                    {#if isStep2}
                      <div class="guide-vline guide-vline--subtle" style:left="20%"></div>
                      <div
                        class="guide-vline guide-vline--leaf guide-vline--fade"
                        style:left="33.3333%"
                      ></div>
                      <div class="guide-vline guide-vline--subtle" style:left="50%"></div>
                    {/if}
                  </div>

                  <div class="bar-row">
                    <FractionBarSvg tone="leaf" geometry={EX_OPEN_UPPER_BAR} />
                    <div class="bar-badge bar-badge--leaf">
                      <FractionExpression exprKey="1/2" {renderedMathMap} size="md" />
                    </div>
                  </div>

                  <div class="bar-row">
                    <FractionBarSvg
                      interactive={false}
                      geometry={isStep2 ? EX_OPEN_USER_STEP2 : EX_OPEN_USER_STEP1}
                    />
                    <div class="bar-badge {isStep2 ? 'bar-badge--sky' : 'bar-badge--muted'}">
                      <FractionExpression
                        exprKey={isStep2 ? '1/3' : '0/3'}
                        {renderedMathMap}
                        size="md"
                      />
                    </div>
                  </div>

                  <div class="bar-row bar-row--lower" class:is-hidden-lane={!isStep2}>
                    {#if isStep2}
                      <FractionBarSvg tone="leaf" geometry={EX_OPEN_LOWER_BAR} />
                      <div class="bar-badge bar-badge--leaf">
                        <FractionExpression exprKey="1/5" {renderedMathMap} size="md" />
                      </div>
                    {:else}
                      <div class="bar-lane-placeholder"></div>
                      <div class="bar-badge-placeholder"></div>
                    {/if}
                  </div>
                </div>
              </div>
            </div>

            <div class="stage-controls" aria-hidden="true">
              <FractionCutPicker
                cutOptions={[2, 3, 4, 5, 6]}
                lockedCuts={[]}
                selectedCuts={3}
                disabled={true}
                canReset={false}
                onSelectCut={NOOP_CUT}
                onStartOver={NOOP}
              />
            </div>
          {:else if currentPuzzle.kind === 'tick-mistake'}
            {@const isStep2 = lessonState.exampleStep === 2}
            <div class="stage-visual">
              <div class="claim-wrap">
                <p class="claim-context">2 interior tick marks divide 0 to 1 into equal spaces.</p>
                <FractionNumberLineSvg
                  variant="tick-mistake"
                  tickMistakeGeometry={isStep2 ? EX_TICK_MISTAKE_STEP2 : EX_TICK_MISTAKE_STEP1}
                  pinFraction={[1, 3]}
                  trueFraction={[1, 3]}
                  showProofArcs={isStep2}
                  {commitAnimKey}
                  {renderedMathMap}
                />
              </div>
            </div>

            <div class="stage-controls">
              {@render exampleChoiceControls(EX_TICK_CHOICES)}
            </div>
          {:else if currentPuzzle.kind === 'number-line'}
            {@const isStep2 = lessonState.exampleStep === 2}
            <div class="stage-visual">
              <FractionNumberLineSvg
                variant="number-line"
                numberLineGeometry={isStep2 ? EX_NL_STEP2 : EX_NL_STEP1}
                targetNum={1}
                targetDen={3}
                pinPlaced={isStep2}
                pinValue={1 / 3}
                interactive={false}
                isCorrect={isStep2}
                showProofArcs={isStep2}
                {commitAnimKey}
                {renderedMathMap}
              />
            </div>

            <div class="stage-controls">
              <span class="nl-caption">
                {isStep2 ? 'First jump lands on 1/3.' : 'Example: place 1/3 on the 0 to 1 line.'}
              </span>
            </div>
          {:else if currentPuzzle.kind === 'equiv-bar'}
            {@const isStep2 = lessonState.exampleStep === 2}
            <div class="stage-visual">
              <div class="bars-stage">
                <div class="callout-lane">
                  {#if isStep2}
                    {#key commitAnimKey}
                      <div class="proof-pill proof-pill--leaf proof-pill--fade" style:left="50%">
                        1/2 = 2/4
                      </div>
                    {/key}
                  {/if}
                </div>

                <div class="bars-body">
                  <div class="bars-guides-layer" class:is-slid={isStep2}>
                    {#if isStep2}
                      {#key commitAnimKey}
                        <div
                          class="guide-vline guide-vline--leaf guide-vline--grow"
                          style:left="50%"
                        ></div>
                      {/key}
                    {/if}
                  </div>

                  <div class="bar-row">
                    <FractionBarSvg
                      tone="leaf"
                      geometry={isStep2 ? EX_EQUIV_REF_STEP2 : EX_EQUIV_REF_STEP1}
                      animateOverlay={isStep2}
                    />
                    <div class="bar-badge bar-badge--leaf">
                      <FractionExpression exprKey="1/2" {renderedMathMap} size="md" />
                    </div>
                  </div>

                  <div class="bar-row bar-row--user" class:is-slid-row={isStep2}>
                    <FractionBarSvg
                      interactive={false}
                      geometry={isStep2 ? EX_EQUIV_USER_STEP2 : EX_EQUIV_USER_STEP1}
                    />
                    <div class="bar-badge {isStep2 ? 'bar-badge--sky' : 'bar-badge--muted'}">
                      <FractionExpression
                        exprKey={isStep2 ? '2/4' : '0/4'}
                        {renderedMathMap}
                        size="md"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div class="stage-controls" aria-hidden="true">
              <FractionCutPicker
                cutOptions={[2, 3, 4, 6]}
                lockedCuts={[]}
                selectedCuts={4}
                disabled={true}
                canReset={false}
                onSelectCut={NOOP_CUT}
                onStartOver={NOOP}
              />
            </div>
          {:else if currentPuzzle.kind === 'multi-select-equiv'}
            {@const isStep2 = lessonState.exampleStep === 2}
            {#if !isStep2}
              <div class="stage-visual">
                <div class="ms-grid ms-grid--three" aria-hidden="true">
                  {#each EX_MS_OPTIONS as opt (opt.id)}
                    <button
                      type="button"
                      class="ms-card"
                      class:is-selected={opt.isMatch}
                      tabindex={-1}
                      disabled={true}
                      data-example-highlighted={opt.isMatch ? 'true' : undefined}
                    >
                      <span class="ms-check" aria-hidden="true">
                        {#if opt.isMatch}
                          <Check size={14} strokeWidth={3} />
                        {/if}
                      </span>
                      <FractionExpression exprKey={opt.id} {renderedMathMap} size="lg" />
                    </button>
                  {/each}
                </div>
              </div>

              <div class="stage-controls">
                <span class="nl-caption">Example target: fractions equal to 1/3.</span>
              </div>
            {:else}
              <div class="stage-visual">
                <div class="bars-stage">
                  <div class="ms-ruler-header" aria-label="Example fraction ruler from 0 to 1">
                    <span class="ms-ruler-label ms-ruler-label--left">
                      <FractionExpression exprKey="0" {renderedMathMap} size="sm" />
                    </span>
                    <span class="ms-ruler-label ms-ruler-label--half" style:left="33.3333%">
                      <FractionExpression exprKey="1/3" {renderedMathMap} size="sm" />
                    </span>
                    <span class="ms-ruler-label ms-ruler-label--right">
                      <FractionExpression exprKey="1" {renderedMathMap} size="sm" />
                    </span>
                  </div>

                  <div class="bars-body bars-body--quad">
                    <div class="bars-guides-layer">
                      {#key commitAnimKey}
                        <div
                          class="guide-vline guide-vline--leaf guide-vline--grow"
                          style:left="33.3333%"
                        ></div>
                      {/key}
                    </div>

                    {#each EX_MS_OPTIONS as opt, rowIdx (opt.id)}
                      <div class="bar-row">
                        <FractionBarSvg
                          tone={opt.bar.tone}
                          geometry={opt.bar}
                          compactQuad={true}
                          revealFillRace={true}
                          animateRace={true}
                          raceDelayMs={120 + rowIdx * 70}
                          shortfallRangePct={opt.shortfallRangePct}
                          animateShortfall={opt.shortfallRangePct !== null}
                        />
                        <div
                          class="bar-badge bar-badge--quad {opt.isMatch
                            ? 'bar-badge--leaf'
                            : 'bar-badge--amber'}"
                        >
                          <FractionExpression exprKey={opt.id} {renderedMathMap} size="sm" />
                        </div>
                      </div>
                    {/each}
                  </div>
                </div>
              </div>

              <div class="stage-controls">
                <span class="nl-caption">2/6 and 3/9 match the 1/3 guide line.</span>
              </div>
            {/if}
          {:else if currentPuzzle.kind === 'duel-compare'}
            {@const isStep2 = lessonState.exampleStep === 2}
            {#if !isStep2}
              <div class="stage-visual">
                <div class="duel-grid">
                  <div class="duel-card">
                    <div class="duel-card-stripe duel-card-stripe--leaf" aria-hidden="true"></div>
                    <FractionExpression exprKey="1/3" {renderedMathMap} size="lg" />
                  </div>

                  <span class="duel-vs">vs</span>

                  <div class="duel-card">
                    <div class="duel-card-stripe duel-card-stripe--sky" aria-hidden="true">
                      {@render skyStripeHatchSvg(`${safePrefix}-ex-duel-right-3-4`)}
                    </div>
                    <FractionExpression exprKey="3/4" {renderedMathMap} size="lg" />
                  </div>
                </div>
              </div>
            {:else}
              <div class="stage-visual">
                <div class="bars-stage">
                  <div class="callout-lane">
                    {#key commitAnimKey}
                      <div
                        class="proof-pill proof-pill--amber proof-pill--fade-fast"
                        style:left="50%"
                      >
                        1/3 &lt; 1/2 &lt; 3/4
                      </div>
                    {/key}
                  </div>

                  <div class="duel-ruler-header" aria-label="Example fraction ruler from 0 to 1">
                    <span class="duel-ruler-label duel-ruler-label--left">
                      <FractionExpression exprKey="0" {renderedMathMap} size="sm" />
                    </span>
                    <span class="duel-ruler-label duel-ruler-label--half-amber" style:left="50%">
                      <FractionExpression exprKey="1/2" {renderedMathMap} size="sm" />
                    </span>
                    <span class="duel-ruler-label duel-ruler-label--right">
                      <FractionExpression exprKey="1" {renderedMathMap} size="sm" />
                    </span>
                  </div>

                  <div class="bars-body">
                    <div class="bars-guides-layer">
                      {#key commitAnimKey}
                        <div class="guide-vline guide-vline--grow-immediate" style:left="50%"></div>
                      {/key}
                    </div>

                    <div class="bar-row">
                      <FractionBarSvg
                        tone="leaf"
                        geometry={EX_DUEL_LEFT_BAR}
                        revealFillRace={true}
                        animateRace={true}
                        raceDelayMs={180}
                      />
                      <div class="bar-badge bar-badge--leaf">
                        <FractionExpression exprKey="1/3" {renderedMathMap} size="md" />
                      </div>
                    </div>

                    <div class="bar-row">
                      <FractionBarSvg
                        tone="sky"
                        geometry={EX_DUEL_RIGHT_BAR}
                        revealFillRace={true}
                        animateRace={true}
                        raceDelayMs={240}
                      />
                      <div class="bar-badge bar-badge--sky">
                        <FractionExpression exprKey="3/4" {renderedMathMap} size="md" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            {/if}

            <div class="stage-controls">
              {@render exampleChoiceControls(EX_DUEL_CHOICES)}
            </div>
          {:else if currentPuzzle.kind === 'order-three'}
            {@const isStep2 = lessonState.exampleStep === 2}
            <div class="stage-visual">
              <div class="order-slots-row" aria-hidden="true">
                {#each EX_ORDER_TILES as tile, slotIdx (tile.id)}
                  {@const isPlaced = isStep2 || slotIdx < 2}
                  <div class="order-slot-col">
                    <button
                      type="button"
                      class="order-slot"
                      class:is-filled={isPlaced}
                      class:is-drop-ready={!isPlaced}
                      tabindex={-1}
                      disabled={true}
                    >
                      {#if isPlaced}
                        <span class="order-tile-face">
                          <span
                            class="order-tile-stripe order-tile-stripe--{tile.tone}"
                            aria-hidden="true"
                          >
                            {#if tile.tone === 'sky'}
                              {@render skyStripeHatchSvg(
                                `${safePrefix}-ex-order-slot-${slotIdx}-${sanitizeDomToken(tile.id)}`,
                              )}
                            {/if}
                          </span>
                          <FractionExpression exprKey={tile.id} {renderedMathMap} size="md" />
                        </span>
                      {/if}
                    </button>
                    <span class="order-slot-label">{ORDER_SLOT_LABELS[slotIdx]}</span>
                  </div>
                {/each}
              </div>

              {#if isStep2}
                <div class="race-wrap">
                  <div class="race-ruler-header">
                    {#each EX_ORDER_RULER_TICKS as tickMark (tickMark.label)}
                      <span
                        class="race-ruler-label {tickMark.pct === 0
                          ? 'race-ruler-label--left'
                          : tickMark.pct === 100
                            ? 'race-ruler-label--right'
                            : ''}"
                        style:left={tickMark.pct > 0 && tickMark.pct < 100
                          ? `${tickMark.pct}%`
                          : undefined}
                      >
                        <FractionExpression exprKey={tickMark.label} {renderedMathMap} size="sm" />
                      </span>
                    {/each}
                  </div>

                  <div class="race-bars">
                    <div class="bars-guides-layer bars-guides-layer--race">
                      <div class="guide-vline" style:left="50%"></div>
                      <div class="guide-vline guide-vline--subtle" style:left="100%"></div>
                    </div>

                    {#each EX_ORDER_TILES as tile, rowIdx (tile.id)}
                      <div class="race-row">
                        <FractionBarSvg
                          variant="race"
                          tone={tile.tone}
                          raceFillPct={tile.fillPct}
                          animateRace={true}
                          raceDelayMs={rowIdx * 95}
                        />
                        <div class="race-badge">
                          <FractionExpression exprKey={tile.id} {renderedMathMap} size="sm" />
                        </div>
                      </div>
                    {/each}
                  </div>
                </div>
              {/if}
            </div>

            <div class="stage-controls">
              {#if !isStep2}
                <div class="order-tray" aria-hidden="true">
                  <button
                    type="button"
                    class="order-tile is-selected"
                    tabindex={-1}
                    disabled={true}
                    data-example-highlighted="true"
                  >
                    <span class="order-tile-stripe order-tile-stripe--amber" aria-hidden="true"
                    ></span>
                    <FractionExpression exprKey="1/2" {renderedMathMap} size="md" />
                  </button>
                </div>
                <span class="order-caption">Tap a tile to place it into the next open slot.</span>
              {:else}
                <span class="order-caption">Bars line up from smallest to largest.</span>
              {/if}
            </div>
          {/if}
        {:else if currentPuzzle.kind === 'veiled-compare' && visualState.kind === 'veiled-compare'}
          {@const topExpr = `${currentPuzzle.top.num}/${currentPuzzle.top.den}`}
          {@const botExpr = `${currentPuzzle.bot.num}/${currentPuzzle.bot.den}`}
          {@const isDoubleEighth = currentPuzzle.proofMode === 'slide-double-eighth'}
          {@const pillLeftPct =
            visualState.winnerPct !== null ? Math.max(28, Math.min(72, visualState.winnerPct)) : 50}
          <div class="stage-visual">
            <div class="bars-stage">
              <div class="callout-lane">
                {#if visualState.revealProof && visualState.proofPill}
                  {#key commitAnimKey}
                    <div
                      class="proof-pill proof-pill--leaf proof-pill--fade {isDoubleEighth
                        ? 'proof-pill--left'
                        : ''}"
                      style:left={isDoubleEighth ? undefined : `${pillLeftPct}%`}
                    >
                      {visualState.proofPill}
                    </div>
                  {/key}
                {/if}
              </div>

              <div class="bars-body">
                <div class="bars-guides-layer">
                  {#if visualState.revealProof && visualState.winnerPct !== null}
                    {#key commitAnimKey}
                      <div
                        class="guide-vline guide-vline--leaf guide-vline--grow"
                        style:left="{visualState.winnerPct}%"
                      ></div>
                    {/key}
                  {/if}
                </div>

                <div class="bar-row">
                  <FractionBarSvg
                    tone="leaf"
                    veiled={visualState.shutterClosed}
                    geometry={visualState.topBar}
                    animateShutterReveal={visualState.revealProof}
                    shutterDelayMs={0}
                  />
                  <div class="bar-badge bar-badge--leaf">
                    <FractionExpression exprKey={topExpr} {renderedMathMap} size="md" />
                  </div>
                </div>

                <div class="bar-row">
                  <FractionBarSvg
                    tone="sky"
                    veiled={visualState.shutterClosed}
                    geometry={visualState.botBar}
                    animateShutterReveal={visualState.revealProof}
                    shutterDelayMs={40}
                    ghostSlice={visualState.ghostSlice}
                    animateGhost={visualState.revealProof && visualState.ghostSlice !== null}
                  />
                  <div class="bar-badge bar-badge--sky">
                    <FractionExpression exprKey={botExpr} {renderedMathMap} size="md" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="stage-controls">
            {@render choiceControls(currentPuzzle.choices)}
          </div>
        {:else if currentPuzzle.kind === 'broken-claim' && visualState.kind === 'broken-claim'}
          <div class="stage-visual">
            <div class="claim-wrap">
              <p class="claim-context">{currentPuzzle.context}</p>

              <div class="a2-arena-wrap">
                <div class="a2-callout-lane">
                  {#if visualState.showReferenceBar}
                    <span class="a2-section-label a2-reveal-fade">
                      {currentPuzzle.referenceLabel}
                    </span>
                  {/if}
                </div>

                <div class="a2-arena">
                  <div
                    class="a2-whole-frame"
                    class:is-faded={visualState.showStackedLadder}
                    aria-hidden="true"
                  ></div>

                  {#if visualState.showReferenceBar}
                    <div
                      class="a2-ref-bar a2-reveal-fade"
                      aria-label="Reference whole bar split into 4 equal quarters"
                    >
                      {#each visualState.geometry.referenceQuarters as quarter (quarter.index)}
                        <div class="a2-ref-cell {quarter.index === 0 ? 'a2-ref-cell--first' : ''}">
                          1/4
                        </div>
                      {/each}
                    </div>

                    <div class="a2-stack-label a2-reveal-fade">{currentPuzzle.stackLabel}</div>
                  {/if}

                  {#each visualState.geometry.pieces as piece (piece.index)}
                    <div
                      class="a2-piece {piece.isShaded ? 'a2-piece--shaded' : 'a2-piece--plain'}"
                      class:is-stacked={visualState.showStackedLadder}
                      style:--start-left="{piece.initialLeftPct}%"
                      style:--piece-width="calc({piece.widthPct}% - 2px)"
                      style:--piece-idx={piece.stackedRowIndex}
                      data-piece-index={piece.index}
                    ></div>
                  {/each}
                </div>
              </div>
            </div>
          </div>

          <div class="stage-controls">
            {@render choiceControls(currentPuzzle.choices)}
          </div>
        {:else if currentPuzzle.kind === 'mystery-bar' && visualState.kind === 'mystery-bar'}
          {@const targetExpr = `${currentPuzzle.targetNum}/${currentPuzzle.targetDen}`}
          {@const userExpr = `${lessonState.shaded}/${lessonState.cuts}`}
          {@const isExactMatch =
            lessonState.cuts === currentPuzzle.targetDen &&
            lessonState.shaded === currentPuzzle.targetNum}
          <div class="stage-visual">
            <div class="bars-stage">
              <div class="callout-lane">
                {#if visualState.showLockLine}
                  <div
                    class="proof-pill proof-pill--leaf proof-pill--fade"
                    style:left="{Math.max(24, visualState.targetPct)}%"
                  >
                    {isExactMatch ? `Exact match: ${targetExpr}` : `${userExpr} = ${targetExpr}`}
                  </div>
                {:else if visualState.gapBracket && visualState.gapDirection}
                  <div
                    class="proof-pill proof-pill--amber proof-pill--fade"
                    style:left="{Math.max(20, Math.min(80, visualState.gapBracket.midPct))}%"
                  >
                    {visualState.gapDirection === 'short' ? 'Too short' : 'Too long'}
                  </div>
                {/if}
              </div>

              <div class="bars-body">
                <div class="bars-guides-layer" class:is-slid={visualState.showAlignmentGuide}>
                  {#if visualState.showLockLine}
                    <div
                      class="guide-vline guide-vline--leaf guide-vline--fade"
                      style:left="{visualState.targetPct}%"
                    ></div>
                  {:else if visualState.gapBracket}
                    <div
                      class="gap-bracket"
                      style:left="{visualState.gapBracket.leftPct}%"
                      style:width="{Math.max(1.5, visualState.gapBracket.widthPct)}%"
                    ></div>
                  {/if}
                </div>

                <div class="bar-row">
                  <FractionBarSvg
                    variant="mystery"
                    mysteryTargetPct={visualState.targetPct}
                    mysteryCuts={currentPuzzle.targetDen}
                    showMysteryCuts={visualState.revealTargetValue}
                  />
                  <div
                    class="bar-badge {isCorrectFeedback ? 'bar-badge--leaf' : 'bar-badge--amber'}"
                    data-target-badge="true"
                  >
                    {#if visualState.revealTargetValue}
                      <FractionExpression exprKey={targetExpr} {renderedMathMap} size="md" />
                    {:else}
                      ?
                    {/if}
                  </div>
                </div>

                <div
                  class="bar-row bar-row--user"
                  class:is-slid-row={visualState.showAlignmentGuide}
                >
                  <FractionBarSvg
                    interactive={lessonState.phase === 'active'}
                    geometry={visualState.userBar}
                    trackId="{safePrefix}-interactive-bar"
                    ariaLabel="Shaded pieces in your bar"
                    onToggleSegment={handleToggleSegment}
                    onSetShaded={handleSetShaded}
                  />
                  <div
                    class="bar-badge {visualState.showUserBadge
                      ? 'bar-badge--sky'
                      : 'bar-badge--muted'}"
                    data-user-badge="true"
                  >
                    {#if visualState.showUserBadge}
                      <FractionExpression exprKey={userExpr} {renderedMathMap} size="md" />
                    {:else}
                      ?
                    {/if}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="stage-controls">
            <FractionCutPicker
              cutOptions={currentPuzzle.cutOptions}
              lockedCuts={currentPuzzle.lockedCuts}
              selectedCuts={lessonState.cuts}
              disabled={lessonState.phase !== 'active'}
              canReset={canResetBar}
              onSelectCut={handleSelectCut}
              onStartOver={handleStartOver}
            />
          </div>
        {:else if currentPuzzle.kind === 'open-constraint' && visualState.kind === 'open-constraint'}
          {@const upperExpr = `${currentPuzzle.upperNum}/${currentPuzzle.upperDen}`}
          {@const lowerExpr = `${currentPuzzle.lowerNum}/${currentPuzzle.lowerDen}`}
          {@const userExpr = `${lessonState.shaded}/${lessonState.cuts}`}
          {@const upperPct = (currentPuzzle.upperNum / currentPuzzle.upperDen) * 100}
          {@const lowerPct = (currentPuzzle.lowerNum / currentPuzzle.lowerDen) * 100}
          {@const missDetail = lessonState.feedback?.missDetail ?? null}
          <div class="stage-visual">
            <div class="bars-stage">
              <div class="callout-lane">
                {#if isCorrectFeedback}
                  <div class="proof-pill proof-pill--leaf proof-pill--left proof-pill--fade">
                    {lowerExpr} &lt; 1/{lessonState.cuts} &lt; {upperExpr}
                  </div>
                {:else if isFeedback && missDetail === 'not-unit'}
                  <div class="proof-pill proof-pill--amber proof-pill--left proof-pill--fade">
                    Shade 1 piece only
                  </div>
                {:else if isFeedback && missDetail === 'too-big'}
                  <div class="proof-pill proof-pill--amber proof-pill--fade" style:left="34%">
                    Not smaller than {upperExpr}
                  </div>
                {:else if isFeedback && missDetail === 'too-small'}
                  <div class="proof-pill proof-pill--amber proof-pill--left proof-pill--fade">
                    Not bigger than {lowerExpr}
                  </div>
                {/if}
              </div>

              <div class="bars-body bars-body--compact">
                <div class="bars-guides-layer">
                  {#if isCorrectFeedback}
                    <div
                      class="guide-vline guide-vline--subtle"
                      style:left="{lowerPct}%"
                      data-guide="lower-bound"
                    ></div>
                    <div
                      class="guide-vline guide-vline--leaf guide-vline--fade"
                      style:left="{(1 / lessonState.cuts) * 100}%"
                      data-guide="user-bound"
                    ></div>
                    <div
                      class="guide-vline guide-vline--subtle"
                      style:left="{upperPct}%"
                      data-guide="upper-bound"
                    ></div>
                  {:else if visualState.showUpperBoundGuide}
                    <div
                      class="guide-vline guide-vline--upper-only"
                      style:left="{upperPct}%"
                      data-guide="upper-bound"
                    ></div>
                  {:else if visualState.showLowerBoundGuide}
                    <div
                      class="guide-vline guide-vline--lower-only"
                      style:left="{lowerPct}%"
                      data-guide="lower-bound"
                    ></div>
                  {/if}
                </div>

                <div class="bar-row">
                  <FractionBarSvg tone="leaf" geometry={visualState.upperBar} />
                  <div class="bar-badge bar-badge--leaf">
                    <FractionExpression exprKey={upperExpr} {renderedMathMap} size="md" />
                  </div>
                </div>

                <div class="bar-row">
                  <FractionBarSvg
                    interactive={lessonState.phase === 'active'}
                    geometry={visualState.userBar}
                    trackId="{safePrefix}-interactive-bar"
                    ariaLabel="Shaded pieces in your bar"
                    onToggleSegment={handleToggleSegment}
                    onSetShaded={handleSetShaded}
                  />
                  <div
                    class="bar-badge {lessonState.shaded > 0
                      ? 'bar-badge--sky'
                      : 'bar-badge--muted'}"
                  >
                    <FractionExpression exprKey={userExpr} {renderedMathMap} size="md" />
                  </div>
                </div>

                <div
                  class="bar-row bar-row--lower"
                  class:is-hidden-lane={!visualState.showLowerBoundBar}
                  data-lower-bound-revealed={visualState.showLowerBoundBar ? 'true' : 'false'}
                  aria-hidden={!visualState.showLowerBoundBar}
                >
                  {#if visualState.showLowerBoundBar && visualState.lowerBar}
                    <FractionBarSvg tone="leaf" geometry={visualState.lowerBar} />
                    <div class="bar-badge bar-badge--leaf">
                      <FractionExpression exprKey={lowerExpr} {renderedMathMap} size="md" />
                    </div>
                  {:else}
                    <div class="bar-lane-placeholder"></div>
                    <div class="bar-badge-placeholder"></div>
                  {/if}
                </div>
              </div>
            </div>
          </div>

          <div class="stage-controls">
            <FractionCutPicker
              cutOptions={currentPuzzle.cutOptions}
              lockedCuts={currentPuzzle.lockedCuts}
              selectedCuts={lessonState.cuts}
              disabled={lessonState.phase !== 'active'}
              canReset={canResetBar}
              onSelectCut={handleSelectCut}
              onStartOver={handleStartOver}
            />
          </div>
        {:else if currentPuzzle.kind === 'number-line' && visualState.kind === 'number-line'}
          <div class="stage-visual">
            <FractionNumberLineSvg
              variant="number-line"
              numberLineGeometry={visualState.geometry}
              targetNum={currentPuzzle.targetNum}
              targetDen={currentPuzzle.targetDen}
              pinPlaced={visualState.pinPlaced}
              pinValue={lessonState.pinValue}
              interactive={lessonState.phase === 'active'}
              isMiss={isFeedback && !isCorrectFeedback}
              isCorrect={isCorrectFeedback}
              showProofArcs={visualState.showProofArcs}
              {commitAnimKey}
              sliderId="{safePrefix}-nl-rail"
              {renderedMathMap}
              onSetPos={handleSetNumberLinePos}
              onStep={handleStepNumberLine}
              onSubmit={handleSubmit}
              onFeedbackEnter={handleFeedbackEnter}
            />
          </div>

          <div class="stage-controls">
            <div class="controls-footer-row">
              <span
                class="nl-caption"
                class:is-caption-hidden={lessonState.phase !== 'active'}
                aria-hidden={lessonState.phase !== 'active'}
              >
                Tap or drag along the line
              </span>
              <Button
                variant="outline"
                size="md"
                class="quiet-reset-btn"
                disabled={!canResetNumberLine}
                onclick={handleStartOver}
              >
                Start Over
              </Button>
            </div>
          </div>
        {:else if currentPuzzle.kind === 'tick-mistake' && visualState.kind === 'tick-mistake'}
          <div class="stage-visual">
            <div class="claim-wrap">
              <p class="claim-context">{currentPuzzle.context}</p>
              <FractionNumberLineSvg
                variant="tick-mistake"
                tickMistakeGeometry={visualState.geometry}
                pinFraction={currentPuzzle.pinFraction}
                trueFraction={currentPuzzle.trueFraction}
                showProofArcs={visualState.showProofArcs}
                {commitAnimKey}
                {renderedMathMap}
              />
            </div>
          </div>

          <div class="stage-controls">
            {@render choiceControls(currentPuzzle.choices)}
          </div>
        {:else if currentPuzzle.kind === 'equiv-bar' && visualState.kind === 'equiv-bar'}
          {@const refExpr = `${currentPuzzle.refNum}/${currentPuzzle.refDen}`}
          {@const userExpr = `${visualState.userBar.shaded}/${visualState.userBar.cuts}`}
          {@const refPct = visualState.refBar.shadedPct}
          <div class="stage-visual">
            <div class="bars-stage">
              <div class="callout-lane">
                {#if visualState.showLockLine}
                  {#key commitAnimKey}
                    <div
                      class="proof-pill proof-pill--leaf proof-pill--fade"
                      data-equiv-lock-pill="true"
                      style:left="{Math.max(22, Math.min(78, refPct))}%"
                    >
                      {refExpr} = {userExpr}
                    </div>
                  {/key}
                {:else if visualState.gapBracket}
                  {#key commitAnimKey}
                    <div
                      class="proof-pill proof-pill--amber proof-pill--fade"
                      style:left="{Math.max(20, Math.min(80, visualState.gapBracket.midPct))}%"
                    >
                      {visualState.gapBracket.direction === 'short' ? 'Too short' : 'Too long'}
                    </div>
                  {/key}
                {/if}
              </div>

              <div class="bars-body">
                <div class="bars-guides-layer" class:is-slid={visualState.showAlignmentGuide}>
                  {#if visualState.showLockLine}
                    {#key commitAnimKey}
                      <div
                        class="guide-vline guide-vline--leaf guide-vline--grow"
                        data-lock-line="true"
                        style:left="{refPct}%"
                      ></div>
                    {/key}
                  {:else if visualState.gapBracket}
                    {#key commitAnimKey}
                      <div
                        class="gap-bracket"
                        style:left="{visualState.gapBracket.leftPct}%"
                        style:width="{Math.max(1.5, visualState.gapBracket.widthPct)}%"
                      ></div>
                    {/key}
                  {/if}
                </div>

                <div class="bar-row" data-equiv-ref-row="true">
                  <FractionBarSvg
                    tone="leaf"
                    geometry={visualState.refBar}
                    animateMerge={visualState.mergeOddRefSeams}
                    animateOverlay={visualState.showLockLine &&
                      visualState.refBar.overlaySeamsPct.length > 0}
                  />
                  <div class="bar-badge bar-badge--leaf" data-ref-badge="true">
                    <FractionExpression exprKey={refExpr} {renderedMathMap} size="md" />
                  </div>
                </div>

                <div
                  class="bar-row bar-row--user"
                  class:is-slid-row={visualState.showAlignmentGuide}
                  data-equiv-user-row="true"
                >
                  <FractionBarSvg
                    interactive={lessonState.phase === 'active'}
                    geometry={visualState.userBar}
                    trackId="{safePrefix}-interactive-bar"
                    ariaLabel="Shaded pieces in your bar"
                    onToggleSegment={handleToggleSegment}
                    onSetShaded={handleSetShaded}
                  />
                  <div
                    class="bar-badge {visualState.userBar.shaded > 0
                      ? 'bar-badge--sky'
                      : 'bar-badge--muted'}"
                    data-user-badge="true"
                  >
                    <FractionExpression exprKey={userExpr} {renderedMathMap} size="md" />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="stage-controls">
            <FractionCutPicker
              cutOptions={currentPuzzle.cutOptions}
              lockedCuts={currentPuzzle.lockedCuts}
              selectedCuts={lessonState.cuts}
              disabled={lessonState.phase !== 'active'}
              canReset={canResetBar}
              pulse={visualState.pulseCutPicker}
              onSelectCut={handleSelectCut}
              onStartOver={handleStartOver}
            />
          </div>
        {:else if currentPuzzle.kind === 'multi-select-equiv' && visualState.kind === 'multi-select-equiv'}
          {#if !visualState.showProofBars || !visualState.proof}
            <div class="stage-visual">
              <div class="ms-grid" role="group" aria-label="Fraction options" data-ms-grid="true">
                {#each currentPuzzle.options as opt, idx (opt.id)}
                  {@const isSelected = lessonState.selectedMultiIds.includes(opt.id)}
                  {@const isMissCard = isSelected && isFeedback && !isCorrectFeedback}
                  <button
                    type="button"
                    id="{safePrefix}-ms-tile-{idx}"
                    class="ms-card"
                    class:is-selected={isSelected && !isMissCard}
                    class:is-miss={isMissCard}
                    aria-pressed={isSelected}
                    aria-label={safeSpokenFraction(opt.id)}
                    disabled={lessonState.phase !== 'active'}
                    data-ms-option={opt.id}
                    onclick={() => handleToggleMultiSelect(opt.id)}
                    onkeydown={(event) =>
                      handleMultiSelectKeydown(event, idx, currentPuzzle.options.length)}
                  >
                    <span class="ms-check" aria-hidden="true">
                      {#if isSelected}
                        <Check size={14} strokeWidth={3} />
                      {/if}
                    </span>
                    <FractionExpression exprKey={opt.id} {renderedMathMap} size="lg" />
                  </button>
                {/each}
              </div>
            </div>

            <div class="stage-controls">
              <div class="controls-footer-row">
                <span
                  class="nl-caption"
                  class:is-caption-hidden={lessonState.phase !== 'active'}
                  aria-hidden={lessonState.phase !== 'active'}
                >
                  Select all fractions that equal 1/2
                </span>
                <Button
                  variant="outline"
                  size="md"
                  class="quiet-reset-btn"
                  disabled={!canResetMultiSelect}
                  onclick={handleStartOver}
                >
                  Start Over
                </Button>
              </div>
            </div>
          {:else}
            <div class="stage-visual">
              <div class="bars-stage" data-ms-proof="true">
                <div class="ms-ruler-header" aria-label="Fraction ruler from 0 to 1">
                  <span class="ms-ruler-label ms-ruler-label--left" data-ms-ruler-label="0">
                    <FractionExpression exprKey="0" {renderedMathMap} size="sm" />
                  </span>
                  <span
                    class="ms-ruler-label ms-ruler-label--half"
                    data-ms-ruler-label="1/2"
                    style:left="{visualState.proof.landmarkPct}%"
                  >
                    <FractionExpression exprKey="1/2" {renderedMathMap} size="sm" />
                  </span>
                  <span class="ms-ruler-label ms-ruler-label--right" data-ms-ruler-label="1">
                    <FractionExpression exprKey="1" {renderedMathMap} size="sm" />
                  </span>
                </div>

                <div class="bars-body bars-body--quad">
                  <div class="bars-guides-layer">
                    {#key commitAnimKey}
                      <div
                        class="guide-vline guide-vline--leaf guide-vline--grow"
                        data-half-landmark-line="true"
                        style:left="{visualState.proof.landmarkPct}%"
                      ></div>
                    {/key}
                  </div>

                  {#each visualState.proof.rows as row, rowIdx (row.id)}
                    <div
                      class="bar-row"
                      data-ms-proof-row={row.id}
                      data-is-half={row.isHalf ? 'true' : 'false'}
                    >
                      <FractionBarSvg
                        tone={row.bar.tone}
                        geometry={row.bar}
                        compactQuad={true}
                        revealFillRace={true}
                        animateRace={true}
                        raceDelayMs={120 + rowIdx * 70}
                        shortfallRangePct={row.shortfallRangePct}
                        animateShortfall={row.shortfallRangePct !== null}
                      />
                      <div
                        class="bar-badge bar-badge--quad {row.isHalf
                          ? 'bar-badge--leaf'
                          : 'bar-badge--amber'}"
                      >
                        <FractionExpression exprKey={row.id} {renderedMathMap} size="sm" />
                      </div>
                    </div>
                  {/each}
                </div>
              </div>
            </div>

            <div class="stage-controls">
              <span class="nl-caption">2/4, 4/8, and 3/6 align dead-on 1/2.</span>
            </div>
          {/if}
        {:else if currentPuzzle.kind === 'duel-compare' && visualState.kind === 'duel-compare'}
          {@const leftExpr = `${currentPuzzle.left.num}/${currentPuzzle.left.den}`}
          {@const rightExpr = `${currentPuzzle.right.num}/${currentPuzzle.right.den}`}
          {#if !visualState.showProofBars || !visualState.proof}
            <div class="stage-visual">
              <div class="duel-grid" data-duel-cards="true">
                <div
                  class="duel-card"
                  data-duel-card="left"
                  data-duel-tone={currentPuzzle.left.tone}
                >
                  <div
                    class="duel-card-stripe duel-card-stripe--{currentPuzzle.left.tone}"
                    aria-hidden="true"
                  >
                    {#if currentPuzzle.left.tone === 'sky'}
                      {@render skyStripeHatchSvg(
                        `${safePrefix}-duel-card-left-${sanitizeDomToken(leftExpr)}`,
                      )}
                    {/if}
                  </div>
                  <FractionExpression exprKey={leftExpr} {renderedMathMap} size="lg" />
                </div>

                <span class="duel-vs" data-duel-vs="true">vs</span>

                <div
                  class="duel-card"
                  data-duel-card="right"
                  data-duel-tone={currentPuzzle.right.tone}
                >
                  <div
                    class="duel-card-stripe duel-card-stripe--{currentPuzzle.right.tone}"
                    aria-hidden="true"
                  >
                    {#if currentPuzzle.right.tone === 'sky'}
                      {@render skyStripeHatchSvg(
                        `${safePrefix}-duel-card-right-${sanitizeDomToken(rightExpr)}`,
                      )}
                    {/if}
                  </div>
                  <FractionExpression exprKey={rightExpr} {renderedMathMap} size="lg" />
                </div>
              </div>
            </div>
          {:else}
            {@const proof = visualState.proof}
            {@const isEqualLock = proof.proofStyle === 'equal-half-lock'}
            {@const isResidual = proof.proofStyle === 'residual-to-one'}
            {@const isHalfLandmark = proof.proofStyle === 'half-landmark'}
            <div class="stage-visual">
              <div class="bars-stage" data-duel-proof={proof.proofStyle}>
                {#if isHalfLandmark || isEqualLock}
                  <div class="callout-lane">
                    {#key commitAnimKey}
                      <div
                        class="proof-pill {isEqualLock
                          ? 'proof-pill--leaf'
                          : 'proof-pill--amber'} proof-pill--fade-fast"
                        data-duel-callout={proof.proofStyle}
                        style:left="50%"
                      >
                        {isEqualLock
                          ? 'Both equal 1/2'
                          : getDuelHalfLandmarkCallout(currentPuzzle.left, currentPuzzle.right)}
                      </div>
                    {/key}
                  </div>

                  <div class="duel-ruler-header" aria-label="Fraction ruler from 0 to 1">
                    <span class="duel-ruler-label duel-ruler-label--left" data-duel-ruler-label="0">
                      <FractionExpression exprKey="0" {renderedMathMap} size="sm" />
                    </span>
                    <span
                      class="duel-ruler-label {isEqualLock
                        ? 'duel-ruler-label--half-leaf'
                        : 'duel-ruler-label--half-amber'}"
                      data-duel-ruler-label="1/2"
                      style:left="50%"
                    >
                      <FractionExpression exprKey="1/2" {renderedMathMap} size="sm" />
                    </span>
                    <span
                      class="duel-ruler-label duel-ruler-label--right"
                      data-duel-ruler-label="1"
                    >
                      <FractionExpression exprKey="1" {renderedMathMap} size="sm" />
                    </span>
                  </div>

                  <div class="bars-body">
                    <div class="bars-guides-layer">
                      {#key commitAnimKey}
                        <div
                          class="guide-vline {isEqualLock
                            ? 'guide-vline--leaf'
                            : ''} guide-vline--grow-immediate"
                          data-duel-guide={isEqualLock ? 'equal-half' : 'half-landmark'}
                          style:left="50%"
                        ></div>
                      {/key}
                    </div>

                    <div class="bar-row" data-duel-bar-row="left">
                      <FractionBarSvg
                        tone={proof.leftBar.tone}
                        geometry={proof.leftBar}
                        revealFillRace={true}
                        animateRace={true}
                        raceDelayMs={180}
                      />
                      <div class="bar-badge bar-badge--{proof.leftBar.tone}">
                        <FractionExpression exprKey={leftExpr} {renderedMathMap} size="md" />
                      </div>
                    </div>

                    <div class="bar-row" data-duel-bar-row="right">
                      <FractionBarSvg
                        tone={proof.rightBar.tone}
                        geometry={proof.rightBar}
                        revealFillRace={true}
                        animateRace={true}
                        raceDelayMs={240}
                      />
                      <div class="bar-badge bar-badge--{proof.rightBar.tone}">
                        <FractionExpression exprKey={rightExpr} {renderedMathMap} size="md" />
                      </div>
                    </div>
                  </div>
                {:else if isResidual}
                  <div class="callout-lane">
                    {#key commitAnimKey}
                      {#if proof.leftResidualLabel}
                        <div
                          class="proof-pill proof-pill--amber proof-pill--right proof-pill--fade-residual"
                          data-residual-label="left"
                        >
                          {proof.leftResidualLabel}
                        </div>
                      {/if}
                    {/key}
                  </div>

                  <div class="bars-body">
                    <div class="bars-guides-layer">
                      <div
                        class="guide-vline guide-vline--subtle"
                        data-duel-guide="one-whole"
                        style:left="100%"
                      ></div>
                    </div>

                    <div class="bar-row" data-duel-bar-row="left">
                      <FractionBarSvg
                        tone={proof.leftBar.tone}
                        geometry={proof.leftBar}
                        revealFillRace={true}
                        animateRace={true}
                        raceDelayMs={0}
                        residualPct={proof.leftResidualPct}
                        animateResidual={true}
                      />
                      <div class="bar-badge bar-badge--{proof.leftBar.tone}">
                        <FractionExpression exprKey={leftExpr} {renderedMathMap} size="md" />
                      </div>
                    </div>

                    <div class="bar-row" data-duel-bar-row="right">
                      <FractionBarSvg
                        tone={proof.rightBar.tone}
                        geometry={proof.rightBar}
                        revealFillRace={true}
                        animateRace={true}
                        raceDelayMs={60}
                        residualPct={proof.rightResidualPct}
                        animateResidual={true}
                      />
                      <div class="bar-badge bar-badge--{proof.rightBar.tone}">
                        <FractionExpression exprKey={rightExpr} {renderedMathMap} size="md" />
                      </div>
                    </div>
                  </div>

                  <div class="callout-lane">
                    {#key commitAnimKey}
                      {#if proof.rightResidualLabel}
                        <div
                          class="proof-pill proof-pill--amber proof-pill--right proof-pill--fade-residual-late"
                          data-residual-label="right"
                        >
                          {proof.rightResidualLabel}
                        </div>
                      {/if}
                    {/key}
                  </div>
                {/if}
              </div>
            </div>
          {/if}

          <div class="stage-controls">
            {@render choiceControls(currentPuzzle.choices)}
          </div>
        {:else if currentPuzzle.kind === 'order-three' && visualState.kind === 'order-three'}
          {@const tileById = new Map(currentPuzzle.tiles.map((tile) => [tile.id, tile]))}
          {@const unplacedTiles = currentPuzzle.tiles.filter(
            (tile) => !lessonState.orderSlots.includes(tile.id),
          )}
          {@const unplacedIds = unplacedTiles.map((tile) => tile.id)}
          <div class="stage-visual">
            <div class="order-slots-row">
              {#each [0, 1, 2] as rawIdx (rawIdx)}
                {@const slotIndex = rawIdx as OrderSlotIndex}
                {@const placedId = lessonState.orderSlots[slotIndex]}
                {@const placedTile = placedId ? (tileById.get(placedId) ?? null) : null}
                {@const isDropReady =
                  lessonState.phase === 'active' &&
                  (dragOverSlotIndex === slotIndex ||
                    (selectedOrderTileId !== null && placedId === null))}
                <div class="order-slot-col">
                  <button
                    type="button"
                    id="{safePrefix}-order-slot-{slotIndex}"
                    class="order-slot"
                    class:is-filled={placedTile !== null}
                    class:is-drop-ready={isDropReady}
                    disabled={lessonState.phase !== 'active'}
                    draggable={lessonState.phase === 'active' && placedTile !== null}
                    aria-label="{ORDER_SLOT_LABELS[slotIndex]} slot{placedTile
                      ? `, holds ${safeSpokenFraction(placedTile.id)}`
                      : ', empty'}"
                    data-slot-index={slotIndex}
                    onclick={() => handleOrderSlotClick(slotIndex)}
                    onkeydown={(event) => handleOrderSlotKeydown(event, slotIndex)}
                    ondragstart={(event) => {
                      if (placedTile) {
                        handleTileDragStart(event, placedTile.id);
                      }
                    }}
                    ondragover={(event) => handleSlotDragOver(event, slotIndex)}
                    ondragleave={() => handleSlotDragLeave(slotIndex)}
                    ondrop={(event) => handleSlotDrop(event, slotIndex)}
                  >
                    {#if placedTile}
                      <span class="order-tile-face">
                        <span
                          class="order-tile-stripe order-tile-stripe--{placedTile.tone}"
                          aria-hidden="true"
                        >
                          {#if placedTile.tone === 'sky'}
                            {@render skyStripeHatchSvg(
                              `${safePrefix}-slot-stripe-${slotIndex}-${sanitizeDomToken(placedTile.id)}`,
                            )}
                          {/if}
                        </span>
                        <FractionExpression exprKey={placedTile.id} {renderedMathMap} size="md" />
                      </span>
                    {/if}
                  </button>
                  <span class="order-slot-label">{ORDER_SLOT_LABELS[slotIndex]}</span>
                </div>
              {/each}
            </div>

            {#if visualState.showProofBars && visualState.proof}
              <div class="race-wrap" data-order-race="true">
                <div class="race-ruler-header">
                  {#each visualState.proof.rulerTicks as tickMark (tickMark.label)}
                    <span
                      class="race-ruler-label {tickMark.pct === 0
                        ? 'race-ruler-label--left'
                        : tickMark.pct === 100
                          ? 'race-ruler-label--right'
                          : ''}"
                      style:left={tickMark.pct > 0 && tickMark.pct < 100
                        ? `${tickMark.pct}%`
                        : undefined}
                    >
                      <FractionExpression exprKey={tickMark.label} {renderedMathMap} size="sm" />
                    </span>
                  {/each}
                </div>

                <div class="race-bars">
                  <div class="bars-guides-layer bars-guides-layer--race">
                    <div class="guide-vline" style:left="50%"></div>
                    <div class="guide-vline guide-vline--subtle" style:left="100%"></div>
                  </div>

                  {#each visualState.proof.rows as row, rowIdx (row.tileId)}
                    <div class="race-row">
                      <FractionBarSvg
                        variant="race"
                        tone={row.tone}
                        raceFillPct={row.fillPct}
                        raceWarn={isRevealMissFeedback && row.isOutOfOrder}
                        animateRace={true}
                        raceDelayMs={rowIdx * 95}
                      />
                      <div class="race-badge">
                        <FractionExpression exprKey={row.tileId} {renderedMathMap} size="sm" />
                      </div>
                    </div>
                  {/each}
                </div>
              </div>
            {/if}
          </div>

          <div class="stage-controls">
            {#if lessonState.phase === 'active'}
              <div class="order-tray" role="group" aria-label="Fraction tiles">
                {#if unplacedTiles.length > 0}
                  {#each unplacedTiles as tile (tile.id)}
                    {@const isSelected = selectedOrderTileId === tile.id}
                    <button
                      type="button"
                      id="{safePrefix}-order-tile-{sanitizeDomToken(tile.id)}"
                      class="order-tile"
                      class:is-selected={isSelected}
                      draggable={true}
                      aria-pressed={isSelected}
                      aria-label="{safeSpokenFraction(tile.id)} tile"
                      data-tile-id={tile.id}
                      onclick={() => handleOrderTrayTileClick(tile.id)}
                      onkeydown={(event) => handleOrderTrayTileKeydown(event, tile.id, unplacedIds)}
                      ondragstart={(event) => handleTileDragStart(event, tile.id)}
                    >
                      <span
                        class="order-tile-stripe order-tile-stripe--{tile.tone}"
                        aria-hidden="true"
                      >
                        {#if tile.tone === 'sky'}
                          {@render skyStripeHatchSvg(
                            `${safePrefix}-tray-stripe-${sanitizeDomToken(tile.id)}`,
                          )}
                        {/if}
                      </span>
                      <FractionExpression exprKey={tile.id} {renderedMathMap} size="md" />
                    </button>
                  {/each}
                {:else}
                  <span class="order-caption">Tap any slot to swap or remove</span>
                {/if}
              </div>

              <Button
                variant="outline"
                size="md"
                class="quiet-reset-btn"
                disabled={!canResetOrder}
                onclick={handleStartOver}
              >
                Start Over
              </Button>
            {:else if visualState.showProofBars}
              <span class="order-caption">
                {isCorrectFeedback
                  ? 'All three fractions are in ascending order.'
                  : 'Bars show your current tile order.'}
              </span>
            {:else}
              <span class="order-caption">Click Try Again to reorder your tiles.</span>
            {/if}
          </div>
        {:else}
          <div class="stage-visual stage-visual--unsupported">
            <p class="claim-context">Interactive stage for this puzzle type is coming soon.</p>
          </div>
        {/if}
      </div>
    {/snippet}

    {#snippet footerDock()}
      <LessonFeedbackCard
        variant="dock"
        dockMode={isExample ? 'example' : isFeedback ? 'feedback' : 'active'}
        exampleStep={lessonState.exampleStep}
        exampleTotalSteps={2}
        {examplePrimaryLabel}
        examplePrimaryId="{safePrefix}-dock-example-cta"
        onExampleNext={handleAdvanceExampleStep}
        onExampleBack={handleStepBackExample}
        {canSubmit}
        submitLabel="Check"
        submitId="{safePrefix}-dock-check"
        onSubmit={handleSubmit}
        tone={isCorrectFeedback ? 'success' : 'miss'}
        title={lessonState.feedback?.title ?? ''}
        subtitle={lessonState.feedback?.body}
        nextLabel={isRetryFeedback ? 'Try Again' : 'Continue'}
        nextId={isRetryFeedback ? `${safePrefix}-dock-retry` : `${safePrefix}-dock-continue`}
        isRetry={isRetryFeedback}
        secondaryLabel={isRevealMissFeedback ? 'Try Again' : undefined}
        secondaryId={isRevealMissFeedback ? `${safePrefix}-dock-retry` : undefined}
        burstTriggerKey={isCorrectFeedback ? burstTriggerKey : 0}
        onNext={isRetryFeedback ? handleRetry : handleAdvance}
        onSecondary={isRevealMissFeedback ? handleRetry : undefined}
      />
    {/snippet}
  </PracticeSessionChrome>
{/key}

<style>
  :global(.fractions-lesson) {
    --frac-hatch-stroke: rgba(10, 68, 110, 0.3);
    --frac-unshaded-piece-bg: #ffffff;
    --frac-unshaded-piece-border: #cfd6e2;
    --z-surface: 1;
    --z-bar: 10;
    --z-cut: 20;
    --z-guide: 30;
    --z-badge: 40;
    --z-feedback: 50;
    user-select: none;
  }

  :global([data-theme='dark']) :global(.fractions-lesson) {
    --frac-hatch-stroke: rgba(8, 38, 64, 0.38);
    --frac-unshaded-piece-bg: #1e222b;
    --frac-unshaded-piece-border: #3e475c;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) :global(.fractions-lesson) {
      --frac-hatch-stroke: rgba(8, 38, 64, 0.38);
      --frac-unshaded-piece-bg: #1e222b;
      --frac-unshaded-piece-border: #3e475c;
    }
  }

  :global(.fractions-lesson .prompt-bar .unified-example-pill),
  :global(.fractions-lesson .prompt-bar .unified-prompt-actions .unified-prompt-action-btn) {
    font-size: 14px;
  }

  .stage-shell {
    position: relative;
    isolation: isolate;
    width: 100%;
    min-height: 392px;
    padding: 24px 30px 22px;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    border-radius: 20px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    flex-shrink: 0;
    transition: border-color 180ms ease;
  }

  .stage-shell--example {
    border-color: var(--av-sage-bd);
    box-shadow: inset 0 0 0 1px var(--av-sage-bd);
  }

  .stage-visual {
    position: relative;
    isolation: isolate;
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    width: 100%;
  }

  .stage-visual--unsupported {
    align-items: center;
    text-align: center;
  }

  .stage-controls {
    position: relative;
    z-index: var(--z-badge);
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    padding-top: 14px;
    width: 100%;
  }

  :global(.fractions-lesson .choice-btn) {
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 16px;
    line-height: 1.2;
    min-height: 52px;
    height: auto;
    padding: 10px 14px 12px;
    border-radius: 12px;
    white-space: normal;
    text-align: center;
  }

  :global(.fractions-lesson .choice-btn.btn--miss:disabled),
  :global(.fractions-lesson .choice-btn.btn--selected:disabled) {
    opacity: 1;
  }

  :global(.fractions-lesson .quiet-reset-btn) {
    min-height: 44px;
    height: 44px;
    padding: 0 14px 2px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    border-radius: 10px;
  }

  /* Keep worked-example highlighted demo controls crisp while remaining non-interactive. */
  :global(.fractions-lesson .stage-shell--example .choice-btn.btn--outline:disabled),
  :global(.fractions-lesson .stage-shell--example .cut-key.kc-btn--outline:disabled) {
    opacity: 0.82;
  }

  :global(.fractions-lesson .stage-shell--example .cut-key.kc-btn--selected:disabled) {
    opacity: 1;
  }

  /* Bar Stack Stage */
  .bars-stage {
    position: relative;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .callout-lane {
    position: relative;
    z-index: var(--z-badge);
    height: 34px;
    width: calc(100% - 86px);
    flex-shrink: 0;
  }

  .proof-pill {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    z-index: var(--z-badge);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    padding: 3px 12px;
    min-height: 28px;
    border-radius: 999px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    white-space: nowrap;
    background-color: var(--color-surface);
    color: var(--color-text);
    border: 1.5px solid var(--color-border);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  }

  .proof-pill--leaf {
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    border-color: var(--color-success-border);
  }

  .proof-pill--amber {
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
    border-color: var(--color-miss-border);
  }

  .proof-pill--left {
    left: 0;
    transform: translateY(-50%);
  }

  .proof-pill--right {
    left: auto;
    right: 0;
    transform: translateY(-50%);
  }

  .proof-pill--fade {
    animation: fade-in-quick 220ms ease-out 240ms both;
  }

  .proof-pill--fade-fast {
    animation: fade-in-quick 200ms ease-out both;
  }

  .proof-pill--fade-residual {
    animation: fade-in-quick 240ms ease-out 360ms both;
  }

  .proof-pill--fade-residual-late {
    animation: fade-in-quick 240ms ease-out 400ms both;
  }

  @keyframes fade-in-quick {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .bars-body {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 20px;
    width: 100%;
  }

  .bars-body--compact {
    gap: 12px;
  }

  .bars-body--quad {
    gap: 10px;
  }

  .bars-guides-layer {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    right: 86px;
    z-index: var(--z-guide);
    pointer-events: none;
  }

  .bars-guides-layer.is-slid {
    bottom: 14px;
  }

  .bars-guides-layer--race {
    right: 76px;
  }

  .guide-vline {
    --guide-shift: -1px;
    position: absolute;
    top: -4px;
    bottom: -4px;
    width: 0;
    border-left: 2.5px dashed var(--color-warning-dot);
    transform: translateX(var(--guide-shift));
    transform-origin: top center;
  }

  .guide-vline--leaf {
    --guide-shift: -1.5px;
    border-left: none;
    width: 3px;
    background-color: var(--manip-a-top);
    box-shadow: 0 0 0 1px var(--manip-a-lip);
    border-radius: 2px;
    transform: translateX(var(--guide-shift));
  }

  .guide-vline--subtle {
    border-left: 2px dashed var(--color-text-muted);
    opacity: 0.72;
  }

  .guide-vline--upper-only {
    bottom: 36%;
  }

  .guide-vline--lower-only {
    top: 34%;
  }

  .guide-vline--grow {
    animation: guide-grow-in 240ms ease-out 300ms both;
  }

  .guide-vline--grow-immediate {
    animation: guide-grow-in 220ms ease-out both;
  }

  .guide-vline--fade {
    animation: fade-in-quick 240ms ease-out 220ms both;
  }

  @keyframes guide-grow-in {
    from {
      opacity: 0;
      transform: translateX(var(--guide-shift, -1px)) scaleY(0.1);
    }
    to {
      opacity: 1;
      transform: translateX(var(--guide-shift, -1px)) scaleY(1);
    }
  }

  .gap-bracket {
    position: absolute;
    top: 0;
    bottom: 0;
    background-color: rgba(217, 119, 6, 0.16);
    border-left: 2px dashed var(--color-warning-dot);
    border-right: 2px dashed var(--color-warning-dot);
    border-radius: 4px;
    animation: fade-in-quick 240ms ease-out 200ms both;
  }

  .bar-row {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 74px;
    gap: 12px;
    align-items: center;
    width: 100%;
    transition:
      transform 340ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 280ms ease;
  }

  .bar-row--user.is-slid-row {
    transform: translateY(-14px);
  }

  .bar-row.is-hidden-lane {
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
  }

  .bar-lane-placeholder {
    height: 58px;
    width: 100%;
  }

  .bar-badge-placeholder {
    height: 56px;
    width: 100%;
  }

  .bar-badge {
    position: relative;
    z-index: var(--z-badge);
    display: flex;
    align-items: center;
    justify-content: center;
    height: 56px;
    border-radius: 12px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    color: var(--color-text);
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 20px;
  }

  .bar-badge--leaf {
    border-color: var(--manip-a-rim);
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
  }

  .bar-badge--sky {
    border-color: var(--manip-b-rim);
    background-color: var(--color-info-subtle);
    color: var(--color-info-fg);
  }

  .bar-badge--amber {
    border-color: var(--color-miss-border);
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
  }

  .bar-badge--muted {
    color: var(--color-text-muted);
    background-color: var(--color-surface);
  }

  .bar-badge--quad {
    height: 44px;
    border-radius: 10px;
  }

  /* Duel Fraction Cards & Post-Commit Benchmark Proof Ruler */
  .duel-grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: 16px;
    width: 100%;
    max-width: 468px;
    margin: 0 auto;
  }

  .duel-card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 152px;
    border-radius: 18px;
    background-color: var(--color-surface);
    color: var(--color-text);
    border: 1.5px solid var(--color-border);
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.05);
    overflow: hidden;
  }

  .duel-card-stripe {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 10px;
    overflow: hidden;
  }

  .duel-card-stripe--leaf {
    background-color: var(--manip-a-top);
  }

  .duel-card-stripe--sky {
    background-color: var(--manip-b-top);
  }

  .duel-card-stripe--amber {
    background-color: var(--manip-c-top);
  }

  .duel-vs {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    color: var(--color-text-secondary);
    line-height: 1;
    text-align: center;
    padding: 0 2px;
  }

  .duel-ruler-header {
    position: relative;
    height: 44px;
    width: calc(100% - 86px);
    z-index: var(--z-badge);
    flex-shrink: 0;
  }

  .duel-ruler-label {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
    background-color: var(--color-surface);
    padding: 2px 8px;
    border-radius: 6px;
    border: 1px solid var(--color-border-subtle);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 26px;
    white-space: nowrap;
  }

  .duel-ruler-label--left {
    left: 0;
    transform: translateY(-50%);
  }

  .duel-ruler-label--right {
    right: 0;
    left: auto;
    transform: translateY(-50%);
  }

  .duel-ruler-label--half-amber {
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
    border-color: var(--color-miss-border);
  }

  .duel-ruler-label--half-leaf {
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    border-color: var(--color-success-border);
  }

  /* Multi-Select Equivalent Tile Grid & 1/2 Landmark Proof Ruler */
  .ms-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    width: 100%;
    max-width: 420px;
    margin: 0 auto;
  }

  .ms-grid--three {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    max-width: 460px;
  }

  .ms-card {
    position: relative;
    min-height: 86px;
    padding: 12px 16px;
    border-radius: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border: 1.5px solid var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -3px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
    cursor: pointer;
    transition:
      transform 80ms ease,
      background-color 120ms ease,
      border-color 120ms ease;
  }

  .ms-card:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .ms-card.is-selected {
    background-color: var(--color-btn-selected-bg);
    color: var(--color-btn-selected-fg);
    border-color: var(--color-btn-selected-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-selected-sheen),
      inset 0 -3px 0 var(--color-btn-selected-lip),
      0 0 0 2px var(--color-brand);
  }

  .ms-card.is-miss {
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
    border-color: var(--color-miss-icon);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -3px 0 var(--color-miss-lip),
      0 0 0 2px var(--color-miss-icon);
  }

  .ms-card:active:not(:disabled) {
    transform: translateY(1.5px);
  }

  .ms-card:disabled {
    cursor: default;
  }

  .ms-card:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 2px;
  }

  .ms-check {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    border: 2px solid var(--color-btn-outline-border);
    background-color: var(--color-surface);
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--color-brand-fg);
  }

  .ms-card.is-selected .ms-check {
    border-color: var(--color-brand-border);
    background-color: var(--color-brand);
  }

  .ms-card.is-miss .ms-check {
    border-color: var(--color-miss-icon);
    background-color: var(--color-miss-icon);
    color: #ffffff;
  }

  :global([data-theme='dark']) .ms-card.is-miss .ms-check {
    color: #17181c;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .ms-card.is-miss .ms-check {
      color: #17181c;
    }
  }

  .ms-ruler-header {
    position: relative;
    height: 44px;
    width: calc(100% - 86px);
    z-index: var(--z-badge);
    flex-shrink: 0;
  }

  .ms-ruler-label {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
    background-color: var(--color-surface);
    padding: 2px 8px;
    border-radius: 6px;
    border: 1px solid var(--color-border-subtle);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 26px;
    white-space: nowrap;
  }

  .ms-ruler-label--left {
    left: 0;
    transform: translateY(-50%);
  }

  .ms-ruler-label--right {
    right: 0;
    left: auto;
    transform: translateY(-50%);
  }

  .ms-ruler-label--half {
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    border-color: var(--color-success-border);
  }

  /* Unequal-4 Broken Claim Stage */
  .claim-wrap {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .claim-context {
    font-family: var(--font-sans);
    font-size: 16px;
    font-weight: 500;
    color: var(--color-text-secondary);
    text-align: center;
    line-height: 1.35;
    margin: 0;
  }

  .a2-arena-wrap {
    position: relative;
    width: 100%;
    padding: 0 4px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .a2-callout-lane {
    position: relative;
    height: 22px;
    width: 100%;
    display: flex;
    align-items: flex-end;
    z-index: var(--z-badge);
  }

  .a2-section-label {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    line-height: 1.15;
    color: var(--color-text-secondary);
  }

  .a2-stack-label {
    position: absolute;
    left: 0;
    top: 38px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    line-height: 1.15;
    color: var(--color-text-secondary);
    z-index: var(--z-badge);
  }

  .a2-reveal-fade {
    animation: fade-in-quick 220ms ease-out 160ms both;
  }

  .a2-arena {
    position: relative;
    width: 100%;
    height: 194px;
  }

  .a2-whole-frame {
    position: absolute;
    left: -3px;
    right: -3px;
    top: 50%;
    height: 36px;
    transform: translateY(-50%);
    border-radius: 12px;
    border: 1.5px solid var(--color-border);
    background-color: var(--color-surface);
    box-shadow: var(--color-track-shadow);
    z-index: var(--z-surface);
    transition: opacity 220ms ease;
  }

  .a2-whole-frame.is-faded {
    opacity: 0;
    pointer-events: none;
  }

  .a2-ref-bar {
    position: absolute;
    left: 0;
    right: 0;
    top: 0;
    height: 30px;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    border-radius: 9px;
    border: 1.5px solid var(--color-btn-outline-border);
    background-color: var(--color-surface);
    overflow: hidden;
    z-index: var(--z-bar);
  }

  .a2-ref-bar--thirds {
    grid-template-columns: repeat(3, 1fr);
  }

  .a2-ref-cell {
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    line-height: 1;
    color: var(--color-text-muted);
    border-right: 1.5px solid var(--color-btn-outline-border);
  }

  .a2-ref-cell:last-child {
    border-right: none;
  }

  .a2-ref-cell--first {
    background-color: var(--color-warning-subtle);
    color: var(--color-warning-fg);
    border-right: 2px solid var(--color-warning-dot);
  }

  .a2-piece {
    position: absolute;
    left: var(--start-left);
    top: 83px;
    width: var(--piece-width);
    height: 28px;
    z-index: var(--z-bar);
    border-radius: 8px;
    transition:
      left 360ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--piece-idx) * 45ms),
      top 360ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--piece-idx) * 45ms);
  }

  .a2-piece.is-stacked {
    left: 0%;
    top: calc(62px + var(--piece-idx) * 34px);
  }

  .a2-piece--shaded {
    background: linear-gradient(180deg, var(--manip-a-top) 0%, var(--manip-a-bot) 100%);
    border: 1.5px solid var(--manip-a-rim);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.42),
      inset 0 -3px 0 var(--manip-a-lip);
  }

  .a2-piece--plain {
    background-color: var(--frac-unshaded-piece-bg);
    border: 1.5px solid var(--frac-unshaded-piece-border);
    box-shadow: inset 0 -2px 0 var(--color-border);
  }

  /* Choice Grids */
  .choices-grid {
    display: grid;
    gap: 12px;
    width: 100%;
  }

  .choices-grid--3 {
    grid-template-columns: repeat(3, 1fr);
  }

  .choices-grid--2 {
    grid-template-columns: repeat(2, 1fr);
    max-width: 540px;
  }

  /* 3-Fraction Ordering Slots, Tiles & Parallel Bar Race */
  .order-slots-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 14px;
    width: 100%;
    max-width: 480px;
    margin: 0 auto;
  }

  .order-slot-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  .order-slot {
    position: relative;
    width: 100%;
    min-height: 76px;
    border-radius: 14px;
    border: 2px dashed var(--color-btn-outline-border);
    background-color: var(--color-surface);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 4px;
    cursor: pointer;
    overflow: hidden;
    transition:
      border-color 140ms ease,
      background-color 140ms ease;
  }

  .order-slot:disabled {
    cursor: default;
  }

  .order-slot.is-drop-ready {
    border-color: var(--color-brand-border);
    background-color: var(--color-brand-subtle);
  }

  .order-slot.is-filled {
    border-style: solid;
    border-color: var(--color-btn-outline-border);
    background-color: var(--color-btn-outline-bg);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -3px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
    padding: 0;
  }

  .order-slot:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 2px;
  }

  .order-tile-face {
    position: relative;
    width: 100%;
    height: 100%;
    min-height: 72px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 8px 10px 4px;
  }

  .order-slot-label {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    color: var(--color-text-secondary);
  }

  .order-tray {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    width: 100%;
    min-height: 70px;
  }

  .order-tile {
    position: relative;
    min-width: 78px;
    height: 66px;
    padding: 6px 14px 4px;
    border-radius: 13px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border: 1.5px solid var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -3px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
    overflow: hidden;
    touch-action: none;
    cursor: pointer;
    transition:
      transform 100ms ease,
      border-color 120ms ease,
      background-color 120ms ease;
  }

  .order-tile:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .order-tile.is-selected {
    background-color: var(--color-btn-selected-bg);
    border-color: var(--color-btn-selected-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-selected-sheen),
      inset 0 -3px 0 var(--color-btn-selected-lip),
      0 0 0 2px var(--color-brand);
    transform: translateY(-2px);
  }

  .order-tile:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 2px;
  }

  .order-tile-stripe {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    height: 6px;
    overflow: hidden;
  }

  .order-tile-stripe--leaf {
    background-color: var(--manip-a-top);
  }

  .order-tile-stripe--sky {
    background-color: var(--manip-b-top);
  }

  .order-tile-stripe--amber {
    background-color: var(--manip-c-top);
  }

  .tile-hatch-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
  }

  .order-caption {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-secondary);
    text-align: center;
  }

  .controls-footer-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    width: 100%;
  }

  .nl-caption {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-secondary);
    text-align: center;
  }

  .is-caption-hidden {
    visibility: hidden;
  }

  .race-wrap {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 12px;
  }

  .race-ruler-header {
    position: relative;
    height: 44px;
    width: calc(100% - 76px);
    z-index: var(--z-badge);
  }

  .race-ruler-label {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
    background-color: var(--color-surface);
    padding: 2px 8px;
    border-radius: 6px;
    border: 1px solid var(--color-border-subtle);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 26px;
  }

  .race-ruler-label--left {
    left: 0;
    transform: translateY(-50%);
  }

  .race-ruler-label--right {
    right: 0;
    left: auto;
    transform: translateY(-50%);
  }

  .race-bars {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .race-row {
    display: grid;
    grid-template-columns: 1fr 64px;
    gap: 12px;
    align-items: center;
  }

  .race-badge {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 2px 4px;
    border-radius: 8px;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    color: var(--color-text);
  }

  /* Mobile Portrait (390x844) */
  @media (max-width: 640px) {
    .stage-shell {
      flex: 1 1 auto;
      min-height: 0;
      padding: 14px;
      border-radius: 18px;
    }

    .stage-controls {
      padding-top: 10px;
      gap: 10px;
    }

    .callout-lane {
      width: calc(100% - 70px);
    }

    .bars-guides-layer {
      right: 70px;
    }

    .bars-guides-layer--race {
      right: 64px;
    }

    .bar-row {
      grid-template-columns: 1fr 60px;
      gap: 10px;
    }

    .bar-lane-placeholder {
      height: 54px;
    }

    .bar-badge--quad {
      height: 42px;
    }

    .ms-ruler-header,
    .duel-ruler-header {
      width: calc(100% - 70px);
    }

    .duel-grid {
      gap: 10px;
    }

    .duel-vs {
      font-size: 14px;
    }

    .claim-context {
      font-size: 15px;
    }

    .choices-grid--3,
    .choices-grid--2 {
      grid-template-columns: 1fr;
      max-width: 100%;
      gap: 8px;
    }

    .order-slots-row {
      gap: 10px;
    }

    .order-slot-label {
      font-size: 14px;
    }

    .race-ruler-header {
      width: calc(100% - 64px);
    }

    .race-row {
      grid-template-columns: 1fr 54px;
      gap: 10px;
    }
  }

  /* Mobile Landscape 2-Column Split (844x390) */
  @media (max-height: 480px) and (min-width: 560px) {
    .stage-shell {
      display: contents;
    }

    .stage-visual {
      grid-area: visual;
      height: 100%;
      min-height: 0;
      padding: 10px 16px;
      background-color: var(--color-surface-subtle);
      border: 1px solid var(--color-border);
      border-radius: 16px;
      overflow: hidden;
    }

    .stage-shell--example .stage-visual {
      border-color: var(--av-sage-bd);
    }

    .stage-controls {
      grid-area: controls;
      padding: 0;
      height: 100%;
      min-height: 0;
      justify-content: center;
      gap: 6px;
    }

    .controls-footer-row {
      flex-direction: column;
      gap: 8px;
    }

    .bars-stage {
      gap: 6px;
    }

    .callout-lane {
      height: 28px;
      width: calc(100% - 72px);
    }

    .bars-body {
      gap: 12px;
    }

    .bars-body--compact {
      gap: 6px;
    }

    .bars-body--quad {
      gap: 6px;
    }

    .bars-guides-layer {
      right: 72px;
    }

    .bars-guides-layer.is-slid {
      bottom: 8px;
    }

    .bars-guides-layer--race {
      right: 64px;
    }

    .bar-row {
      grid-template-columns: 1fr 62px;
      gap: 10px;
    }

    .bar-row--user.is-slid-row {
      transform: translateY(-8px);
    }

    .bar-badge,
    .bar-badge-placeholder,
    .bar-lane-placeholder {
      height: 44px;
    }

    .bar-badge--quad {
      height: 36px;
      border-radius: 8px;
    }

    .ms-grid {
      gap: 10px;
      max-width: 360px;
    }

    .ms-card {
      min-height: 66px;
      padding: 8px 12px;
    }

    .ms-ruler-header,
    .duel-ruler-header {
      height: 40px;
      width: calc(100% - 72px);
    }

    .ms-ruler-label,
    .duel-ruler-label {
      padding: 1px 6px;
    }

    .duel-grid {
      gap: 12px;
      max-width: 388px;
    }

    .duel-card {
      height: 122px;
    }

    .duel-vs {
      font-size: 14px;
    }

    .claim-context {
      font-size: 14px;
    }

    .a2-callout-lane {
      height: 18px;
    }

    .a2-stack-label {
      top: 26px;
    }

    .a2-arena {
      height: 138px;
    }

    .a2-whole-frame {
      height: 27px;
      border-radius: 10px;
    }

    .a2-ref-bar {
      height: 22px;
      border-radius: 7px;
    }

    .a2-piece {
      top: 60px;
      height: 19px;
      border-radius: 6px;
    }

    .a2-piece.is-stacked {
      top: calc(46px + var(--piece-idx) * 23px);
    }

    .choices-grid--3,
    .choices-grid--2 {
      grid-template-columns: 1fr;
      max-width: 100%;
      gap: 8px;
    }

    :global(.fractions-lesson .choice-btn) {
      min-height: 44px;
      padding: 6px 12px 8px;
      font-size: 15px;
    }

    :global(.fractions-lesson .action-dock .dock-icon) {
      display: none;
    }

    .order-slot {
      min-height: 58px;
    }

    .order-tile-face {
      min-height: 54px;
    }

    .order-slot-label {
      font-size: 14px;
    }

    .order-tray {
      gap: 8px;
      min-height: 58px;
    }

    .order-tile {
      min-width: 66px;
      height: 54px;
      padding: 4px 10px 2px;
    }

    .race-wrap {
      margin-top: 6px;
      gap: 6px;
    }

    .race-ruler-header {
      height: 40px;
      width: calc(100% - 64px);
    }

    .race-ruler-label {
      padding: 1px 6px;
    }

    .race-bars {
      gap: 5px;
    }

    .race-row {
      grid-template-columns: 1fr 54px;
      gap: 10px;
    }

    .race-badge {
      min-height: 32px;
    }
  }

  /* Reduced Motion Parity */
  @media (prefers-reduced-motion: reduce) {
    .stage-shell,
    .ms-card,
    .bar-row,
    .a2-whole-frame,
    .a2-piece,
    .order-slot,
    .order-tile {
      transition: none;
    }

    .ms-card:active:not(:disabled),
    .order-tile.is-selected {
      transform: none;
    }

    .proof-pill--fade,
    .proof-pill--fade-fast,
    .proof-pill--fade-residual,
    .proof-pill--fade-residual-late,
    .guide-vline--grow,
    .guide-vline--grow-immediate,
    .guide-vline--fade,
    .gap-bracket,
    .a2-reveal-fade {
      animation: none;
    }
  }
</style>
