<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { ArrowRight, Check, Info } from '@lucide/svelte';
  import {
    canSubmitFractionsAnswer,
    formatFractionSpokenLabel,
    getCurrentFractionsPuzzle,
    getDefaultCutsForPuzzle,
    getFractionsVisualState,
    initFractions,
    updateFractions,
    type FractionsLessonSpec,
    type FractionsMsg,
    type FractionsState,
    type NumberLineStepDirection,
    type OrderSlotIndex,
  } from '#lib/domain/exercises/fractions/index.ts';
  import FractionExpression from '#lib/components/atoms/FractionExpression.svelte';
  import FractionBarSvg from '#lib/components/molecules/FractionBarSvg.svelte';
  import FractionCutPicker from '#lib/components/molecules/FractionCutPicker.svelte';
  import FractionNumberLineSvg from '#lib/components/molecules/FractionNumberLineSvg.svelte';
  import PracticeSessionChrome, {
    type PracticeCompletionState,
    type PracticeNextLessonLink,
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

  interface TightBurstPip {
    readonly tx: number;
    readonly ty: number;
    readonly rot: number;
    readonly color: string;
  }

  const ORDER_SLOT_LABELS = ['Smallest', 'Middle', 'Largest'] as const;
  const BURST_COLORS = [
    '#7ecf58',
    '#38c2ff',
    '#ffc436',
    '#7ecf58',
    '#38c2ff',
    '#ffc436',
    '#7ecf58',
    '#38c2ff',
  ] as const;

  const TIGHT_BURST_PIPS: readonly TightBurstPip[] = Array.from({ length: 8 }, (_, index) => {
    const angle = (index * Math.PI * 2) / 8;
    const dist = index % 2 === 0 ? 18 : 14;
    return {
      tx: Math.round(Math.cos(angle) * dist),
      ty: Math.round(Math.sin(angle) * dist),
      rot: index * 45,
      color: BURST_COLORS[index],
    };
  });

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
  const isComplete = $derived(lessonState.phase === 'complete');
  const isFeedback = $derived(lessonState.phase === 'feedback' && lessonState.feedback !== null);
  const isCorrectFeedback = $derived(isFeedback && lessonState.feedback?.outcome === 'correct');
  const isRetryFeedback = $derived(isFeedback && lessonState.feedback?.outcome === 'retry');
  const isRevealMissFeedback = $derived(
    isFeedback && lessonState.feedback?.outcome === 'reveal-miss',
  );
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
    }

    if (msg.type === 'SubmitAnswer') {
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
      <button
        type="button"
        id="{safePrefix}-choice-{idx}"
        class="kc-btn choice-btn {isMissChoice
          ? 'kc-btn--miss'
          : isSelected
            ? 'kc-btn--selected'
            : 'kc-btn--outline'}"
        role="radio"
        aria-checked={isSelected}
        disabled={lessonState.phase !== 'active'}
        onclick={() => handleSelectChoice(choice.value)}
        onkeydown={(event) => handleChoiceKeydown(event, idx, choices)}
      >
        {choice.label}
      </button>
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
    completion={chromeCompletion}
    class="fractions-lesson"
  >
    {#snippet promptBar()}
      <h2 class="prompt-heading">{currentPuzzle.prompt}</h2>
    {/snippet}

    {#snippet stage()}
      <div
        class="stage-shell"
        data-puzzle-id={currentPuzzle.id}
        data-puzzle-kind={currentPuzzle.kind}
      >
        {#if currentPuzzle.kind === 'veiled-compare' && visualState.kind === 'veiled-compare'}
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
              <button
                type="button"
                class="kc-btn kc-btn--outline kc-btn--quiet"
                disabled={!canResetNumberLine}
                onclick={handleStartOver}
              >
                Start Over
              </button>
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
                <button
                  type="button"
                  class="kc-btn kc-btn--outline kc-btn--quiet"
                  disabled={!canResetMultiSelect}
                  onclick={handleStartOver}
                >
                  Start Over
                </button>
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

              <button
                type="button"
                class="kc-btn kc-btn--outline kc-btn--quiet"
                disabled={!canResetOrder}
                onclick={handleStartOver}
              >
                Start Over
              </button>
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
      <div
        class="action-dock"
        class:is-correct={isCorrectFeedback}
        class:is-miss={isFeedback && !isCorrectFeedback}
      >
        <div class="action-dock__inner">
          {#if lessonState.phase === 'active'}
            <button
              type="button"
              id="{safePrefix}-dock-check"
              class="kc-btn kc-btn--primary dock-check-btn"
              disabled={!canSubmit}
              onclick={handleSubmit}
            >
              Check
            </button>
          {:else if isFeedback && lessonState.feedback}
            <div class="dock-feedback" role="status" aria-live="polite">
              <div class="dock-feedback-copy">
                <div
                  class="dock-icon {isCorrectFeedback ? 'dock-icon--correct' : 'dock-icon--miss'}"
                  aria-hidden="true"
                >
                  {#if isCorrectFeedback}
                    <Check size={20} strokeWidth={3} />
                    {#if burstTriggerKey > 0}
                      {#key burstTriggerKey}
                        <span class="dock-vfx-anchor" aria-hidden="true">
                          <span class="dock-vfx-ring"></span>
                          {#each TIGHT_BURST_PIPS as pip, i (i)}
                            <span
                              class="dock-vfx-pip"
                              style:--tx="{pip.tx}px"
                              style:--ty="{pip.ty}px"
                              style:--rot="{pip.rot}deg"
                              style:background-color={pip.color}
                            ></span>
                          {/each}
                        </span>
                      {/key}
                    {/if}
                  {:else}
                    <Info size={20} strokeWidth={2.4} />
                  {/if}
                </div>

                <div class="dock-text">
                  <div
                    class="dock-title {isCorrectFeedback
                      ? 'dock-title--correct'
                      : 'dock-title--miss'}"
                  >
                    {lessonState.feedback.title}
                  </div>
                  <div class="dock-body">{lessonState.feedback.body}</div>
                </div>
              </div>

              <div class="dock-actions">
                {#if isCorrectFeedback}
                  <button
                    type="button"
                    id="{safePrefix}-dock-continue"
                    class="kc-btn kc-btn--primary"
                    onclick={handleAdvance}
                  >
                    <span>Continue</span>
                    <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
                  </button>
                {:else if isRetryFeedback}
                  <button
                    type="button"
                    id="{safePrefix}-dock-retry"
                    class="kc-btn kc-btn--primary"
                    onclick={handleRetry}
                  >
                    Try Again
                  </button>
                {:else}
                  <button
                    type="button"
                    id="{safePrefix}-dock-retry"
                    class="kc-btn kc-btn--outline kc-btn--quiet dock-retry-secondary"
                    onclick={handleRetry}
                  >
                    Try Again
                  </button>
                  <button
                    type="button"
                    id="{safePrefix}-dock-continue"
                    class="kc-btn kc-btn--primary"
                    onclick={handleAdvance}
                  >
                    <span>Continue</span>
                    <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
                  </button>
                {/if}
              </div>
            </div>
          {/if}
        </div>
      </div>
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

  .prompt-heading {
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 700;
    line-height: 1.24;
    color: var(--color-text);
    text-align: center;
    max-width: 56ch;
    margin: 0;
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

  /* Matte Keycap Button System */
  .kc-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 17px;
    line-height: 1.15;
    border: 1px solid transparent;
    border-radius: 12px;
    padding: 0 20px 2px;
    min-height: 48px;
    white-space: nowrap;
    cursor: pointer;
    transition:
      transform 80ms cubic-bezier(0.2, 0, 0, 1),
      box-shadow 80ms ease,
      background-color 120ms ease,
      border-color 120ms ease,
      opacity 120ms ease;
  }

  .kc-btn:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 2px;
  }

  .kc-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .kc-btn--primary {
    min-height: 52px;
    background-color: var(--color-brand);
    color: var(--color-brand-fg);
    border-color: var(--color-btn-primary-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-primary-sheen),
      inset 0 -2.5px 0 var(--color-btn-primary-lip),
      var(--color-btn-primary-shadow);
  }

  .kc-btn--primary:hover:not(:disabled) {
    background-color: var(--color-brand-hover);
  }

  .kc-btn--outline {
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border-color: var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2.5px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
  }

  .kc-btn--outline:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .kc-btn--selected {
    background-color: var(--color-btn-selected-bg);
    color: var(--color-btn-selected-fg);
    border-color: var(--color-btn-selected-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-selected-sheen),
      inset 0 -2.5px 0 var(--color-btn-selected-lip),
      var(--color-btn-selected-shadow);
  }

  .kc-btn--selected:hover:not(:disabled) {
    background-color: var(--color-btn-selected-hover);
  }

  .kc-btn--miss {
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
    border-color: var(--color-miss-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2.5px 0 var(--color-miss-lip),
      var(--color-btn-outline-shadow);
  }

  .choice-btn.kc-btn--miss:disabled,
  .choice-btn.kc-btn--selected:disabled {
    opacity: 1;
  }

  .kc-btn:active:not(:disabled) {
    transform: translateY(1.5px);
    box-shadow: inset 0 1.5px 2px rgba(0, 0, 0, 0.22);
  }

  .kc-btn--quiet {
    min-height: 44px;
    padding: 0 14px 2px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    border-radius: 10px;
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

  .choice-btn {
    min-height: 52px;
    padding: 0 14px 2px;
    font-size: 16px;
    white-space: normal;
    text-align: center;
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

  /* Bottom Action & Feedback Dock (Fixed Height, 0px CLS) */
  .action-dock {
    position: relative;
    z-index: var(--z-feedback);
    width: 100%;
    height: 108px;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0 24px;
    background-color: var(--color-surface);
    border-top: 1.5px solid var(--color-border-subtle);
    transition:
      background-color 180ms ease,
      border-color 180ms ease;
  }

  .action-dock.is-correct {
    background-color: var(--color-success-subtle);
    border-top-color: var(--color-success-border);
  }

  .action-dock.is-miss {
    background-color: var(--color-miss-bg);
    border-top-color: var(--color-miss-border);
  }

  .action-dock__inner {
    width: 100%;
    max-width: 760px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .dock-check-btn {
    width: 100%;
    max-width: 280px;
    min-height: 52px;
  }

  .dock-feedback {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
  }

  /* 22px desktop / 20px mobile gutter ensures the 30px Botanical Burst never touches copy. */
  .dock-feedback-copy {
    display: flex;
    align-items: flex-start;
    gap: 22px;
    min-width: 0;
    flex: 1 1 auto;
  }

  .dock-icon {
    position: relative;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 2px;
  }

  .dock-icon--correct {
    background-color: var(--color-brand);
    color: var(--color-brand-fg);
  }

  .dock-icon--miss {
    background-color: var(--color-warning-subtle);
    border: 1.5px solid var(--color-miss-border);
    color: var(--color-miss-icon);
  }

  .dock-text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .dock-title {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    line-height: 1.2;
  }

  .dock-title--correct {
    color: var(--color-success-fg);
  }

  .dock-title--miss {
    color: var(--color-miss-fg);
  }

  .dock-body {
    font-family: var(--font-sans);
    font-size: 15px;
    font-weight: 500;
    line-height: 1.36;
    color: var(--color-text);
  }

  .dock-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }

  /* Tight 30px Botanical Burst VFX */
  .dock-vfx-anchor {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 0;
    height: 0;
    pointer-events: none;
    overflow: visible;
    z-index: var(--z-feedback);
  }

  .dock-vfx-ring {
    position: absolute;
    left: -15px;
    top: -15px;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 2.5px solid var(--color-brand);
    will-change: transform, opacity;
    animation: dock-ring-burst 440ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  @keyframes dock-ring-burst {
    0% {
      transform: scale(0.85);
      opacity: 0.9;
    }
    100% {
      transform: scale(1.4);
      opacity: 0;
    }
  }

  .dock-vfx-pip {
    position: absolute;
    left: -3px;
    top: -3px;
    width: 6px;
    height: 6px;
    border-radius: 2.5px;
    will-change: transform, opacity;
    animation: dock-pip-burst 480ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  @keyframes dock-pip-burst {
    0% {
      transform: translate(0, 0) scale(0.35) rotate(0deg);
      opacity: 1;
    }
    65% {
      transform: translate(var(--tx), var(--ty)) scale(0.95) rotate(var(--rot));
      opacity: 0.95;
    }
    100% {
      transform: translate(calc(var(--tx) * 1.1), calc(var(--ty) * 1.1)) scale(0.4)
        rotate(calc(var(--rot) + 35deg));
      opacity: 0;
    }
  }

  /* Mobile Portrait (390x844) */
  @media (max-width: 640px) {
    .prompt-heading {
      font-size: 19px;
      line-height: 1.22;
    }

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

    .action-dock {
      height: 144px;
      padding: 10px 14px 12px;
    }

    .dock-check-btn {
      max-width: 100%;
    }

    .dock-feedback {
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }

    .dock-feedback-copy {
      gap: 20px;
    }

    .dock-title {
      font-size: 16px;
    }

    .dock-body {
      font-size: 14px;
      line-height: 1.3;
    }

    .dock-actions {
      width: 100%;
    }

    .dock-actions .kc-btn--primary {
      flex: 1 1 auto;
    }
  }

  /* Mobile Landscape 2-Column Split (844x390) */
  @media (max-height: 480px) and (min-width: 560px) {
    .prompt-heading {
      font-size: 18px;
      line-height: 1.18;
      text-align: left;
    }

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

    .choice-btn {
      min-height: 44px;
      font-size: 15px;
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

    .action-dock {
      height: 134px;
      padding: 6px 10px;
      border: 1.5px solid var(--color-border);
      border-radius: 14px;
      overflow: hidden;
    }

    .action-dock.is-correct {
      border-color: var(--color-success-border);
    }

    .action-dock.is-miss {
      border-color: var(--color-miss-border);
    }

    .action-dock__inner {
      height: 100%;
      max-width: none;
    }

    .dock-check-btn {
      max-width: 100%;
    }

    .dock-feedback {
      flex-direction: column;
      align-items: stretch;
      justify-content: space-between;
      height: 100%;
      min-height: 0;
      gap: 4px;
    }

    .dock-feedback-copy {
      flex: 1 1 0;
      min-height: 0;
      overflow-y: auto;
    }

    .dock-icon {
      display: none;
    }

    .dock-text {
      gap: 1px;
    }

    .dock-title {
      font-size: 14.5px;
      line-height: 1.15;
    }

    .dock-body {
      font-size: 14px;
      line-height: 1.18;
      letter-spacing: -0.01em;
    }

    .dock-actions {
      width: 100%;
      flex-shrink: 0;
    }

    .dock-actions .kc-btn {
      flex: 1 1 auto;
      min-height: 44px;
      padding: 0 12px 2px;
      font-size: 15px;
    }

    .dock-retry-secondary {
      display: none;
    }
  }

  /* Reduced Motion Parity */
  @media (prefers-reduced-motion: reduce) {
    .kc-btn,
    .ms-card,
    .bar-row,
    .a2-whole-frame,
    .a2-piece,
    .order-slot,
    .order-tile,
    .action-dock {
      transition: none;
    }

    .kc-btn:active:not(:disabled),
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

    .dock-vfx-anchor {
      display: none;
    }

    .dock-vfx-ring,
    .dock-vfx-pip {
      animation: none;
    }
  }
</style>
