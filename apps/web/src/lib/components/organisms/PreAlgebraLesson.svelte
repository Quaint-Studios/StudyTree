<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { ArrowRight, BookOpen, Check, Info, X } from '@lucide/svelte';
  import { formatAlgebraSpokenLabel } from '#lib/domain/math/spoken-expression.ts';
  import {
    canSubmitPreAlgebraAnswer,
    formatLinearExprDisplay,
    formatLinearExprKey,
    getCurrentPreAlgebraPuzzle,
    getPreAlgebraVisualState,
    initPreAlgebra,
    summarizePreAlgebraCompletion,
    updatePreAlgebra,
    type AreaRegionKey,
    type EquationStepActionSpec,
    type PreAlgebraChoiceOption,
    type PreAlgebraLessonSpec,
    type PreAlgebraMsg,
    type PreAlgebraState,
    type ScaleGhostSpec,
  } from '#lib/domain/exercises/prealgebra/index.ts';
  import MathExpression from '#lib/components/atoms/MathExpression.svelte';
  import AlgebraTileCanvas, {
    type AlgebraTileDisplayItem,
  } from '#lib/components/molecules/AlgebraTileCanvas.svelte';
  import AreaDistributeStage from '#lib/components/molecules/AreaDistributeStage.svelte';
  import PanBalanceSvg from '#lib/components/molecules/PanBalanceSvg.svelte';
  import RuleMachineStage from '#lib/components/molecules/RuleMachineStage.svelte';
  import PracticeSessionChrome, {
    type PracticeCompletionState,
    type PracticeNextLessonLink,
  } from '#lib/components/organisms/PracticeSessionChrome.svelte';

  type Props = {
    lessonId?: string;
    spec: PreAlgebraLessonSpec;
    renderedMathMap?: Readonly<Record<string, string>>;
    initialState?: PreAlgebraState;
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

  function safeSpokenAlgebra(exprKey: string): string {
    try {
      const spoken = formatAlgebraSpokenLabel(exprKey);
      return spoken.length > 0 ? spoken : exprKey;
    } catch {
      return exprKey;
    }
  }

  function buildTileItems(
    xCount: number,
    oneCount: number,
    maxOnes = 8,
  ): readonly AlgebraTileDisplayItem[] {
    const items: AlgebraTileDisplayItem[] = [];
    for (let i = 0; i < Math.max(0, Math.trunc(xCount)); i += 1) {
      items.push({ kind: 'x-pos' });
    }
    const safeOnes = Math.max(0, Math.trunc(oneCount));
    if (safeOnes <= maxOnes) {
      for (let i = 0; i < safeOnes; i += 1) {
        items.push({ kind: 'one-pos' });
      }
    }
    return items;
  }

  function formatIntroEvalKey(coeff: number, inputVal: number, constant: number): string {
    const tail = constant > 0 ? `+${constant}` : constant < 0 ? `-${Math.abs(constant)}` : '';
    return `${coeff}(${inputVal})${tail}`;
  }

  const FORBIDDEN_MATH_KEYS: ReadonlySet<string> = new Set([
    '__proto__',
    'constructor',
    'prototype',
  ]);

  function splitEquationSides(equationKey: string): { lhs: string; rhs: string } | null {
    const eqIdx = equationKey.indexOf('=');
    if (eqIdx <= 0 || eqIdx !== equationKey.lastIndexOf('=')) {
      return null;
    }
    const lhs = equationKey.slice(0, eqIdx).trim();
    const rhs = equationKey.slice(eqIdx + 1).trim();
    if (!lhs || !rhs) {
      return null;
    }
    return { lhs, rhs };
  }

  function hasRenderedMathKey(mathMap: Readonly<Record<string, string>>, key: string): boolean {
    if (
      !mathMap ||
      typeof mathMap !== 'object' ||
      key.length === 0 ||
      FORBIDDEN_MATH_KEYS.has(key)
    ) {
      return false;
    }
    return (
      Object.hasOwn(mathMap, key) && typeof mathMap[key] === 'string' && mathMap[key].length > 0
    );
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

  let lessonState = $state<PreAlgebraState>(untrack(() => initialState ?? initPreAlgebra(spec)));
  let burstTriggerKey = $state(0);
  let completionStarPoolIndex = $state(0);
  let commitAnimKey = $state(0);
  let probePulseKey = $state(0);
  let introPulseKey = $state(0);
  let activeScaleGhost = $state<ScaleGhostSpec | null>(null);
  let scaleGhostKey = $state(0);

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

  const currentPuzzle = $derived(getCurrentPreAlgebraPuzzle(lessonState));
  const visualState = $derived(getPreAlgebraVisualState(lessonState));
  const isIntro = $derived(lessonState.phase === 'intro' && visualState.kind === 'intro');
  const isComplete = $derived(lessonState.phase === 'complete');
  const isFeedback = $derived(lessonState.phase === 'feedback' && lessonState.feedback !== null);
  const isCorrectFeedback = $derived(isFeedback && lessonState.feedback?.outcome === 'correct');
  const isRetryFeedback = $derived(isFeedback && lessonState.feedback?.outcome === 'retry');
  const isRevealMissFeedback = $derived(
    isFeedback && lessonState.feedback?.outcome === 'reveal-miss',
  );
  const canSubmit = $derived(canSubmitPreAlgebraAnswer(lessonState));

  const isRuleMachinePuzzle = $derived(
    currentPuzzle.kind === 'rule-machine-eval' ||
      currentPuzzle.kind === 'rule-machine-probe' ||
      currentPuzzle.kind === 'rule-machine-build' ||
      currentPuzzle.kind === 'rule-machine-constrain',
  );

  const activeExample = $derived(visualState.kind === 'intro' ? null : visualState.activeExample);

  const progressCurrent = $derived(
    isComplete ? lessonState.spec.puzzles.length : isIntro ? 0 : lessonState.puzzleIndex + 1,
  );
  const progressTotal = $derived(lessonState.spec.puzzles.length);
  const progressAnimateSheen = $derived(
    isCorrectFeedback || (isComplete && lessonState.completionTier === 'strong'),
  );

  const chromeCompletion = $derived.by<PracticeCompletionState | null>(() => {
    if (!isComplete) {
      return null;
    }
    const tier = lessonState.completionTier ?? 'tricky';
    const summary = summarizePreAlgebraCompletion(
      lessonState.spec,
      tier,
      priorCourseLessonsCompleted,
    );
    return {
      tier: summary.tier,
      title: summary.title,
      kicker: summary.kicker ?? undefined,
      body: summary.body,
      primaryLabel: tier === 'tricky' ? 'Try Again' : 'Practice Again',
      onPrimaryAction: handleRestart,
      practiceMode: summary.practiceMode,
      sessionNumber: lessonState.sessionNumber,
      starPoolIndex: completionStarPoolIndex,
    };
  });

  function dispatch(msg: PreAlgebraMsg): boolean {
    const prevState = lessonState;
    const [nextState, effects] = updatePreAlgebra(prevState, msg);
    if (nextState === prevState && effects.length === 0) {
      return false;
    }

    lessonState = nextState;

    if (
      msg.type === 'StartPractice' ||
      msg.type === 'RetryPuzzle' ||
      msg.type === 'AdvancePuzzle' ||
      msg.type === 'ResetPuzzle' ||
      msg.type === 'RestartLesson'
    ) {
      activeScaleGhost = null;
      scaleGhostKey = 0;
    }

    if (msg.type === 'SubmitAnswer' || msg.type === 'ApplyEquationStep') {
      commitAnimKey += 1;
      if (
        msg.type === 'ApplyEquationStep' &&
        nextState.phase === 'feedback' &&
        nextState.feedback?.outcome !== 'correct'
      ) {
        activeScaleGhost = null;
      }
    } else if (msg.type === 'ProbeInput') {
      probePulseKey += 1;
    } else if (msg.type === 'ToggleIntroDemo') {
      introPulseKey += 1;
    }

    for (const effect of effects) {
      switch (effect.type) {
        case 'TriggerBurstVfx':
          burstTriggerKey = effect.triggerCount;
          break;
        case 'TriggerCompletionStars':
          completionStarPoolIndex = effect.poolIndex;
          break;
        case 'TriggerScaleAction': {
          const act = effect.action;
          if (act.kind === 'lift-off') {
            activeScaleGhost = act.ghost;
            scaleGhostKey += 1;
          } else if (act.kind === 'split-groups') {
            activeScaleGhost = { type: 'split-groups', groups: act.groups };
            scaleGhostKey += 1;
          } else if (act.kind === 'tilt') {
            const puzzleAfter = getCurrentPreAlgebraPuzzle(nextState);
            if (puzzleAfter.kind === 'broken-claim' && puzzleAfter.claimVariant === 'scale-tip') {
              const removedOnes = Math.max(
                1,
                puzzleAfter.leftStart.ones - puzzleAfter.leftAfter.ones,
              );
              activeScaleGhost = { type: 'remove-ones', count: removedOnes, side: 'left-only' };
              scaleGhostKey += 1;
            } else {
              activeScaleGhost = null;
            }
          } else if (act.kind === 'level-lock') {
            activeScaleGhost = null;
          }
          break;
        }
        case 'PlayAudioCue':
          break;
      }
    }

    return true;
  }

  async function handleStartPractice() {
    if (!dispatch({ type: 'StartPractice' })) {
      return;
    }
    await tick();
    focusElementById(`${safePrefix}-prompt-heading`);
  }

  function handleToggleIntroDemo() {
    dispatch({ type: 'ToggleIntroDemo' });
  }

  async function handleOpenExample() {
    if (lessonState.exampleOpen) {
      await handleCloseExample();
      return;
    }
    if (!dispatch({ type: 'OpenExample' })) {
      return;
    }
    await tick();
    focusElementById(`${safePrefix}-example-back-btn`);
  }

  async function handleCloseExample() {
    if (!dispatch({ type: 'CloseExample' })) {
      return;
    }
    await tick();
    focusElementById(`${safePrefix}-see-example-btn`);
  }

  function handleSelectChoice(value: string) {
    dispatch({ type: 'SelectChoice', value });
  }

  function handleProbeInput(input: number) {
    dispatch({ type: 'ProbeInput', input });
  }

  function handleAdjustTile(tile: 'x' | 'one', delta: 1 | -1) {
    dispatch({ type: 'AdjustTile', tile, delta });
  }

  function handleCancelZeroPair() {
    dispatch({ type: 'CancelZeroPair' });
  }

  function handleSetAreaRegion(region: AreaRegionKey) {
    dispatch({ type: 'SetActiveAreaRegion', region });
  }

  function handleSelectAreaChoice(choice: string, region?: AreaRegionKey) {
    dispatch({ type: 'SelectAreaChoice', choice, ...(region ? { region } : {}) });
  }

  function handleSelectCoeff(coeff: number) {
    dispatch({ type: 'SelectConstraintCoeff', coeff });
  }

  function handleSelectConst(constant: number) {
    dispatch({ type: 'SelectConstraintConst', constant });
  }

  function handleToggleMultiSelect(id: string) {
    dispatch({ type: 'ToggleMultiSelect', id });
  }

  function handleSelectEquationStep(actionId: string) {
    dispatch({ type: 'SelectEquationStep', actionId });
  }

  function handleResetPuzzle() {
    dispatch({ type: 'ResetPuzzle' });
  }

  async function handleSubmit() {
    const isStepper = currentPuzzle.kind === 'equation-stepper';
    const msg: PreAlgebraMsg = isStepper ? { type: 'ApplyEquationStep' } : { type: 'SubmitAnswer' };
    if (!dispatch(msg)) {
      return;
    }
    await tick();
    if (lessonState.phase === 'feedback' && lessonState.feedback) {
      const targetId = lessonState.feedback.isRetry
        ? `${safePrefix}-dock-retry`
        : `${safePrefix}-dock-continue`;
      focusElementById(targetId);
    } else if (isStepper && lessonState.phase === 'active') {
      focusElementById(`${safePrefix}-step-act-0`);
    }
  }

  async function handleRetry() {
    if (!dispatch({ type: 'RetryPuzzle' })) {
      return;
    }
    await tick();
    focusElementById(`${safePrefix}-prompt-heading`);
  }

  async function handleAdvance() {
    if (!dispatch({ type: 'AdvancePuzzle' })) {
      return;
    }
    await tick();
    if (lessonState.phase === 'active') {
      focusElementById(`${safePrefix}-prompt-heading`);
    }
  }

  async function handleRestart() {
    if (!dispatch({ type: 'RestartLesson' })) {
      return;
    }
    await tick();
    if (lessonState.phase === 'active') {
      focusElementById(`${safePrefix}-prompt-heading`);
    }
  }

  function getChoiceVariantClass(
    choice: PreAlgebraChoiceOption,
    correctValue: string,
    revealProof: boolean,
  ): string {
    const isSel = lessonState.selectedChoice === choice.value;
    if (lessonState.phase !== 'active') {
      if (isCorrectFeedback && isSel) {
        return 'kc-btn--correct-lock';
      }
      if (!isCorrectFeedback && isSel) {
        return 'kc-btn--miss';
      }
      if (revealProof && choice.value === correctValue) {
        return 'kc-btn--correct-lock';
      }
      return 'kc-btn--outline';
    }
    return isSel ? 'kc-btn--selected' : 'kc-btn--outline';
  }

  function handleChoiceKeydown(
    event: KeyboardEvent,
    index: number,
    choices: readonly PreAlgebraChoiceOption[],
  ) {
    if (lessonState.phase !== 'active' || choices.length === 0) {
      return;
    }
    if (event.key === 'Enter') {
      const current = choices[index];
      if (current && lessonState.selectedChoice === current.value && canSubmit) {
        event.preventDefault();
        event.stopPropagation();
        void handleSubmit();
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
      focusElementById(`${safePrefix}-ms-card-${nextIndex}`);
    }
  }

  function handleStepActionKeydown(
    event: KeyboardEvent,
    index: number,
    actions: readonly EquationStepActionSpec[],
  ) {
    if (lessonState.phase !== 'active' || actions.length === 0) {
      return;
    }
    if (event.key === 'Enter') {
      const current = actions[index];
      if (current && lessonState.selectedStepActionId === current.id && canSubmit) {
        event.preventDefault();
        event.stopPropagation();
        void handleSubmit();
      }
      return;
    }
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % actions.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + actions.length) % actions.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = actions.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      event.stopPropagation();
      focusElementById(`${safePrefix}-step-act-${nextIndex}`);
    }
  }

  function handleModalKeydown(event: KeyboardEvent) {
    if (!lessonState.exampleOpen) {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      void handleCloseExample();
      return;
    }
    if (event.key === 'Tab') {
      const closeBtn = document.getElementById(`${safePrefix}-example-close-btn`);
      const backBtn = document.getElementById(`${safePrefix}-example-back-btn`);
      if (closeBtn && backBtn) {
        if (event.shiftKey && document.activeElement === closeBtn) {
          event.preventDefault();
          backBtn.focus();
        } else if (!event.shiftKey && document.activeElement === backBtn) {
          event.preventDefault();
          closeBtn.focus();
        }
      }
    }
  }

  async function handleWindowKeydown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey || isComplete) {
      return;
    }

    if (lessonState.exampleOpen) {
      if (event.key === 'Escape') {
        event.preventDefault();
        await handleCloseExample();
      }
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

    if (isIntro) {
      if (event.key === 'Enter') {
        const activeControl = target?.closest(
          'a[href], button:not(:disabled)',
        ) as HTMLElement | null;
        if (!activeControl) {
          event.preventDefault();
          await handleStartPractice();
        }
      }
      return;
    }

    if (
      lessonState.phase === 'active' &&
      currentPuzzle.kind === 'area-canvas' &&
      (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
    ) {
      const insideInteractive = target?.closest('button, [role="button"], [role="radio"]');
      if (!insideInteractive) {
        event.preventDefault();
        const region: AreaRegionKey = event.key === 'ArrowLeft' ? 'left' : 'right';
        dispatch({ type: 'SetActiveAreaRegion', region });
        focusElementById(`${safePrefix}-area-cell-${region}`);
        return;
      }
    }

    if (lessonState.phase === 'active' && /^[1-9]$/.test(event.key)) {
      const idx = Number(event.key) - 1;
      if (
        currentPuzzle.kind === 'rule-machine-eval' ||
        currentPuzzle.kind === 'rule-machine-probe'
      ) {
        const choice = currentPuzzle.choices[idx];
        if (choice) {
          event.preventDefault();
          dispatch({ type: 'SelectChoice', value: choice.value });
          focusElementById(`${safePrefix}-rm-choice-${idx}`);
        }
        return;
      }
      if (
        currentPuzzle.kind === 'broken-claim' ||
        currentPuzzle.kind === 'tile-canvas-choice' ||
        currentPuzzle.kind === 'balance-predict'
      ) {
        const choice = currentPuzzle.choices[idx];
        if (choice) {
          event.preventDefault();
          dispatch({ type: 'SelectChoice', value: choice.value });
          focusElementById(`${safePrefix}-choice-${idx}`);
        }
        return;
      }
      if (currentPuzzle.kind === 'area-canvas') {
        const opts =
          lessonState.activeAreaRegion === 'left'
            ? currentPuzzle.leftOptions
            : currentPuzzle.rightOptions;
        const opt = opts[idx];
        if (opt !== undefined) {
          event.preventDefault();
          dispatch({ type: 'SelectAreaChoice', choice: opt });
          focusElementById(`${safePrefix}-area-opt-${idx}`);
        }
        return;
      }
      if (currentPuzzle.kind === 'multi-select-equiv') {
        const option = currentPuzzle.options[idx];
        if (option) {
          event.preventDefault();
          dispatch({ type: 'ToggleMultiSelect', id: option.id });
          focusElementById(`${safePrefix}-ms-card-${idx}`);
        }
        return;
      }
      if (currentPuzzle.kind === 'equation-stepper' && lessonState.currentStepNodeId) {
        const node = currentPuzzle.nodes[lessonState.currentStepNodeId];
        const act = node?.actions[idx];
        if (act) {
          event.preventDefault();
          dispatch({ type: 'SelectEquationStep', actionId: act.id });
          focusElementById(`${safePrefix}-step-act-${idx}`);
        }
        return;
      }
    }

    if (event.key === 'Enter') {
      const activeControl = target?.closest(
        'a[href], button:not(:disabled), [role="button"], [role="radio"]',
      ) as HTMLElement | null;
      if (activeControl) {
        return;
      }

      if (lessonState.phase === 'active' && canSubmit) {
        event.preventDefault();
        await handleSubmit();
        return;
      }

      if (isFeedback) {
        event.preventDefault();
        if (isCorrectFeedback || isRevealMissFeedback) {
          await handleAdvance();
        } else {
          await handleRetry();
        }
      }
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#snippet skyCellHatchSvg(patternId: string)}
  <svg class="cell-hatch-svg" aria-hidden="true" focusable="false">
    <defs>
      <pattern
        id={patternId}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <line
          x1="0"
          y1="0"
          x2="0"
          y2="6"
          stroke="var(--prealg-sky-cell-hatch)"
          stroke-width="1.8"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#{patternId})" />
  </svg>
{/snippet}

{#snippet stageTopBar()}
  <div class="stage-top-bar">
    {#if currentPuzzle.kind === 'equation-stepper' && currentPuzzle.transitionBadge}
      <span class="stage-transition-badge">{currentPuzzle.transitionBadge}</span>
    {/if}
    <button
      type="button"
      id="{safePrefix}-see-example-btn"
      class="see-example-pill"
      aria-label="See example for this puzzle"
      aria-expanded={lessonState.exampleOpen}
      aria-controls="{safePrefix}-example-modal"
      onclick={handleOpenExample}
    >
      <BookOpen size={16} strokeWidth={2.1} aria-hidden="true" />
      <span>See Example</span>
    </button>
  </div>
{/snippet}

{#snippet eqTapeRow(
  equationKey: string,
  opTag: string | null,
  rowVariant: 'past' | 'active' | 'solved',
  sizeVariant: 'sm' | 'md' | 'lg',
  armedPreviewText: string | null,
)}
  {@const sides = splitEquationSides(equationKey)}
  {@const hasSplitMath =
    sides !== null &&
    hasRenderedMathKey(renderedMathMap, sides.lhs) &&
    hasRenderedMathKey(renderedMathMap, sides.rhs)}
  {@const isActive = rowVariant === 'active'}
  <div
    class="eq-row eq-row--{rowVariant}"
    class:eq-row--whole={!hasSplitMath}
    data-eq-row-variant={rowVariant}
    data-eq-key={equationKey}
  >
    {#if hasSplitMath && sides}
      <div class="eq-lhs">
        <MathExpression exprKey={sides.lhs} {renderedMathMap} size={sizeVariant} />
      </div>
      <div class="eq-sign" aria-hidden="true">=</div>
      <div class="eq-rhs">
        <MathExpression exprKey={sides.rhs} {renderedMathMap} size={sizeVariant} />
        {#if opTag}
          <span class="eq-op-tag">{opTag}</span>
        {:else if isActive}
          <span class="eq-armed-slot eq-armed-slot--desktop">
            <span
              class="eq-armed-chip"
              class:is-empty={!armedPreviewText}
              aria-hidden={!armedPreviewText}
              data-armed-preview-chip="desktop"
            >
              {armedPreviewText ? `Selected: ${armedPreviewText}` : 'Selected: placeholder'}
            </span>
          </span>
        {/if}
      </div>
    {:else}
      <div class="eq-whole-spacer" aria-hidden="true"></div>
      <div class="eq-whole-center">
        <MathExpression exprKey={equationKey} {renderedMathMap} size={sizeVariant} />
      </div>
      <div class="eq-whole-aside">
        {#if opTag}
          <span class="eq-op-tag">{opTag}</span>
        {:else if isActive}
          <span class="eq-armed-slot eq-armed-slot--desktop">
            <span
              class="eq-armed-chip"
              class:is-empty={!armedPreviewText}
              aria-hidden={!armedPreviewText}
              data-armed-preview-chip="desktop"
            >
              {armedPreviewText ? `Selected: ${armedPreviewText}` : 'Selected: placeholder'}
            </span>
          </span>
        {/if}
      </div>
    {/if}

    {#if isActive}
      <div class="eq-armed-row-mobile">
        <span
          class="eq-armed-chip"
          class:is-empty={!armedPreviewText}
          aria-hidden={!armedPreviewText}
          data-armed-preview-chip="mobile"
        >
          {armedPreviewText ? `Selected: ${armedPreviewText}` : 'Selected: placeholder'}
        </span>
      </div>
    {/if}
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
    class="prealgebra-lesson"
  >
    {#snippet promptBar()}
      {#if isIntro && visualState.kind === 'intro'}
        <div class="prompt-zone prompt-zone--intro" data-phase="intro">
          <span class="intro-pill">{visualState.intro.pillLabel}</span>
          <h2 id="{safePrefix}-prompt-heading" class="prompt-heading" tabindex="-1">
            {visualState.intro.heading}
          </h2>
        </div>
      {:else}
        <div class="prompt-zone" data-phase={lessonState.phase}>
          <h2 id="{safePrefix}-prompt-heading" class="prompt-heading" tabindex="-1">
            {currentPuzzle.prompt}
          </h2>
        </div>
      {/if}
    {/snippet}

    {#snippet stage()}
      <div
        class="stage-shell"
        data-phase={lessonState.phase}
        data-session-number={lessonState.sessionNumber}
        data-puzzle-id={isIntro ? 'intro' : currentPuzzle.id}
        data-puzzle-kind={isIntro ? 'intro' : currentPuzzle.kind}
      >
        <div class="stage-visual" class:stage-visual--has-topbar={!isIntro}>
          {#if !isIntro}
            {@render stageTopBar()}
          {/if}

          <div class="stage-visual__body">
            {#if isIntro && visualState.kind === 'intro'}
              {@const intro = visualState.intro}
              {#if intro.variant === 'rule-machine'}
                {@const activeIn = visualState.activeInputValue ?? intro.toggleInputs[0]}
                {@const activeOut =
                  visualState.activeOutputValue ??
                  intro.dummyCoeff * activeIn + intro.dummyConstant}
                {@const evalKey = formatIntroEvalKey(
                  intro.dummyCoeff,
                  activeIn,
                  intro.dummyConstant,
                )}
                {@const dummyTiles = buildTileItems(
                  intro.dummyCoeff,
                  Math.abs(intro.dummyConstant),
                )}
                <div class="intro-machine-stage" data-intro-variant="rule-machine">
                  <div class="intro-chassis">
                    <div class="intro-pipeline">
                      <div class="intro-port">
                        <span class="intro-port-label">Input</span>
                        <MathExpression exprKey={`x=${activeIn}`} {renderedMathMap} size="md" />
                      </div>

                      <div class="intro-conduit" aria-hidden="true">
                        {#if introPulseKey > 0}
                          {#key introPulseKey}
                            <span class="intro-pulse intro-pulse--left"></span>
                          {/key}
                        {/if}
                      </div>

                      <div class="intro-chamber">
                        <span class="intro-port-label">
                          Rule <MathExpression
                            exprKey={intro.dummyRuleKey}
                            {renderedMathMap}
                            size="sm"
                          />
                        </span>
                        <MathExpression exprKey={evalKey} {renderedMathMap} size="md" />
                      </div>

                      <div class="intro-conduit" aria-hidden="true">
                        {#if introPulseKey > 0}
                          {#key introPulseKey}
                            <span class="intro-pulse intro-pulse--right"></span>
                          {/key}
                        {/if}
                      </div>

                      <div class="intro-port intro-port--out">
                        <span class="intro-port-label">Output</span>
                        <span class="intro-port-val" data-intro-output={activeOut}>
                          {activeOut}
                        </span>
                      </div>
                    </div>

                    <div class="intro-tile-strip">
                      <AlgebraTileCanvas
                        mode="rack"
                        items={dummyTiles}
                        compact={true}
                        centered={true}
                      />
                      <span class="proof-pill proof-pill--leaf">
                        <MathExpression exprKey={intro.dummyRuleKey} {renderedMathMap} size="sm" />
                      </span>
                    </div>
                  </div>
                </div>
              {:else if intro.variant === 'tiles-and-area'}
                <div class="intro-l2-grid" data-intro-variant="tiles-and-area">
                  <div class="intro-card-panel">
                    <span class="intro-panel-label">Area distribution</span>
                    <div class="intro-area-mini">
                      <div class="intro-area-corner">
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2.2"
                          stroke-linecap="round"
                          role="img"
                          aria-label="multiply"
                        >
                          <line x1="3" y1="3" x2="13" y2="13" />
                          <line x1="13" y1="3" x2="3" y2="13" />
                        </svg>
                      </div>
                      <div class="intro-area-head intro-area-head--leaf">
                        <MathExpression
                          exprKey={intro.dummyLeftHeaderKey}
                          {renderedMathMap}
                          size="sm"
                        />
                      </div>
                      <div class="intro-area-head intro-area-head--sky">
                        <MathExpression
                          exprKey={intro.dummyRightHeaderKey}
                          {renderedMathMap}
                          size="sm"
                        />
                      </div>
                      <div class="intro-area-head">
                        <MathExpression
                          exprKey={intro.dummyFactorKey}
                          {renderedMathMap}
                          size="md"
                        />
                      </div>
                      <div class="intro-area-box intro-area-box--leaf">
                        <MathExpression
                          exprKey={intro.dummyLeftProductKey}
                          {renderedMathMap}
                          size="md"
                        />
                      </div>
                      <div class="intro-area-box intro-area-box--sky">
                        {@render skyCellHatchSvg(`${safePrefix}-intro-area-hatch`)}
                        <span class="intro-area-val">
                          <MathExpression
                            exprKey={intro.dummyRightProductKey}
                            {renderedMathMap}
                            size="md"
                          />
                        </span>
                      </div>
                    </div>
                    <div class="proof-pill proof-pill--leaf">
                      <MathExpression
                        exprKey={intro.dummyAreaExprKey}
                        {renderedMathMap}
                        size="sm"
                      />
                    </div>
                  </div>

                  <div class="intro-card-panel">
                    <span class="intro-panel-label">Zero-pair cancellation</span>
                    <div class="intro-zp-badge">
                      <AlgebraTileCanvas
                        mode="rack"
                        items={[{ kind: 'x-pos' }, { kind: 'x-neg' }]}
                        compact={true}
                        centered={true}
                      />
                      <ArrowRight size={15} aria-hidden="true" />
                      <span class="intro-zp-zero">0</span>
                    </div>
                    <div class="proof-pill">{intro.dummyZeroPairLabel}</div>
                  </div>
                </div>
              {:else if intro.variant === 'balance-scale'}
                {@const applied = visualState.demoActive}
                {@const leftLoad = applied ? intro.afterLeft : intro.startLeft}
                {@const rightLoad = applied ? intro.afterRight : intro.startRight}
                <div class="balance-stage" data-intro-variant="balance-scale">
                  <div class="balance-svg-wrap">
                    <PanBalanceSvg
                      kinematics={visualState.kinematics ?? undefined}
                      leftPanLayout={visualState.leftPanLayout ?? undefined}
                      rightPanLayout={visualState.rightPanLayout ?? undefined}
                      ghost={applied ? activeScaleGhost : null}
                      animKey={applied ? scaleGhostKey : 0}
                    />
                  </div>
                  <div class="balance-pan-labels">
                    <div class="pan-readout" class:pan-readout--leaf={applied}>
                      <MathExpression
                        exprKey={formatLinearExprKey(leftLoad.x, leftLoad.ones)}
                        {renderedMathMap}
                        size="md"
                      />
                    </div>
                    <div class="proof-pill proof-pill--leaf" data-intro-balance-eq="true">
                      <MathExpression
                        exprKey={applied ? intro.dummyResolvedKey : intro.dummyEquationKey}
                        {renderedMathMap}
                        size="sm"
                      />
                    </div>
                    <div class="pan-readout" class:pan-readout--leaf={applied}>
                      <MathExpression
                        exprKey={formatLinearExprKey(rightLoad.x, rightLoad.ones)}
                        {renderedMathMap}
                        size="md"
                      />
                    </div>
                  </div>
                </div>
              {:else if intro.variant === 'two-step-undoing'}
                <div class="intro-l4-wrap" data-intro-variant="two-step-undoing">
                  <span class="stage-transition-badge">{intro.transitionBadge}</span>
                  <div class="intro-step-list" aria-label="Sample equation steps">
                    {#each intro.steps as step, idx (step.equationKey)}
                      {@const isLast = idx === intro.steps.length - 1}
                      <div class="intro-step-row" class:intro-step-row--solved={isLast}>
                        <MathExpression
                          exprKey={step.equationKey}
                          {renderedMathMap}
                          size={isLast ? 'md' : 'sm'}
                        />
                        {#if step.opTag}
                          <span class="eq-op-tag">{step.opTag}</span>
                        {/if}
                      </div>
                    {/each}
                  </div>
                  <div class="proof-pill proof-pill--leaf">
                    <span>LHS = RHS check:</span>
                    <MathExpression exprKey={intro.dummyCheckKey} {renderedMathMap} size="sm" />
                  </div>
                </div>
              {/if}
            {:else if isRuleMachinePuzzle && (visualState.kind === 'rule-machine-eval' || visualState.kind === 'rule-machine-probe' || visualState.kind === 'rule-machine-build' || visualState.kind === 'rule-machine-constrain')}
              <RuleMachineStage
                section="visual"
                idPrefix="{safePrefix}-rm"
                puzzle={currentPuzzle as Extract<
                  typeof currentPuzzle,
                  {
                    readonly kind:
                      | 'rule-machine-eval'
                      | 'rule-machine-probe'
                      | 'rule-machine-build'
                      | 'rule-machine-constrain';
                  }
                >}
                {visualState}
                {renderedMathMap}
                locked={lessonState.phase !== 'active'}
                feedbackOutcome={lessonState.feedback?.outcome ?? null}
                selectedChoice={lessonState.selectedChoice}
                {canSubmit}
                {commitAnimKey}
                {probePulseKey}
                onSelectChoice={handleSelectChoice}
                onProbeInput={handleProbeInput}
                onAdjustTile={handleAdjustTile}
                onSelectCoeff={handleSelectCoeff}
                onSelectConst={handleSelectConst}
                onResetPuzzle={handleResetPuzzle}
                onSubmitAnswer={handleSubmit}
              />
            {:else if currentPuzzle.kind === 'broken-claim' && visualState.kind === 'broken-claim'}
              <div class="claim-wrap" data-claim-variant={currentPuzzle.claimVariant}>
                <p class="claim-context">{currentPuzzle.context}</p>

                {#if currentPuzzle.claimVariant === 'table-compare'}
                  {@const maxVal = Math.max(
                    1,
                    ...currentPuzzle.proofRows.flatMap((row) => [
                      Math.abs(row.leftVal),
                      Math.abs(row.rightVal),
                    ]),
                  )}
                  <div class="compare-table" data-compare-table="true">
                    {#each currentPuzzle.proofRows as row, idx (row.inputKey)}
                      {@const showValues = idx < visualState.visibleRowCount}
                      {#if !showValues}
                        <div
                          class="compare-row compare-row--veiled"
                          data-compare-row-state="veiled"
                        >
                          <div class="compare-x">
                            <MathExpression exprKey={row.inputKey} {renderedMathMap} size="sm" />
                          </div>
                          <div class="compare-cell">
                            <div class="compare-cell-top">
                              <MathExpression
                                exprKey={currentPuzzle.leftKey}
                                {renderedMathMap}
                                size="sm"
                              />
                              <span>?</span>
                            </div>
                          </div>
                          <div class="compare-rel">?</div>
                          <div class="compare-cell">
                            <div class="compare-cell-top">
                              <MathExpression
                                exprKey={currentPuzzle.rightKey}
                                {renderedMathMap}
                                size="sm"
                              />
                              <span>?</span>
                            </div>
                          </div>
                        </div>
                      {:else}
                        {@const isCounterHighlighted =
                          row.isCounter === true && visualState.revealProof}
                        <div
                          class="compare-row"
                          class:compare-row--counter={isCounterHighlighted}
                          data-compare-row-state="revealed"
                          data-counterexample-row={isCounterHighlighted ? 'true' : 'false'}
                        >
                          <div class="compare-x">
                            <MathExpression exprKey={row.inputKey} {renderedMathMap} size="sm" />
                          </div>
                          <div class="compare-cell">
                            <div class="compare-cell-top">
                              <MathExpression
                                exprKey={currentPuzzle.leftKey}
                                {renderedMathMap}
                                size="sm"
                              />
                              <span>{row.leftVal}</span>
                            </div>
                            <div class="compare-bar-track" aria-hidden="true">
                              <div
                                class="compare-bar-fill compare-bar-fill--leaf"
                                style:width="{Math.round((Math.abs(row.leftVal) / maxVal) * 100)}%"
                              ></div>
                            </div>
                          </div>
                          <div class="compare-rel" aria-label={row.relation}>{row.relation}</div>
                          <div class="compare-cell">
                            <div class="compare-cell-top">
                              <MathExpression
                                exprKey={currentPuzzle.rightKey}
                                {renderedMathMap}
                                size="sm"
                              />
                              <span>{row.rightVal}</span>
                            </div>
                            <div class="compare-bar-track" aria-hidden="true">
                              <div
                                class="compare-bar-fill compare-bar-fill--sky"
                                style:width="{Math.round((Math.abs(row.rightVal) / maxVal) * 100)}%"
                              ></div>
                            </div>
                          </div>
                        </div>
                      {/if}
                    {/each}
                  </div>
                {:else if currentPuzzle.claimVariant === 'tile-counterexample'}
                  <div class="claim-dual-cards">
                    <div class="claim-panel" class:claim-panel--leaf={visualState.revealProof}>
                      <MathExpression exprKey={currentPuzzle.leftKey} {renderedMathMap} size="lg" />
                      <AlgebraTileCanvas
                        mode="rack"
                        items={buildTileItems(
                          currentPuzzle.leftTiles.x,
                          currentPuzzle.leftTiles.ones,
                        )}
                        compact={true}
                        centered={true}
                      />
                      {#if visualState.revealProof}
                        <div class="proof-pill proof-pill--leaf" data-counterexample-proof="left">
                          <MathExpression
                            exprKey={currentPuzzle.leftProofKey}
                            {renderedMathMap}
                            size="sm"
                          />
                        </div>
                      {/if}
                    </div>
                    <div class="claim-panel" class:claim-panel--amber={visualState.revealProof}>
                      <MathExpression
                        exprKey={currentPuzzle.rightKey}
                        {renderedMathMap}
                        size="lg"
                      />
                      <AlgebraTileCanvas
                        mode="rack"
                        items={buildTileItems(
                          currentPuzzle.rightTiles.x,
                          currentPuzzle.rightTiles.ones,
                        )}
                        compact={true}
                        centered={true}
                      />
                      {#if visualState.revealProof}
                        <div class="proof-pill proof-pill--amber" data-counterexample-proof="right">
                          <MathExpression
                            exprKey={currentPuzzle.rightProofKey}
                            {renderedMathMap}
                            size="sm"
                          />
                        </div>
                      {/if}
                    </div>
                  </div>
                  {#if visualState.revealProof}
                    <div class="proof-pill proof-pill--amber" data-counterexample-gap="true">
                      <span>At x = {currentPuzzle.proofTestX}:</span>
                      <MathExpression
                        exprKey={`${currentPuzzle.leftVal}!=${currentPuzzle.rightVal}`}
                        {renderedMathMap}
                        size="sm"
                      />
                    </div>
                  {/if}
                {:else if currentPuzzle.claimVariant === 'partial-division'}
                  {#if !visualState.revealProof}
                    <div class="claim-dual-cards">
                      <div class="claim-panel">
                        <span class="claim-panel-title">Original equation</span>
                        <MathExpression
                          exprKey={currentPuzzle.equationKey}
                          {renderedMathMap}
                          size="lg"
                        />
                      </div>
                      <div class="claim-panel">
                        <span class="claim-panel-title">Claimed first step</span>
                        <MathExpression
                          exprKey={currentPuzzle.badStepKey}
                          {renderedMathMap}
                          size="lg"
                        />
                        <MathExpression
                          exprKey={currentPuzzle.badRootKey}
                          {renderedMathMap}
                          size="md"
                        />
                      </div>
                    </div>
                  {:else}
                    <div class="claim-dual-cards">
                      <div class="claim-panel claim-panel--leaf">
                        <span class="claim-panel-title">Divide every term</span>
                        <MathExpression
                          exprKey={currentPuzzle.goodStepKey}
                          {renderedMathMap}
                          size="lg"
                        />
                        <div class="proof-pill proof-pill--leaf">
                          <MathExpression
                            exprKey={currentPuzzle.goodCheckKey}
                            {renderedMathMap}
                            size="sm"
                          />
                        </div>
                      </div>
                      <div class="claim-panel claim-panel--amber">
                        <span class="claim-panel-title">Claim fails check</span>
                        <MathExpression
                          exprKey={currentPuzzle.badStepKey}
                          {renderedMathMap}
                          size="lg"
                        />
                        <div class="proof-pill proof-pill--amber">
                          <MathExpression
                            exprKey={currentPuzzle.badCheckKey}
                            {renderedMathMap}
                            size="sm"
                          />
                        </div>
                      </div>
                    </div>
                  {/if}
                {:else}
                  {@const leftPan = visualState.revealProof
                    ? currentPuzzle.leftAfter
                    : currentPuzzle.leftStart}
                  <div class="balance-stage" data-scale-tip-stage="true">
                    <div class="balance-svg-wrap">
                      <PanBalanceSvg
                        kinematics={visualState.kinematics ?? undefined}
                        leftPanLayout={visualState.leftPanLayout ?? undefined}
                        rightPanLayout={visualState.rightPanLayout ?? undefined}
                        previewLeftRemoveOnes={!visualState.revealProof}
                        ghost={visualState.revealProof ? activeScaleGhost : null}
                        animKey={visualState.revealProof ? scaleGhostKey : 0}
                      />
                    </div>
                    <div class="balance-pan-labels">
                      <div class="pan-readout" data-balance-readout="left">
                        <MathExpression
                          exprKey={formatLinearExprKey(leftPan.x, leftPan.ones)}
                          {renderedMathMap}
                          size="md"
                        />
                      </div>
                      <div
                        class="proof-pill"
                        class:proof-pill--amber={visualState.revealProof}
                        data-scale-tip-status="true"
                      >
                        <span>
                          {visualState.revealProof
                            ? `Right pan heavier by ${Math.abs(currentPuzzle.panTiltDelta)}`
                            : 'Starts level'}
                        </span>
                      </div>
                      <div
                        class="pan-readout"
                        class:pan-readout--amber={visualState.revealProof}
                        data-balance-readout="right"
                      >
                        <MathExpression
                          exprKey={formatLinearExprKey(
                            currentPuzzle.rightPan.x,
                            currentPuzzle.rightPan.ones,
                          )}
                          {renderedMathMap}
                          size="md"
                        />
                      </div>
                    </div>
                  </div>
                {/if}
              </div>
            {:else if currentPuzzle.kind === 'multi-select-equiv' && visualState.kind === 'multi-select-equiv'}
              {#if !visualState.showProofRows}
                <div class="ms-wrap">
                  <p
                    class="helper-caption"
                    class:is-hidden-locked={visualState.hideActiveHelperCaption}
                    aria-hidden={visualState.hideActiveHelperCaption}
                  >
                    Pick all that match
                  </p>
                  <div
                    class="ms-grid"
                    role="group"
                    aria-label="Expression options"
                    data-ms-grid="true"
                  >
                    {#each currentPuzzle.options as opt, idx (opt.id)}
                      {@const isSelected = visualState.selectedIds.includes(opt.id)}
                      {@const isAmberMiss = visualState.amberCardIds.includes(opt.id)}
                      <button
                        type="button"
                        id="{safePrefix}-ms-card-{idx}"
                        class="ms-card"
                        class:is-selected={isSelected && !isAmberMiss}
                        class:is-miss={isAmberMiss}
                        aria-pressed={isSelected}
                        aria-label={safeSpokenAlgebra(opt.exprKey)}
                        disabled={lessonState.phase !== 'active'}
                        data-ms-option={opt.id}
                        data-ms-state={isAmberMiss
                          ? 'amber-miss'
                          : isSelected
                            ? 'selected'
                            : 'idle'}
                        onclick={() => handleToggleMultiSelect(opt.id)}
                        onkeydown={(event) =>
                          handleMultiSelectKeydown(event, idx, currentPuzzle.options.length)}
                      >
                        <MathExpression exprKey={opt.exprKey} {renderedMathMap} size="lg" />
                        <span class="ms-check" aria-hidden="true">
                          {#if isAmberMiss}
                            <Info size={14} strokeWidth={2.5} />
                          {:else if isSelected}
                            <Check size={14} strokeWidth={3} />
                          {/if}
                        </span>
                      </button>
                    {/each}
                  </div>
                </div>
              {:else}
                <div class="ms-proof-list" data-ms-proof="true">
                  {#each visualState.proofRows as row (row.id)}
                    <div
                      class="ms-proof-row"
                      class:ms-proof-row--match={row.isMatch}
                      class:ms-proof-row--nonmatch={!row.isMatch}
                      data-ms-proof-row={row.id}
                      data-is-match={row.isMatch ? 'true' : 'false'}
                    >
                      <div class="ms-proof-expr">
                        <span
                          class="ms-proof-badge"
                          class:ms-proof-badge--match={row.isMatch}
                          aria-hidden="true"
                        >
                          {#if row.isMatch}
                            <Check size={13} strokeWidth={3} />
                          {:else}
                            <X size={13} strokeWidth={2.8} />
                          {/if}
                        </span>
                        <MathExpression exprKey={row.exprKey} {renderedMathMap} size="sm" />
                      </div>
                      <AlgebraTileCanvas
                        mode="rack"
                        items={buildTileItems(row.xCount, row.oneCount, 8)}
                        overflowOnesCount={row.oneCount > 8 ? row.oneCount : 0}
                        compact={true}
                      />
                      <span class="ms-proof-val">
                        at x={currentPuzzle.proofTestX}: {row.valAtTestX}
                      </span>
                    </div>
                  {/each}
                </div>
              {/if}
            {:else if currentPuzzle.kind === 'tile-canvas-choice' && visualState.kind === 'tile-canvas-choice'}
              <div class="tile-workspace">
                <AlgebraTileCanvas
                  mode="scattered-choice"
                  boardTitle="Algebra tile canvas"
                  sourceExprKey={currentPuzzle.sourceExprKey}
                  groupedExprKey={formatLinearExprKey(
                    currentPuzzle.groupedX,
                    currentPuzzle.groupedOnes,
                  )}
                  scatteredGroups={visualState.scatteredGroups}
                  groupedX={currentPuzzle.groupedX}
                  groupedOnes={currentPuzzle.groupedOnes}
                  showGroupedLanes={visualState.showGroupedLanes}
                  {renderedMathMap}
                  {commitAnimKey}
                />
              </div>
            {:else if currentPuzzle.kind === 'area-canvas' && visualState.kind === 'area-canvas'}
              <AreaDistributeStage
                section="visual"
                idPrefix="{safePrefix}-area"
                puzzle={currentPuzzle}
                {visualState}
                {renderedMathMap}
                locked={lessonState.phase !== 'active'}
                feedbackOutcome={lessonState.feedback?.outcome ?? null}
                {canSubmit}
                {commitAnimKey}
                onSelectRegion={handleSetAreaRegion}
                onSelectChoice={handleSelectAreaChoice}
                onSubmitAnswer={handleSubmit}
              />
            {:else if currentPuzzle.kind === 'tile-canvas-build' && visualState.kind === 'tile-canvas-build'}
              <div class="tile-workspace">
                <AlgebraTileCanvas
                  mode="builder"
                  showZeroPairStrip={true}
                  sourceExprKey={currentPuzzle.sourceExprKey}
                  zeroPairCancelled={visualState.zeroPairCancelled}
                  boardTitle={visualState.revealProof ? 'Simplified model' : 'Your model'}
                  xCount={visualState.xCount}
                  oneCount={visualState.oneCount}
                  maxX={currentPuzzle.maxX}
                  maxOnes={currentPuzzle.maxOnes}
                  builtExprKey={visualState.builtExprKey}
                  {renderedMathMap}
                  revealed={visualState.revealProof}
                  disabled={lessonState.phase !== 'active'}
                  compact={true}
                  onAdjustTile={handleAdjustTile}
                  onCancelZeroPair={handleCancelZeroPair}
                />
              </div>
            {:else if currentPuzzle.kind === 'balance-predict' && visualState.kind === 'balance-predict'}
              <div
                class="balance-stage"
                data-balance-predict={currentPuzzle.veiled ? 'veiled' : 'open'}
              >
                <div class="balance-svg-wrap">
                  <PanBalanceSvg
                    kinematics={visualState.kinematics}
                    leftPanLayout={visualState.leftPanLayout}
                    rightPanLayout={visualState.rightPanLayout}
                  />
                </div>

                {#if currentPuzzle.veiled}
                  {@const isRevealMiss = visualState.revealProof && !isCorrectFeedback}
                  {@const parsedChosen = Number(lessonState.selectedChoice)}
                  {@const safeChosen = Number.isFinite(parsedChosen)
                    ? parsedChosen
                    : currentPuzzle.leftTotal}
                  {@const rightWrongTotal = safeChosen + currentPuzzle.rightKnown}
                  <div class="balance-pan-labels">
                    <div class="pan-readout" data-balance-readout="left">
                      {currentPuzzle.leftBlocks[0]} + {currentPuzzle
                        .leftBlocks[1]}{visualState.revealProof
                        ? ` = ${currentPuzzle.leftTotal}`
                        : ''}
                    </div>
                    <div
                      class="proof-pill"
                      class:proof-pill--leaf={visualState.revealProof}
                      data-balance-eq="true"
                    >
                      <MathExpression
                        exprKey={visualState.revealProof
                          ? currentPuzzle.resolvedEquationKey
                          : currentPuzzle.equationKey}
                        {renderedMathMap}
                        size="sm"
                      />
                    </div>
                    <div
                      class="pan-readout"
                      class:pan-readout--amber={isRevealMiss}
                      class:pan-readout--leaf={visualState.revealProof && !isRevealMiss}
                      data-balance-readout="right"
                    >
                      {#if !visualState.revealProof}
                        ? + {currentPuzzle.rightKnown}
                      {:else if isRevealMiss}
                        {safeChosen} + {currentPuzzle.rightKnown} = {rightWrongTotal}
                      {:else}
                        {currentPuzzle.correctValue} + {currentPuzzle.rightKnown} = {currentPuzzle.leftTotal}
                      {/if}
                    </div>
                  </div>
                  {#if isRevealMiss}
                    <div class="proof-pill proof-pill--amber" data-balance-miss-proof="true">
                      {safeChosen} + {currentPuzzle.rightKnown} = {rightWrongTotal} tips right | {currentPuzzle.correctValue}
                      + {currentPuzzle.rightKnown} = {currentPuzzle.leftTotal} stays level
                    </div>
                  {/if}
                {:else if visualState.revealProof}
                  <div class="sub-check-bar" data-substitution-check="true">
                    <MathExpression
                      exprKey={currentPuzzle.equationKey}
                      {renderedMathMap}
                      size="sm"
                    />
                    <span aria-hidden="true">|</span>
                    <MathExpression
                      exprKey={currentPuzzle.intermediateKey}
                      {renderedMathMap}
                      size="sm"
                    />
                    <span aria-hidden="true">|</span>
                    <MathExpression
                      exprKey={currentPuzzle.resolvedEquationKey}
                      {renderedMathMap}
                      size="sm"
                    />
                    <span aria-hidden="true">|</span>
                    <MathExpression
                      exprKey={currentPuzzle.substitutionKey}
                      {renderedMathMap}
                      size="sm"
                    />
                  </div>
                {:else}
                  {@const leftExprKey = formatLinearExprKey(
                    currentPuzzle.left.x,
                    currentPuzzle.left.ones,
                  )}
                  {@const rightExprKey = formatLinearExprKey(
                    currentPuzzle.right.x,
                    currentPuzzle.right.ones,
                  )}
                  <div class="balance-pan-labels">
                    <div class="pan-readout" data-balance-readout="left">
                      {#if hasRenderedMathKey(renderedMathMap, leftExprKey)}
                        <MathExpression exprKey={leftExprKey} {renderedMathMap} size="md" />
                      {:else}
                        {formatLinearExprDisplay(currentPuzzle.left.x, currentPuzzle.left.ones)}
                      {/if}
                    </div>
                    <div class="proof-pill proof-pill--leaf" data-balance-eq="true">=</div>
                    <div class="pan-readout" data-balance-readout="right">
                      {#if hasRenderedMathKey(renderedMathMap, rightExprKey)}
                        <MathExpression exprKey={rightExprKey} {renderedMathMap} size="md" />
                      {:else}
                        {formatLinearExprDisplay(currentPuzzle.right.x, currentPuzzle.right.ones)}
                      {/if}
                    </div>
                  </div>
                {/if}
              </div>
            {:else if currentPuzzle.kind === 'equation-stepper' && visualState.kind === 'equation-stepper'}
              {@const visibleHistory = visualState.stepHistory.slice(-3)}
              <div
                class="stepper-stage"
                data-stepper-mode={visualState.visualMode}
                data-stepper-node={visualState.currentNodeId}
              >
                {#if (visualState.visualMode === 'pan-balance' || visualState.visualMode === 'linked-pan') && visualState.kinematics && visualState.leftPanLayout && visualState.rightPanLayout}
                  <div class="stepper-upper">
                    <div class="balance-svg-wrap">
                      <PanBalanceSvg
                        kinematics={visualState.kinematics}
                        leftPanLayout={visualState.leftPanLayout}
                        rightPanLayout={visualState.rightPanLayout}
                        ghost={activeScaleGhost}
                        animKey={scaleGhostKey}
                      />
                    </div>
                  </div>
                {/if}

                <div class="eq-tape" aria-label="Equation steps" data-eq-tape="true">
                  {#each visibleHistory as entry, hIdx (`${entry.nodeId}-${hIdx}`)}
                    {@render eqTapeRow(entry.equationKey, entry.opTag, 'past', 'sm', null)}
                  {/each}
                  {@render eqTapeRow(
                    visualState.currentEquationKey,
                    null,
                    visualState.isSolvedNode ? 'solved' : 'active',
                    'lg',
                    visualState.isSolvedNode ? null : visualState.armedPreviewText,
                  )}
                </div>

                {#if visualState.showSubstitutionProof && visualState.substitutionKey}
                  <div class="sub-check-bar" data-substitution-check="true">
                    <span>Substitution check:</span>
                    <MathExpression
                      exprKey={visualState.substitutionKey}
                      {renderedMathMap}
                      size="sm"
                    />
                  </div>
                {/if}
              </div>
            {:else}
              <div class="stage-fallback">
                <p class="claim-context">
                  Interactive stage for this puzzle format is coming soon.
                </p>
              </div>
            {/if}
          </div>
        </div>

        <div class="stage-controls">
          {#if isIntro && visualState.kind === 'intro'}
            {@const intro = visualState.intro}
            {#if intro.variant === 'rule-machine'}
              <button
                type="button"
                id="{safePrefix}-intro-demo-btn"
                class="kc-btn kc-btn--quiet {visualState.demoActive
                  ? 'kc-btn--selected'
                  : 'kc-btn--outline'}"
                aria-pressed={visualState.demoActive}
                onclick={handleToggleIntroDemo}
              >
                {visualState.demoActive ? intro.toggleLabels[1] : intro.toggleLabels[0]}
              </button>
            {:else if intro.variant === 'balance-scale'}
              <button
                type="button"
                id="{safePrefix}-intro-demo-btn"
                class="kc-btn kc-btn--quiet {visualState.demoActive
                  ? 'kc-btn--selected'
                  : 'kc-btn--outline'}"
                aria-pressed={visualState.demoActive}
                onclick={handleToggleIntroDemo}
              >
                {visualState.demoActive ? intro.resetLabel : intro.previewLabel}
              </button>
            {/if}
            <p class="intro-caption">{intro.caption}</p>
          {:else if isRuleMachinePuzzle && (visualState.kind === 'rule-machine-eval' || visualState.kind === 'rule-machine-probe' || visualState.kind === 'rule-machine-build' || visualState.kind === 'rule-machine-constrain')}
            <RuleMachineStage
              section="controls"
              idPrefix="{safePrefix}-rm"
              puzzle={currentPuzzle as Extract<
                typeof currentPuzzle,
                {
                  readonly kind:
                    | 'rule-machine-eval'
                    | 'rule-machine-probe'
                    | 'rule-machine-build'
                    | 'rule-machine-constrain';
                }
              >}
              {visualState}
              {renderedMathMap}
              locked={lessonState.phase !== 'active'}
              feedbackOutcome={lessonState.feedback?.outcome ?? null}
              selectedChoice={lessonState.selectedChoice}
              {canSubmit}
              {commitAnimKey}
              {probePulseKey}
              onSelectChoice={handleSelectChoice}
              onProbeInput={handleProbeInput}
              onAdjustTile={handleAdjustTile}
              onSelectCoeff={handleSelectCoeff}
              onSelectConst={handleSelectConst}
              onResetPuzzle={handleResetPuzzle}
              onSubmitAnswer={handleSubmit}
            />
          {:else if currentPuzzle.kind === 'broken-claim' && visualState.kind === 'broken-claim'}
            <div class="choices-grid choices-grid--2" role="radiogroup" aria-label="Answer choices">
              {#each currentPuzzle.choices as choice, idx (choice.value)}
                {@const isSelected = lessonState.selectedChoice === choice.value}
                <button
                  type="button"
                  id="{safePrefix}-choice-{idx}"
                  class="kc-btn choice-btn {getChoiceVariantClass(
                    choice,
                    currentPuzzle.correctValue,
                    visualState.revealProof,
                  )}"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={lessonState.phase !== 'active'}
                  data-choice-value={choice.value}
                  onclick={() => handleSelectChoice(choice.value)}
                  onkeydown={(event) => handleChoiceKeydown(event, idx, currentPuzzle.choices)}
                >
                  {#if choice.exprKey}
                    <MathExpression exprKey={choice.exprKey} {renderedMathMap} size="md" />
                  {:else}
                    {choice.label ?? choice.value}
                  {/if}
                </button>
              {/each}
            </div>
          {:else if currentPuzzle.kind === 'tile-canvas-choice' && visualState.kind === 'tile-canvas-choice'}
            <div class="choices-grid choices-grid--3" role="radiogroup" aria-label="Answer choices">
              {#each currentPuzzle.choices as choice, idx (choice.value)}
                {@const isSelected = lessonState.selectedChoice === choice.value}
                <button
                  type="button"
                  id="{safePrefix}-choice-{idx}"
                  class="kc-btn choice-btn {getChoiceVariantClass(
                    choice,
                    currentPuzzle.correctValue,
                    visualState.revealProof,
                  )}"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={lessonState.phase !== 'active'}
                  data-choice-value={choice.value}
                  onclick={() => handleSelectChoice(choice.value)}
                  onkeydown={(event) => handleChoiceKeydown(event, idx, currentPuzzle.choices)}
                >
                  {#if choice.exprKey}
                    <MathExpression exprKey={choice.exprKey} {renderedMathMap} size="md" />
                  {:else}
                    {choice.label ?? choice.value}
                  {/if}
                </button>
              {/each}
            </div>
          {:else if currentPuzzle.kind === 'area-canvas' && visualState.kind === 'area-canvas'}
            <AreaDistributeStage
              section="controls"
              idPrefix="{safePrefix}-area"
              puzzle={currentPuzzle}
              {visualState}
              {renderedMathMap}
              locked={lessonState.phase !== 'active'}
              feedbackOutcome={lessonState.feedback?.outcome ?? null}
              {canSubmit}
              {commitAnimKey}
              onSelectRegion={handleSetAreaRegion}
              onSelectChoice={handleSelectAreaChoice}
              onSubmitAnswer={handleSubmit}
            />
          {:else if currentPuzzle.kind === 'tile-canvas-build' && visualState.kind === 'tile-canvas-build'}
            <div class="build-controls-row">
              <div class="landscape-target-chip">
                <MathExpression exprKey={currentPuzzle.sourceExprKey} {renderedMathMap} size="sm" />
              </div>
              <button
                type="button"
                id="{safePrefix}-tile-reset"
                class="kc-btn kc-btn--outline kc-btn--quiet"
                disabled={lessonState.phase !== 'active' ||
                  (visualState.xCount === 0 &&
                    visualState.oneCount === 0 &&
                    !visualState.zeroPairCancelled)}
                onclick={handleResetPuzzle}
              >
                Start Over
              </button>
            </div>
          {:else if currentPuzzle.kind === 'balance-predict' && visualState.kind === 'balance-predict'}
            {@const gridClass =
              currentPuzzle.choices.length === 4
                ? 'choices-grid--4'
                : currentPuzzle.choices.length === 3
                  ? 'choices-grid--3'
                  : 'choices-grid--2'}
            <div class="choices-grid {gridClass}" role="radiogroup" aria-label="Answer choices">
              {#each currentPuzzle.choices as choice, idx (choice.value)}
                {@const isSelected = lessonState.selectedChoice === choice.value}
                <button
                  type="button"
                  id="{safePrefix}-choice-{idx}"
                  class="kc-btn choice-btn {getChoiceVariantClass(
                    choice,
                    currentPuzzle.correctValue,
                    visualState.revealProof,
                  )}"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={lessonState.phase !== 'active'}
                  data-choice-value={choice.value}
                  onclick={() => handleSelectChoice(choice.value)}
                  onkeydown={(event) => handleChoiceKeydown(event, idx, currentPuzzle.choices)}
                >
                  {#if choice.exprKey}
                    <MathExpression exprKey={choice.exprKey} {renderedMathMap} size="md" />
                  {:else}
                    {choice.label ?? choice.value}
                  {/if}
                </button>
              {/each}
            </div>
          {:else if currentPuzzle.kind === 'equation-stepper' && visualState.kind === 'equation-stepper'}
            {@const activeNode = currentPuzzle.nodes[visualState.currentNodeId]}
            {@const showStepReset =
              visualState.stepHistory.length > 0 &&
              !visualState.isSolvedNode &&
              lessonState.phase === 'active'}
            <div class="stepper-controls-head">
              <p
                class="helper-caption"
                class:is-hidden-locked={visualState.hideActiveHelperCaption}
                aria-hidden={visualState.hideActiveHelperCaption}
              >
                Pick the next balanced step
              </p>
              {#if showStepReset}
                <button
                  type="button"
                  id="{safePrefix}-stepper-reset"
                  class="kc-btn kc-btn--outline kc-btn--quiet stepper-reset-btn"
                  onclick={handleResetPuzzle}
                >
                  Start Over
                </button>
              {/if}
            </div>

            {#if activeNode && !visualState.isSolvedNode}
              <div
                class="step-actions-grid"
                class:step-actions-grid--4={activeNode.actions.length >= 4}
                role="group"
                aria-label="Equation step choices"
              >
                {#each activeNode.actions as act, idx (act.id)}
                  {@const isSelected = visualState.selectedActionId === act.id}
                  {@const stepVariant =
                    lessonState.phase !== 'active' && isRetryFeedback && isSelected
                      ? 'kc-btn--miss'
                      : isSelected
                        ? 'kc-btn--selected'
                        : 'kc-btn--outline'}
                  <button
                    type="button"
                    id="{safePrefix}-step-act-{idx}"
                    class="kc-btn step-btn {stepVariant}"
                    disabled={lessonState.phase !== 'active'}
                    aria-pressed={isSelected}
                    data-step-action={act.id}
                    data-step-armed={isSelected ? 'true' : 'false'}
                    onclick={() => handleSelectEquationStep(act.id)}
                    onkeydown={(event) => handleStepActionKeydown(event, idx, activeNode.actions)}
                  >
                    {act.label}
                  </button>
                {/each}
              </div>
            {/if}
          {:else if currentPuzzle.kind === 'multi-select-equiv' && visualState.kind === 'multi-select-equiv'}
            <p class="helper-caption is-hidden-locked" aria-hidden="true">Pick all that match</p>
          {/if}
        </div>
      </div>
    {/snippet}

    {#snippet footerDock()}
      <div
        class="action-dock"
        class:is-correct={isCorrectFeedback}
        class:is-miss={isFeedback && !isCorrectFeedback}
      >
        <div class="action-dock__inner">
          {#if isIntro && visualState.kind === 'intro'}
            <button
              type="button"
              id="{safePrefix}-dock-start"
              class="kc-btn kc-btn--primary dock-check-btn"
              onclick={handleStartPractice}
            >
              <span>{visualState.intro.startCtaLabel}</span>
              <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
            </button>
          {:else if lessonState.phase === 'active'}
            <button
              type="button"
              id="{safePrefix}-dock-check"
              class="kc-btn kc-btn--primary dock-check-btn"
              class:kc-btn--armed={currentPuzzle.kind === 'equation-stepper' && canSubmit}
              disabled={!canSubmit}
              onclick={handleSubmit}
            >
              {currentPuzzle.kind === 'equation-stepper' ? 'Apply Step' : 'Check'}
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
                    class="kc-btn kc-btn--outline kc-btn--quiet"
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

    {#snippet overlay()}
      {#if lessonState.exampleOpen && activeExample}
        <div class="example-scrim" role="presentation" onclick={handleCloseExample}></div>
        <div
          id="{safePrefix}-example-modal"
          class="example-modal"
          data-surface="study"
          data-example-format={activeExample.format}
          role="dialog"
          aria-modal="true"
          aria-labelledby="{safePrefix}-example-modal-title"
          tabindex="-1"
          onkeydown={handleModalKeydown}
        >
          <div class="example-modal__head">
            <div class="example-modal__title-wrap">
              <span class="example-modal__badge">Example</span>
              <h2 id="{safePrefix}-example-modal-title" class="example-modal__title">
                {activeExample.title}
              </h2>
            </div>
            <button
              type="button"
              id="{safePrefix}-example-close-btn"
              class="example-modal__close"
              aria-label="Close example"
              onclick={handleCloseExample}
            >
              <X size={18} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <div class="example-modal__demo">
            {#if activeExample.format === 'rule-machine'}
              <div class="example-demo-row">
                <span class="example-demo-chip">
                  <MathExpression exprKey="x=5" {renderedMathMap} size="sm" />
                </span>
                <ArrowRight size={15} aria-hidden="true" />
                <span class="example-demo-chip example-demo-chip--leaf">
                  <MathExpression exprKey="2x+3" {renderedMathMap} size="sm" />
                </span>
                <ArrowRight size={15} aria-hidden="true" />
                <span class="example-demo-chip example-demo-chip--sky">13</span>
              </div>
              <div class="proof-pill proof-pill--leaf">
                <MathExpression exprKey="2(5)+3=13" {renderedMathMap} size="sm" />
              </div>
            {:else if activeExample.format === 'broken-claim'}
              <div class="example-demo-chip">Claim: Is x + 2 always odd?</div>
              <div class="example-demo-compare">
                <div class="example-demo-compare-row">
                  <MathExpression exprKey="x=1" {renderedMathMap} size="sm" />
                  <MathExpression exprKey="1+2=3" {renderedMathMap} size="sm" />
                  <span class="example-demo-chip example-demo-chip--leaf">Odd</span>
                </div>
                <div class="example-demo-compare-row example-demo-compare-row--counter">
                  <MathExpression exprKey="x=2" {renderedMathMap} size="sm" />
                  <MathExpression exprKey="2+2=4" {renderedMathMap} size="sm" />
                  <span class="example-demo-chip example-demo-chip--amber">
                    Even (breaks claim)
                  </span>
                </div>
              </div>
            {:else if activeExample.format === 'tile-builder'}
              <div class="example-demo-row">
                <span class="example-demo-chip">
                  <MathExpression exprKey="2x+1" {renderedMathMap} size="md" />
                </span>
                {#if activeExample.showZeroPairNote}
                  <span class="example-demo-chip example-demo-chip--amber">
                    +x and -x cancel to 0
                  </span>
                {/if}
              </div>
              <AlgebraTileCanvas
                mode="lanes"
                xCount={2}
                oneCount={1}
                xLaneLabel="x-bars (2)"
                oneLaneLabel="1-tiles (1)"
                compact={true}
              />
            {:else if activeExample.format === 'constraint-builder'}
              <div class="example-demo-row">
                <span class="example-demo-chip">
                  <MathExpression exprKey="x=3" {renderedMathMap} size="sm" />
                </span>
                <ArrowRight size={15} aria-hidden="true" />
                <span class="example-demo-chip example-demo-chip--leaf">
                  <MathExpression exprKey="2x+5" {renderedMathMap} size="sm" />
                </span>
                <ArrowRight size={15} aria-hidden="true" />
                <span class="example-demo-chip example-demo-chip--sky">Target 11</span>
              </div>
              <div class="proof-pill proof-pill--leaf">
                <MathExpression exprKey="2(3)+5=11" {renderedMathMap} size="sm" />
              </div>
            {:else if activeExample.format === 'multi-select-equiv'}
              <div class="example-demo-chip">
                <span>Pick all equal to</span>
                <MathExpression exprKey="2x" {renderedMathMap} size="sm" />
              </div>
              <div class="example-demo-ms-grid">
                <div class="example-demo-ms-card example-demo-ms-card--checked">
                  <MathExpression exprKey="x+x" {renderedMathMap} size="md" />
                  <span class="example-demo-sub">at x = 3: 6</span>
                  <span class="example-demo-ms-box" aria-hidden="true">
                    <Check size={12} strokeWidth={3} />
                  </span>
                </div>
                <div class="example-demo-ms-card">
                  <MathExpression exprKey="2+x" {renderedMathMap} size="md" />
                  <span class="example-demo-sub">at x = 3: 5</span>
                  <span class="example-demo-ms-box" aria-hidden="true"></span>
                </div>
              </div>
            {:else if activeExample.format === 'tile-simplify-choice'}
              <div class="example-demo-row">
                <AlgebraTileCanvas
                  mode="rack"
                  items={[{ kind: 'x-pos' }]}
                  compact={true}
                  centered={true}
                />
                <span class="example-demo-plus" aria-hidden="true">+</span>
                <AlgebraTileCanvas
                  mode="rack"
                  items={[{ kind: 'one-pos' }, { kind: 'one-pos' }]}
                  compact={true}
                  centered={true}
                />
                <span class="example-demo-plus" aria-hidden="true">+</span>
                <AlgebraTileCanvas
                  mode="rack"
                  items={[{ kind: 'x-pos' }]}
                  compact={true}
                  centered={true}
                />
              </div>
              <div class="example-demo-row">
                <span class="example-demo-chip example-demo-chip--leaf">
                  <MathExpression exprKey="2x" {renderedMathMap} size="sm" />
                </span>
                <span class="example-demo-plus" aria-hidden="true">+</span>
                <span class="example-demo-chip example-demo-chip--sky">
                  <MathExpression exprKey="2" {renderedMathMap} size="sm" />
                </span>
                <span class="proof-pill proof-pill--leaf">
                  <MathExpression exprKey="x+2+x=2x+2" {renderedMathMap} size="sm" />
                </span>
              </div>
            {:else if activeExample.format === 'area-distribute'}
              <div class="example-demo-area">
                <div class="example-demo-area-cell">
                  <svg
                    width="12"
                    height="12"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    stroke-linecap="round"
                    role="img"
                    aria-label="multiply"
                  >
                    <line x1="3" y1="3" x2="13" y2="13" />
                    <line x1="13" y1="3" x2="3" y2="13" />
                  </svg>
                </div>
                <div class="example-demo-area-cell example-demo-area-cell--leaf">
                  <MathExpression exprKey="x" {renderedMathMap} size="sm" />
                </div>
                <div class="example-demo-area-cell example-demo-area-cell--sky">
                  <MathExpression exprKey="+1" {renderedMathMap} size="sm" />
                </div>
                <div class="example-demo-area-cell">
                  <MathExpression exprKey="2" {renderedMathMap} size="sm" />
                </div>
                <div class="example-demo-area-cell example-demo-area-cell--leaf">
                  <MathExpression exprKey="2x" {renderedMathMap} size="sm" />
                </div>
                <div class="example-demo-area-cell example-demo-area-cell--sky">
                  {@render skyCellHatchSvg(`${safePrefix}-example-area-hatch`)}
                  <span class="intro-area-val">
                    <MathExpression exprKey="+2" {renderedMathMap} size="sm" />
                  </span>
                </div>
              </div>
              <div class="proof-pill proof-pill--leaf">
                <MathExpression exprKey="2(x+1)=2x+2" {renderedMathMap} size="sm" />
              </div>
            {:else if activeExample.format === 'balance-predict'}
              <div class="example-modal__scale">
                <PanBalanceSvg
                  leftSpec={{ kind: 'blocks', items: [4, 3] }}
                  rightSpec={{ kind: 'blocks', items: [6, 1] }}
                  clamped={false}
                  angleDeg={0}
                  compact={true}
                  instant={true}
                  ariaLabel="Example balance scale balanced level: left pan holds 4 and 3, right pan holds 6 and 1"
                />
              </div>
              <div class="example-demo-row">
                <span class="example-demo-chip">
                  <MathExpression exprKey="4+3=?+1" {renderedMathMap} size="sm" />
                </span>
                <span class="example-demo-chip">
                  <MathExpression exprKey="4+3=7" {renderedMathMap} size="sm" />
                </span>
                <span class="example-demo-chip example-demo-chip--leaf">=</span>
                <span class="example-demo-chip example-demo-chip--leaf">
                  <MathExpression exprKey="6+1=7" {renderedMathMap} size="sm" />
                </span>
              </div>
              <div class="proof-pill proof-pill--leaf">6 balances both sides at 7 = 7</div>
            {:else if activeExample.format === 'stepper-pan'}
              <div class="example-modal__scale">
                <PanBalanceSvg
                  leftSpec={{ kind: 'terms', x: 1, ones: 2 }}
                  rightSpec={{ kind: 'terms', x: 0, ones: 6 }}
                  clamped={false}
                  angleDeg={0}
                  compact={true}
                  instant={true}
                  ariaLabel="Example balance scale balanced level: left pan holds 1 x-bar and 2 ones, right pan holds 6 ones"
                />
              </div>
              <div class="example-demo-steps">
                <div class="example-demo-step-row">
                  <MathExpression exprKey="x+2=6" {renderedMathMap} size="md" />
                  <span class="eq-op-tag">- 2 both pans</span>
                </div>
                <div class="example-demo-step-row example-demo-step-row--solved">
                  <MathExpression exprKey="x=4" {renderedMathMap} size="md" />
                  <span class="proof-pill proof-pill--leaf">
                    <span>Check:</span>
                    <MathExpression exprKey="4+2=6" {renderedMathMap} size="sm" />
                  </span>
                </div>
              </div>
            {:else}
              <div class="example-demo-steps">
                <div class="example-demo-step-row">
                  <MathExpression exprKey="x-2=4" {renderedMathMap} size="md" />
                  <span class="eq-op-tag">+ 2 both sides</span>
                </div>
                <div class="example-demo-step-row example-demo-step-row--solved">
                  <MathExpression exprKey="x=6" {renderedMathMap} size="md" />
                  <span class="proof-pill proof-pill--leaf">
                    <span>Check:</span>
                    <MathExpression exprKey="6-2=4" {renderedMathMap} size="sm" />
                  </span>
                </div>
              </div>
              <div class="example-demo-row">
                <AlgebraTileCanvas
                  mode="rack"
                  items={[{ kind: 'one-neg' }, { kind: 'one-pos' }]}
                  compact={true}
                  centered={true}
                />
                <ArrowRight size={14} aria-hidden="true" />
                <span class="intro-zp-zero">0</span>
              </div>
            {/if}
          </div>

          <ul class="example-modal__bullets">
            {#each activeExample.bullets as bullet (bullet)}
              <li>
                <span class="example-modal__dot" aria-hidden="true"></span>
                <span>{bullet}</span>
              </li>
            {/each}
          </ul>

          <div class="example-modal__footer">
            <button
              type="button"
              id="{safePrefix}-example-back-btn"
              class="kc-btn kc-btn--primary example-modal__back-btn"
              onclick={handleCloseExample}
            >
              Back to Practice
            </button>
          </div>
        </div>
      {/if}
    {/snippet}
  </PracticeSessionChrome>
{/key}

<style>
  :global(.prealgebra-lesson) {
    --prealg-grid-hairline: rgba(23, 24, 28, 0.045);
    --prealg-scrim-bg: rgba(18, 20, 26, 0.38);
    --prealg-shadow-popover: 0 14px 36px rgba(18, 20, 26, 0.18), 0 2px 8px rgba(18, 20, 26, 0.08);
    --prealg-sky-cell-hatch: rgba(20, 138, 207, 0.24);
    --z-surface: 1;
    --z-manip: 10;
    --z-op: 20;
    --z-guide: 30;
    --z-badge: 40;
    --z-feedback: 50;
    --z-example-scrim: 95;
    --z-example-modal: 100;
    user-select: none;
  }

  :global([data-theme='dark']) :global(.prealgebra-lesson) {
    --prealg-grid-hairline: rgba(244, 244, 246, 0.045);
    --prealg-scrim-bg: rgba(0, 0, 0, 0.56);
    --prealg-shadow-popover: 0 18px 44px rgba(0, 0, 0, 0.58), 0 4px 12px rgba(0, 0, 0, 0.4);
    --prealg-sky-cell-hatch: rgba(100, 210, 255, 0.26);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) :global(.prealgebra-lesson) {
      --prealg-grid-hairline: rgba(244, 244, 246, 0.045);
      --prealg-scrim-bg: rgba(0, 0, 0, 0.56);
      --prealg-shadow-popover: 0 18px 44px rgba(0, 0, 0, 0.58), 0 4px 12px rgba(0, 0, 0, 0.4);
      --prealg-sky-cell-hatch: rgba(100, 210, 255, 0.26);
    }
  }

  .prompt-zone {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 6px;
    width: 100%;
  }

  .prompt-heading {
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 700;
    line-height: 1.24;
    color: var(--color-text);
    text-align: center;
    max-width: 58ch;
    margin: 0;
  }

  .prompt-heading:focus {
    outline: none;
  }

  .prompt-heading:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 4px;
    border-radius: 6px;
  }

  .intro-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 28px;
    padding: 3px 12px;
    border-radius: var(--radius-full);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.15;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .intro-caption {
    font-family: var(--font-sans);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.38;
    color: var(--color-text-secondary);
    text-align: center;
    max-width: 56ch;
    margin: 0;
  }

  /* Drafting-Grid Stage Well (760px max-width host, 24px architectural grid) */
  .stage-shell {
    position: relative;
    isolation: isolate;
    width: 100%;
    min-height: 396px;
    padding: 20px 26px 18px;
    background-color: var(--color-surface-subtle);
    background-image:
      linear-gradient(to right, var(--prealg-grid-hairline) 1px, transparent 1px),
      linear-gradient(to bottom, var(--prealg-grid-hairline) 1px, transparent 1px);
    background-size: 24px 24px;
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
    z-index: var(--z-surface);
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
    width: 100%;
    gap: 10px;
  }

  .stage-visual--has-topbar {
    justify-content: flex-start;
  }

  .stage-visual__body {
    flex: 1 1 auto;
    width: 100%;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }

  .stage-controls {
    position: relative;
    z-index: var(--z-badge);
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding-top: 12px;
    width: 100%;
  }

  .stage-fallback {
    text-align: center;
    padding: 24px 12px;
  }

  /* Stage Top Bar & Permanent Labeled See Example Pill */
  .stage-top-bar {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    flex-wrap: wrap;
    min-height: 44px;
    flex-shrink: 0;
    z-index: var(--z-badge);
  }

  .stage-transition-badge {
    margin-right: auto;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 30px;
    padding: 4px 12px;
    border-radius: 999px;
    background-color: var(--color-info-subtle);
    border: 1px solid var(--color-info-border);
    color: var(--color-info-fg);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.2;
  }

  .see-example-pill {
    min-height: 44px;
    min-width: 44px;
    padding: 0 14px 2px;
    border-radius: var(--radius-full);
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.15;
    color: var(--color-text);
    background-color: var(--color-btn-outline-bg);
    border: 1.5px solid var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
    white-space: nowrap;
    cursor: pointer;
    transition:
      transform 80ms ease,
      background-color 120ms ease,
      border-color 120ms ease,
      color 120ms ease;
  }

  .see-example-pill:hover {
    background-color: var(--color-btn-outline-hover);
    border-color: var(--color-brand-border);
  }

  .see-example-pill[aria-expanded='true'] {
    background-color: var(--color-btn-selected-bg);
    color: var(--color-btn-selected-fg);
    border-color: var(--color-btn-selected-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-selected-sheen),
      inset 0 -2px 0 var(--color-btn-selected-lip),
      var(--color-btn-selected-shadow);
  }

  .see-example-pill:active {
    transform: translateY(1px);
  }

  .see-example-pill:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 2px;
  }

  /* Visual Intro Card Layouts */
  .intro-machine-stage {
    width: 100%;
    max-width: 640px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .intro-chassis {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 14px 16px;
    border-radius: 16px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
  }

  .intro-pipeline {
    width: 100%;
    display: grid;
    grid-template-columns: 102px 1fr 164px 1fr 106px;
    align-items: center;
  }

  .intro-port {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    min-height: 68px;
    border-radius: 12px;
    background-color: var(--color-surface-subtle);
    border: 1.5px solid var(--color-border);
    padding: 6px 4px;
  }

  .intro-port--out {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
  }

  .intro-port-label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-muted);
    line-height: 1.1;
  }

  .intro-port-val {
    font-family: var(--font-display);
    font-size: 21px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--color-info-fg);
    line-height: 1.1;
  }

  .intro-chamber {
    min-height: 76px;
    border-radius: 14px;
    background-color: var(--color-success-subtle);
    border: 2px solid var(--color-brand-border);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 6px 8px;
  }

  .intro-conduit {
    position: relative;
    height: 6px;
    background-color: var(--color-border);
  }

  .intro-pulse {
    position: absolute;
    top: -4px;
    left: 0;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background-color: var(--color-brand);
    box-shadow: 0 0 0 3px var(--color-brand-subtle);
    opacity: 0;
    pointer-events: none;
  }

  .intro-pulse--left {
    animation: intro-pulse-left 220ms ease-out forwards;
  }

  .intro-pulse--right {
    animation: intro-pulse-right 340ms ease-out forwards;
  }

  @keyframes intro-pulse-left {
    0% {
      transform: translateX(0%);
      opacity: 1;
    }
    100% {
      transform: translateX(420%);
      opacity: 0;
    }
  }

  @keyframes intro-pulse-right {
    0%,
    42% {
      transform: translateX(0%);
      opacity: 0;
    }
    48% {
      transform: translateX(0%);
      opacity: 1;
    }
    100% {
      transform: translateX(420%);
      opacity: 0;
    }
  }

  .intro-tile-strip {
    width: 100%;
    padding-top: 10px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .intro-l2-grid {
    width: 100%;
    max-width: 620px;
    display: grid;
    grid-template-columns: 1.3fr 1fr;
    gap: 12px;
    align-items: stretch;
  }

  .intro-card-panel {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 9px;
    padding: 14px;
    border-radius: 16px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
    text-align: center;
  }

  .intro-panel-label {
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
  }

  .intro-area-mini {
    display: grid;
    grid-template-columns: 44px 1.25fr 1fr;
    grid-template-rows: 34px minmax(74px, auto);
    gap: 5px;
    width: 100%;
    max-width: 280px;
  }

  .intro-area-corner {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 15px;
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .intro-area-head {
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .intro-area-head--leaf {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }

  .intro-area-head--sky {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .intro-area-box {
    position: relative;
    overflow: hidden;
    border-radius: 10px;
    padding: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .intro-area-box--leaf {
    background-color: var(--color-success-subtle);
    border: 1.5px solid var(--manip-a-rim);
    color: var(--color-success-fg);
  }

  .intro-area-box--sky {
    background-color: var(--color-info-subtle);
    border: 1.5px solid var(--manip-b-rim);
    color: var(--color-info-fg);
  }

  .intro-area-val {
    position: relative;
    z-index: 2;
  }

  .cell-hatch-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
    z-index: 1;
  }

  .intro-zp-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    flex-wrap: wrap;
    padding: 8px 10px;
    border-radius: 12px;
    background-color: var(--color-warning-subtle);
    border: 1.5px dashed var(--color-warning-dot);
  }

  .intro-zp-zero {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 30px;
    height: 30px;
    padding: 0 8px;
    border-radius: 8px;
    background-color: var(--color-success-subtle);
    border: 1.5px solid var(--color-success-border);
    color: var(--color-success-fg);
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
  }

  .intro-l4-wrap {
    width: 100%;
    max-width: 580px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  /* Precision Pan Balance & Linked Equation Stepper */
  .balance-stage {
    width: 100%;
    max-width: 620px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  .balance-svg-wrap {
    width: 100%;
    max-width: 492px;
    position: relative;
    z-index: var(--z-manip);
    display: flex;
    justify-content: center;
  }

  .balance-pan-labels {
    width: 100%;
    max-width: 520px;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 10px;
    z-index: var(--z-badge);
  }

  .pan-readout {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 34px;
    padding: 4px 12px;
    border-radius: 10px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    font-family: var(--font-sans);
    font-size: 15px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--color-text);
    white-space: nowrap;
  }

  .pan-readout--amber {
    background-color: var(--color-miss-bg);
    border-color: var(--color-miss-border);
    color: var(--color-miss-fg);
  }

  .pan-readout--leaf {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }

  .stepper-stage {
    width: 100%;
    max-width: 620px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .stepper-upper {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  .eq-tape {
    width: 100%;
    max-width: 560px;
    padding: 9px 14px;
    border-radius: 14px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    display: flex;
    flex-direction: column;
    gap: 5px;
    position: relative;
    z-index: var(--z-guide);
  }

  .eq-row {
    display: grid;
    grid-template-columns: 1fr 24px 1fr;
    align-items: center;
    position: relative;
    min-height: 28px;
  }

  .eq-row--whole {
    grid-template-columns: 1fr auto 1fr;
    column-gap: 8px;
  }

  .eq-row--past {
    opacity: 0.72;
    font-size: 15px;
  }

  .eq-row--active {
    padding: 3px 6px;
    border-radius: 8px;
    background-color: var(--color-surface-subtle);
  }

  .eq-row--solved {
    padding: 4px 8px;
    border-radius: 10px;
    background-color: var(--color-success-subtle);
    border: 1px solid var(--color-success-border);
    color: var(--color-success-fg);
  }

  .eq-lhs {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    padding-right: 8px;
    min-width: 0;
  }

  .eq-sign {
    text-align: center;
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    color: inherit;
  }

  .eq-rhs {
    padding-left: 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    min-width: 0;
  }

  .eq-whole-center {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 0;
  }

  .eq-whole-aside {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    min-width: 0;
  }

  /* Reserved inline slot prevents vertical or horizontal layout shift when arming a step. */
  .eq-armed-slot {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    min-height: 24px;
    flex-shrink: 0;
  }

  .eq-armed-row-mobile {
    display: none;
    grid-column: 1 / -1;
    justify-content: center;
    min-height: 24px;
  }

  .eq-armed-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 1px 9px;
    border-radius: 999px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-border);
    color: var(--color-brand-subtle-fg);
    white-space: nowrap;
  }

  .eq-armed-chip.is-empty {
    visibility: hidden;
  }

  .sub-check-bar {
    width: 100%;
    max-width: 560px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    flex-wrap: wrap;
    padding: 7px 14px;
    border-radius: 12px;
    background-color: var(--color-success-subtle);
    border: 1.5px solid var(--color-success-border);
    color: var(--color-success-fg);
    font-size: 15px;
    font-weight: 700;
    z-index: var(--z-badge);
  }

  .stepper-controls-head {
    width: 100%;
    max-width: 580px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .step-actions-grid {
    display: grid;
    gap: 8px;
    width: 100%;
    max-width: 620px;
    grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  }

  .step-actions-grid--4 {
    grid-template-columns: repeat(2, 1fr);
    max-width: 580px;
  }

  .step-btn {
    min-height: 48px;
    padding: 6px 14px 8px;
    font-size: 15px;
    white-space: normal;
    text-align: center;
  }

  .example-modal__scale {
    width: 100%;
    display: flex;
    justify-content: center;
  }

  .intro-step-list {
    width: 100%;
    max-width: 440px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .intro-step-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 12px;
    border-radius: 10px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .intro-step-row--solved {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }

  .eq-op-tag {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-info-fg);
    background-color: var(--color-info-subtle);
    border: 1px solid var(--color-info-border);
    border-radius: 999px;
    padding: 1px 9px;
    white-space: nowrap;
  }

  /* Proof Pill */
  .proof-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 30px;
    padding: 4px 14px;
    border-radius: 999px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    background-color: var(--color-surface);
    color: var(--color-text);
    border: 1.5px solid var(--color-border);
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

  /* Broken Claim Stage */
  .claim-wrap {
    width: 100%;
    max-width: 600px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .claim-context {
    font-family: var(--font-sans);
    font-size: 16px;
    font-weight: 600;
    color: var(--color-text-secondary);
    text-align: center;
    line-height: 1.35;
    max-width: 52ch;
    margin: 0;
  }

  .compare-table {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .compare-row {
    display: grid;
    grid-template-columns: 78px 1fr 40px 1fr;
    align-items: center;
    gap: 10px;
    padding: 9px 12px;
    border-radius: 12px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .compare-row--counter {
    background-color: var(--color-miss-bg);
    border-color: var(--color-miss-border);
  }

  .compare-row--veiled {
    background-color: var(--color-surface-subtle);
    border-style: dashed;
  }

  .compare-x {
    font-weight: 700;
    color: var(--color-text);
  }

  .compare-cell {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .compare-cell-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 6px;
    font-size: 14px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  .compare-bar-track {
    width: 100%;
    height: 10px;
    border-radius: 999px;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    overflow: hidden;
  }

  .compare-bar-fill {
    height: 100%;
    border-radius: 999px;
  }

  .compare-bar-fill--leaf {
    background-color: var(--manip-a-bot);
  }

  .compare-bar-fill--sky {
    background-color: var(--manip-b-bot);
  }

  .compare-rel {
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    color: var(--color-text-secondary);
  }

  .claim-dual-cards {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  .claim-panel {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px 14px;
    border-radius: 14px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    text-align: center;
  }

  .claim-panel--leaf {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
  }

  .claim-panel--amber {
    background-color: var(--color-miss-bg);
    border-color: var(--color-miss-border);
  }

  .claim-panel-title {
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
  }

  /* Multi-Select Equivalence Stage (Rounded Square Checkboxes, Non-Spoiling Amber) */
  .helper-caption {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
    text-align: center;
    min-height: 20px;
    line-height: 1.3;
    margin: 0;
  }

  .helper-caption.is-hidden-locked {
    visibility: hidden;
  }

  .ms-wrap {
    width: 100%;
    max-width: 500px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .ms-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    width: 100%;
    max-width: 480px;
    margin: 0 auto;
  }

  .ms-card {
    position: relative;
    min-height: 76px;
    padding: 12px 18px;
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

  .ms-card.is-miss,
  .ms-card.is-miss:disabled {
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
    border-color: var(--color-miss-border);
    box-shadow:
      inset 0 -3px 0 var(--color-miss-lip),
      0 0 0 2px var(--color-miss-icon);
    opacity: 1;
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
    border-radius: 6px;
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

  .ms-proof-list {
    width: 100%;
    max-width: 620px;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .ms-proof-row {
    display: grid;
    grid-template-columns: 124px 1fr 94px;
    align-items: center;
    gap: 10px;
    padding: 7px 12px;
    border-radius: 12px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .ms-proof-row--match {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
  }

  .ms-proof-expr {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .ms-proof-badge {
    width: 20px;
    height: 20px;
    border-radius: 6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    color: var(--color-text-muted);
  }

  .ms-proof-badge--match {
    background-color: var(--color-brand);
    border-color: var(--color-brand-border);
    color: var(--color-brand-fg);
  }

  .ms-proof-val {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-align: right;
    color: var(--color-text-secondary);
  }

  .ms-proof-row--match .ms-proof-val {
    color: var(--color-success-fg);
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
    font-size: 16px;
    line-height: 1.18;
    border: 1.5px solid transparent;
    border-radius: 12px;
    padding: 0 18px 2px;
    min-height: 48px;
    min-width: 44px;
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
    opacity: 0.46;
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

  .kc-btn--armed {
    box-shadow:
      inset 0 1px 0 var(--color-btn-primary-sheen),
      inset 0 -2.5px 0 var(--color-btn-primary-lip),
      0 0 0 3px var(--color-brand-subtle-border),
      var(--color-btn-primary-shadow);
    animation: dock-armed-ring 1.6s ease-in-out infinite;
  }

  @keyframes dock-armed-ring {
    0%,
    100% {
      box-shadow:
        inset 0 1px 0 var(--color-btn-primary-sheen),
        inset 0 -2.5px 0 var(--color-btn-primary-lip),
        0 0 0 2.5px var(--color-brand-subtle-border),
        var(--color-btn-primary-shadow);
    }
    50% {
      box-shadow:
        inset 0 1px 0 var(--color-btn-primary-sheen),
        inset 0 -2.5px 0 var(--color-btn-primary-lip),
        0 0 0 4.5px var(--color-brand),
        var(--color-btn-primary-shadow);
    }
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

  .kc-btn--miss,
  .kc-btn--miss:disabled {
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
    border-color: var(--color-miss-border);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.14),
      inset 0 -2.5px 0 var(--color-miss-lip);
    opacity: 1;
  }

  .kc-btn--correct-lock,
  .kc-btn--correct-lock:disabled {
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    border-color: var(--color-success-border);
    box-shadow: inset 0 -2.5px 0 var(--color-brand-lip);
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

  .tile-workspace {
    width: 100%;
    max-width: 640px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .build-controls-row {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .landscape-target-chip {
    display: none;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 40px;
    padding: 4px 14px;
    border-radius: 12px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    color: var(--color-text);
  }

  .choices-grid {
    display: grid;
    gap: 10px;
    width: 100%;
  }

  .choices-grid--2 {
    grid-template-columns: repeat(2, 1fr);
    max-width: 560px;
  }

  .choices-grid--3 {
    grid-template-columns: repeat(3, 1fr);
    max-width: 580px;
  }

  .choices-grid--4 {
    grid-template-columns: repeat(4, 1fr);
    max-width: 560px;
  }

  .choice-btn {
    min-height: 52px;
    padding: 6px 14px 8px;
    font-size: 16px;
    white-space: normal;
    text-align: center;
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

  /* 22px desktop / 20px mobile gutter ensures the 30px burst ring never touches copy. */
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
    line-height: 1.34;
    color: var(--color-text);
  }

  .dock-actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
  }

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

  /* Worked Example Modal (Portal Overlay, 0px CLS) */
  .example-scrim {
    position: fixed;
    inset: 0;
    background-color: var(--prealg-scrim-bg);
    z-index: var(--z-example-scrim);
  }

  .example-modal {
    position: fixed;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: min(500px, calc(100vw - 24px));
    max-height: calc(100dvh - 24px);
    overflow-y: auto;
    padding: 18px 20px;
    border-radius: 20px;
    background-color: var(--color-surface);
    color: var(--color-text);
    border: 1.5px solid var(--color-border);
    box-shadow: var(--prealg-shadow-popover);
    z-index: var(--z-example-modal);
    display: flex;
    flex-direction: column;
    gap: 12px;
    text-align: left;
  }

  .example-modal__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .example-modal__title-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    min-width: 0;
  }

  .example-modal__badge {
    display: inline-flex;
    align-items: center;
    padding: 2px 10px;
    border-radius: var(--radius-full);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.2;
  }

  .example-modal__title {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    color: var(--color-text);
    line-height: 1.2;
    margin: 0;
  }

  .example-modal__close {
    width: 44px;
    height: 44px;
    margin: -6px -6px -6px 0;
    border-radius: 10px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-secondary);
    flex-shrink: 0;
    cursor: pointer;
  }

  .example-modal__close:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .example-modal__close:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 2px;
  }

  .example-modal__demo {
    padding: 12px 14px;
    border-radius: 14px;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 9px;
  }

  .example-demo-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
    width: 100%;
  }

  .example-demo-plus {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .example-demo-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 5px 11px;
    border-radius: 9px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text);
  }

  .example-demo-chip--leaf {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }

  .example-demo-chip--sky {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .example-demo-chip--amber {
    background-color: var(--color-miss-bg);
    border-color: var(--color-miss-border);
    color: var(--color-miss-fg);
  }

  .example-demo-compare {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .example-demo-compare-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 10px;
    border-radius: 10px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    font-size: 14px;
    font-weight: 700;
  }

  .example-demo-compare-row--counter {
    background-color: var(--color-miss-bg);
    border-color: var(--color-miss-border);
    color: var(--color-miss-fg);
  }

  .example-demo-ms-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    width: 100%;
    max-width: 340px;
  }

  .example-demo-ms-card {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 10px 12px;
    border-radius: 12px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .example-demo-ms-card--checked {
    background-color: var(--color-btn-selected-bg);
    border-color: var(--color-btn-selected-border);
    color: var(--color-btn-selected-fg);
  }

  .example-demo-ms-box {
    position: absolute;
    top: 7px;
    right: 7px;
    width: 20px;
    height: 20px;
    border-radius: 5px;
    border: 2px solid var(--color-btn-outline-border);
    background-color: var(--color-surface);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-brand-fg);
  }

  .example-demo-ms-card--checked .example-demo-ms-box {
    border-color: var(--color-brand-border);
    background-color: var(--color-brand);
  }

  .example-demo-sub {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-secondary);
  }

  .example-demo-area {
    display: grid;
    grid-template-columns: 38px 1.25fr 1fr;
    gap: 5px;
    width: 100%;
    max-width: 280px;
  }

  .example-demo-area-cell {
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 36px;
    padding: 4px 8px;
    border-radius: 8px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    font-size: 15px;
    font-weight: 700;
    color: var(--color-text);
  }

  .example-demo-area-cell--leaf {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }

  .example-demo-area-cell--sky {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .example-demo-steps {
    width: 100%;
    max-width: 360px;
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .example-demo-step-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 6px 10px;
    border-radius: 10px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .example-demo-step-row--solved {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }

  .example-modal__bullets {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 15px;
    font-weight: 500;
    line-height: 1.35;
    color: var(--color-text-secondary);
    margin: 0;
    padding: 0;
  }

  .example-modal__bullets li {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }

  .example-modal__dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background-color: var(--color-brand-dot);
    margin-top: 7px;
    flex-shrink: 0;
  }

  .example-modal__footer {
    display: flex;
    justify-content: flex-end;
    padding-top: 2px;
  }

  .example-modal__back-btn {
    min-height: 46px;
    padding: 0 18px 2px;
    font-size: 15px;
  }

  /* Mobile Portrait (390x844) */
  @media (max-width: 640px) {
    .prompt-heading {
      font-size: 19px;
      line-height: 1.22;
    }

    .intro-caption {
      font-size: 14px;
      line-height: 1.28;
    }

    .stage-shell {
      flex: 1 1 auto;
      min-height: 0;
      padding: 10px 12px 12px;
      border-radius: 18px;
    }

    .stage-controls {
      padding-top: 8px;
      gap: 8px;
    }

    .intro-chassis {
      padding: 10px;
      gap: 8px;
    }

    .intro-pipeline {
      grid-template-columns: 74px 1fr 122px 1fr 76px;
    }

    .intro-l2-grid {
      grid-template-columns: 1fr;
      gap: 8px;
    }

    .intro-card-panel {
      padding: 10px 12px;
      gap: 7px;
    }

    .claim-context {
      font-size: 14px;
      line-height: 1.25;
    }

    .compare-row {
      grid-template-columns: 64px 1fr 30px 1fr;
      gap: 6px;
      padding: 7px 9px;
    }

    .claim-dual-cards {
      gap: 8px;
    }

    .claim-panel {
      padding: 8px;
      gap: 5px;
    }

    .claim-panel :global(.alg-tile--x-pos),
    .claim-panel :global(.alg-tile--x-neg) {
      width: 56px;
      height: 24px;
      font-size: 14px;
    }

    .claim-panel :global(.alg-tile--one-pos),
    .claim-panel :global(.alg-tile--one-neg) {
      width: 24px;
      height: 24px;
      font-size: 14px;
    }

    .claim-panel :global(.tile-rack) {
      gap: 4px;
      min-height: 0;
    }

    .choices-grid--2 {
      grid-template-columns: 1fr;
      max-width: 100%;
      gap: 8px;
    }

    .choices-grid--3 {
      grid-template-columns: repeat(3, 1fr);
      max-width: 100%;
      gap: 7px;
    }

    .choices-grid--4 {
      grid-template-columns: repeat(2, 1fr);
      max-width: 100%;
      gap: 7px;
    }

    .balance-pan-labels {
      grid-template-columns: 1fr 1fr;
      gap: 6px;
    }

    .balance-pan-labels > .proof-pill {
      grid-column: 1 / -1;
      order: -1;
      justify-self: center;
    }

    .eq-row--active {
      row-gap: 4px;
    }

    .eq-armed-slot--desktop {
      display: none;
    }

    .eq-armed-row-mobile {
      display: flex;
    }

    .step-actions-grid,
    .step-actions-grid--4 {
      grid-template-columns: 1fr;
      gap: 6px;
    }

    .step-btn {
      min-height: 44px;
      padding: 4px 12px 5px;
    }

    .ms-proof-list {
      gap: 5px;
    }

    .ms-proof-row {
      grid-template-columns: 1fr auto;
      gap: 4px 8px;
      padding: 6px 9px;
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
      gap: 8px;
    }

    .dock-feedback-copy {
      gap: 20px;
    }

    .dock-title {
      font-size: 16px;
    }

    .dock-body {
      font-size: 14px;
      line-height: 1.26;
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
    .prompt-zone {
      align-items: flex-start;
      text-align: left;
    }

    .prompt-zone--intro {
      flex-direction: row;
      align-items: center;
      justify-content: flex-start;
      gap: 8px;
    }

    .prompt-heading {
      font-size: 16.5px;
      line-height: 1.15;
      text-align: left;
    }

    .intro-caption {
      font-size: 14px;
      line-height: 1.25;
    }

    .stage-shell {
      display: contents;
      background-image: none;
      border: none;
    }

    .stage-visual {
      grid-area: visual;
      height: 100%;
      min-height: 0;
      padding: 6px 10px;
      background-color: var(--color-surface-subtle);
      background-image:
        linear-gradient(to right, var(--prealg-grid-hairline) 1px, transparent 1px),
        linear-gradient(to bottom, var(--prealg-grid-hairline) 1px, transparent 1px);
      background-size: 24px 24px;
      border: 1px solid var(--color-border);
      border-radius: 16px;
      overflow: hidden;
      gap: 4px;
    }

    .stage-controls {
      grid-area: controls;
      padding: 0;
      height: 100%;
      min-height: 0;
      justify-content: center;
      gap: 5px;
    }

    .stage-top-bar {
      min-height: 40px;
    }

    .see-example-pill {
      min-height: 40px;
      padding: 0 12px 1px;
    }

    .intro-chassis {
      padding: 8px 10px;
      gap: 6px;
    }

    .intro-pipeline {
      grid-template-columns: 78px 1fr 142px 1fr 82px;
    }

    .intro-port {
      min-height: 58px;
      padding: 4px;
    }

    .intro-chamber {
      min-height: 64px;
      padding: 4px 6px;
    }

    .intro-tile-strip {
      padding-top: 6px;
      gap: 6px;
    }

    .intro-l2-grid {
      grid-template-columns: 1.12fr 1fr;
      gap: 8px;
    }

    .intro-card-panel {
      padding: 8px;
      gap: 6px;
    }

    .intro-area-mini {
      grid-template-columns: 36px 1.25fr 1fr;
      grid-template-rows: 30px minmax(64px, auto);
      gap: 4px;
    }

    .intro-zp-badge {
      flex-wrap: nowrap;
      gap: 5px;
      padding: 6px 8px;
    }

    .intro-zp-badge :global(.alg-tile--x-pos),
    .intro-zp-badge :global(.alg-tile--x-neg) {
      width: 52px;
      height: 24px;
      font-size: 14px;
    }

    .tile-workspace {
      gap: 5px;
    }

    .landscape-target-chip {
      display: inline-flex;
    }

    .claim-wrap {
      gap: 4px;
    }

    .claim-dual-cards {
      gap: 8px;
    }

    .claim-panel {
      padding: 6px 8px;
      gap: 4px;
    }

    .claim-panel :global(.tile-rack) {
      gap: 3px;
      min-height: 0;
    }

    .claim-panel :global(.alg-tile--x-pos),
    .claim-panel :global(.alg-tile--x-neg) {
      width: 52px;
      height: 22px;
      font-size: 14px;
    }

    .claim-panel :global(.alg-tile--one-pos),
    .claim-panel :global(.alg-tile--one-neg) {
      width: 22px;
      height: 22px;
      font-size: 14px;
    }

    .claim-context {
      font-size: 14px;
      line-height: 1.2;
    }

    .compare-row {
      grid-template-columns: 66px 1fr 32px 1fr;
      gap: 6px;
      padding: 5px 10px;
    }

    .choices-grid--2 {
      grid-template-columns: 1fr;
      max-width: 100%;
      gap: 6px;
    }

    .choices-grid--3 {
      grid-template-columns: repeat(3, 1fr);
      max-width: 100%;
      gap: 6px;
    }

    .choices-grid--4 {
      grid-template-columns: repeat(2, 1fr);
      max-width: 100%;
      gap: 6px;
    }

    .balance-stage {
      gap: 4px;
    }

    /* Keep scale wide enough in landscape so 440x206 SVG labels stay >= 14px with zero overflow. */
    .balance-svg-wrap {
      max-width: 336px;
    }

    .stepper-stage {
      gap: 4px;
    }

    .stepper-stage .balance-svg-wrap {
      max-width: 326px;
    }

    .balance-pan-labels {
      gap: 6px;
    }

    .pan-readout {
      min-height: 28px;
      padding: 2px 8px;
      font-size: 14px;
    }

    .eq-tape {
      padding: 4px 10px;
      gap: 2px;
    }

    .eq-row {
      min-height: 23px;
    }

    .sub-check-bar {
      padding: 3px 10px;
      gap: 6px;
      font-size: 14px;
    }

    .step-actions-grid,
    .step-actions-grid--4 {
      grid-template-columns: 1fr;
      gap: 5px;
    }

    .step-btn {
      min-height: 44px;
      padding: 4px 10px 5px;
      font-size: 14px;
      line-height: 1.15;
    }

    .choice-btn {
      min-height: 44px;
      padding: 4px 10px 5px;
      font-size: 15px;
    }

    .ms-grid {
      gap: 8px;
      max-width: 420px;
    }

    .ms-card {
      min-height: 62px;
      padding: 8px 12px;
    }

    .ms-proof-list {
      gap: 4px;
    }

    .ms-proof-row {
      grid-template-columns: 108px 1fr 78px;
      gap: 5px;
      padding: 3px 8px;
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

    .dock-title {
      font-size: 15px;
      line-height: 1.14;
    }

    .dock-body {
      font-size: 14px;
      line-height: 1.16;
    }

    .dock-actions {
      width: 100%;
      flex-shrink: 0;
    }

    .dock-actions .kc-btn {
      flex: 1 1 0;
      min-height: 44px;
      padding: 0 10px 2px;
      font-size: 15px;
    }

    .example-modal {
      padding: 12px 16px;
      gap: 8px;
      border-radius: 16px;
    }

    .example-modal__demo {
      padding: 8px 10px;
      gap: 6px;
    }
  }

  /* Reduced Motion Parity */
  @media (prefers-reduced-motion: reduce) {
    .kc-btn,
    .see-example-pill,
    .ms-card,
    .action-dock {
      transition: none;
    }

    .kc-btn:active:not(:disabled),
    .see-example-pill:active,
    .ms-card:active:not(:disabled) {
      transform: none;
    }

    .intro-pulse,
    .dock-vfx-anchor,
    .dock-vfx-ring,
    .dock-vfx-pip {
      display: none;
      animation: none;
    }

    .kc-btn--armed {
      animation: none;
    }
  }
</style>
