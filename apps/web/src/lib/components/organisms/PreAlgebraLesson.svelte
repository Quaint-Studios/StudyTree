<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { ArrowRight, Check, Info, X } from '@lucide/svelte';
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
    type PreAlgebraChoiceOption,
    type PreAlgebraLessonSpec,
    type PreAlgebraMsg,
    type PreAlgebraState,
    type ScaleGhostSpec,
  } from '#lib/domain/exercises/prealgebra/index.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import MathExpression from '#lib/components/atoms/MathExpression.svelte';
  import AlgebraTileCanvas, {
    type AlgebraTileDisplayItem,
  } from '#lib/components/molecules/AlgebraTileCanvas.svelte';
  import AreaDistributeStage from '#lib/components/molecules/AreaDistributeStage.svelte';
  import EquationStepperStage from '#lib/components/molecules/EquationStepperStage.svelte';
  import LessonFeedbackCard from '#lib/components/molecules/LessonFeedbackCard.svelte';
  import PanBalanceSvg from '#lib/components/molecules/PanBalanceSvg.svelte';
  import RuleMachineStage from '#lib/components/molecules/RuleMachineStage.svelte';
  import PracticeSessionChrome, {
    type PracticeCompletionState,
    type PracticeNextLessonLink,
    type PracticeUnifiedPromptState,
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

  type ButtonVariant = 'primary' | 'outline' | 'selected' | 'miss' | 'ghost' | 'danger-outline';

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
  let examplePulseKey = $state(0);
  let activeScaleGhost = $state<ScaleGhostSpec | null>(null);
  let scaleGhostKey = $state(0);
  let stepAnimKey = $state(0);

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
  const isExample = $derived(lessonState.phase === 'example' && visualState.kind === 'example');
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

  const progressCurrent = $derived(
    isComplete ? lessonState.spec.puzzles.length : lessonState.puzzleIndex + 1,
  );
  const progressTotal = $derived(lessonState.spec.puzzles.length);
  const progressAnimateSheen = $derived(
    isCorrectFeedback || (isComplete && lessonState.completionTier === 'strong'),
  );

  const effectiveNextLesson = $derived(
    lessonState.spec.isCourseFinale === true ? null : nextLesson,
  );

  const chromeUnifiedPrompt = $derived.by<PracticeUnifiedPromptState | null>(() => {
    if (isComplete) {
      return null;
    }
    if (isExample && visualState.kind === 'example') {
      const isMidPuzzle = visualState.origin === 'mid-puzzle';
      const caption =
        visualState.step === 1 ? visualState.copy.step1Caption : visualState.copy.step2Caption;
      return {
        text: caption,
        headingId: `${safePrefix}-prompt-heading`,
        isExample: true,
        exampleBadgeLabel: 'Example',
        actionLabel: isMidPuzzle ? 'Back to Practice' : 'Skip Example',
        actionId: `${safePrefix}-prompt-action-btn`,
        actionIcon: 'none',
        actionHidden: !isMidPuzzle && visualState.step === 2,
        onAction: isMidPuzzle ? handleCloseExample : handleSkipExample,
      };
    }
    return {
      text: currentPuzzle.prompt,
      headingId: `${safePrefix}-prompt-heading`,
      isExample: false,
      actionLabel: 'See Example',
      actionId: `${safePrefix}-prompt-action-btn`,
      actionIcon: 'book',
      onAction: handleOpenExample,
    };
  });

  const dockMode = $derived<'example' | 'active' | 'feedback'>(
    isExample ? 'example' : lessonState.phase === 'active' ? 'active' : 'feedback',
  );

  const examplePrimaryLabel = $derived.by(() => {
    if (visualState.kind !== 'example') {
      return 'Start Practice';
    }
    if (visualState.step === 1) {
      return visualState.copy.step1CtaLabel;
    }
    return visualState.origin === 'mid-puzzle' ? 'Back to Practice' : 'Start Practice';
  });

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
      msg.type === 'SkipExample' ||
      msg.type === 'CloseExample' ||
      msg.type === 'StepBackExample' ||
      msg.type === 'OpenExample' ||
      msg.type === 'RetryPuzzle' ||
      msg.type === 'AdvancePuzzle' ||
      msg.type === 'ResetPuzzle' ||
      msg.type === 'RestartLesson'
    ) {
      activeScaleGhost = null;
      scaleGhostKey = 0;
      stepAnimKey = 0;
    }

    if (msg.type === 'AdvanceExampleStep') {
      if (nextState.phase === 'example' && nextState.exampleStep === 2) {
        examplePulseKey += 1;
      } else {
        activeScaleGhost = null;
        scaleGhostKey = 0;
      }
    } else if (msg.type === 'SubmitAnswer' || msg.type === 'ApplyEquationStep') {
      commitAnimKey += 1;
      if (msg.type === 'ApplyEquationStep') {
        if (nextState.currentStepNodeId !== prevState.currentStepNodeId) {
          stepAnimKey += 1;
        }
        if (nextState.phase === 'feedback' && nextState.feedback?.outcome !== 'correct') {
          activeScaleGhost = null;
        }
      }
    } else if (msg.type === 'ProbeInput') {
      probePulseKey += 1;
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

  async function handleAdvanceExampleStep() {
    const wasStep2 = lessonState.phase === 'example' && lessonState.exampleStep === 2;
    const origin = lessonState.exampleOrigin;
    if (!dispatch({ type: 'AdvanceExampleStep' })) {
      return;
    }
    await tick();
    if (wasStep2) {
      if (origin === 'mid-puzzle') {
        focusElementById(`${safePrefix}-prompt-action-btn`);
      } else {
        focusElementById(`${safePrefix}-prompt-heading`);
      }
    }
  }

  function handleStepBackExample() {
    dispatch({ type: 'StepBackExample' });
  }

  async function handleSkipExample() {
    if (!dispatch({ type: 'SkipExample' })) {
      return;
    }
    await tick();
    focusElementById(`${safePrefix}-prompt-heading`);
  }

  async function handleOpenExample() {
    if (!dispatch({ type: 'OpenExample' })) {
      return;
    }
    await tick();
    focusElementById(`${safePrefix}-prompt-heading`);
  }

  async function handleCloseExample() {
    if (!dispatch({ type: 'CloseExample' })) {
      return;
    }
    await tick();
    focusElementById(`${safePrefix}-prompt-action-btn`);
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
    if (lessonState.phase === 'active' || lessonState.phase === 'example') {
      focusElementById(`${safePrefix}-prompt-heading`);
    }
  }

  async function handleRestart() {
    if (!dispatch({ type: 'RestartLesson' })) {
      return;
    }
    await tick();
    if (lessonState.phase === 'active' || lessonState.phase === 'example') {
      focusElementById(`${safePrefix}-prompt-heading`);
    }
  }

  function getChoiceButtonVariant(choice: PreAlgebraChoiceOption): ButtonVariant {
    const isSel = lessonState.selectedChoice === choice.value;
    if (lessonState.phase !== 'active') {
      if (!isCorrectFeedback && isSel) {
        return 'miss';
      }
      return 'outline';
    }
    return isSel ? 'selected' : 'outline';
  }

  function isChoiceCorrectLocked(
    choice: PreAlgebraChoiceOption,
    correctValue: string,
    revealProof: boolean,
  ): boolean {
    if (lessonState.phase === 'active') {
      return false;
    }
    const isSel = lessonState.selectedChoice === choice.value;
    return (isCorrectFeedback && isSel) || (revealProof && choice.value === correctValue);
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

    if (isExample && visualState.kind === 'example') {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (visualState.origin === 'mid-puzzle') {
          await handleCloseExample();
        } else {
          await handleSkipExample();
        }
        return;
      }
      if (event.key === 'Enter') {
        const activeControl = target?.closest(
          'a[href], button:not(:disabled)',
        ) as HTMLElement | null;
        if (!activeControl) {
          event.preventDefault();
          await handleAdvanceExampleStep();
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

{#snippet eqTapeRow(
  equationKey: string,
  opTag: string | null,
  rowVariant: 'past' | 'active' | 'solved',
  sizeVariant: 'sm' | 'md' | 'lg',
  armedTag: string | null = null,
)}
  {@const sides = splitEquationSides(equationKey)}
  {@const hasSplitMath =
    sides !== null &&
    hasRenderedMathKey(renderedMathMap, sides.lhs) &&
    hasRenderedMathKey(renderedMathMap, sides.rhs)}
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
        {:else if armedTag}
          <span class="eq-armed-tag">{armedTag}</span>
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
        {:else if armedTag}
          <span class="eq-armed-tag">{armedTag}</span>
        {/if}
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
    nextLesson={effectiveNextLesson}
    unifiedPrompt={chromeUnifiedPrompt}
    completion={chromeCompletion}
    class="prealgebra-lesson"
  >
    {#snippet stage()}
      <div
        class="stage-shell"
        class:stage-shell--example={isExample}
        data-phase={lessonState.phase}
        data-session-number={lessonState.sessionNumber}
        data-puzzle-id={currentPuzzle.id}
        data-puzzle-kind={currentPuzzle.kind}
        data-example-format={isExample && visualState.kind === 'example'
          ? visualState.format
          : undefined}
        data-example-key={isExample && visualState.kind === 'example'
          ? visualState.exampleKey
          : undefined}
        data-example-origin={isExample && visualState.kind === 'example'
          ? visualState.origin
          : undefined}
        data-example-step={isExample && visualState.kind === 'example'
          ? String(visualState.step)
          : undefined}
      >
        <div class="stage-visual">
          <div class="stage-visual__body">
            {#if isExample && visualState.kind === 'example'}
              {@const step = visualState.step}
              {#if visualState.format === 'rule-machine'}
                <div class="ex-machine-stage" data-example-stage="rule-machine">
                  <div class="ex-chassis">
                    <div class="ex-pipeline">
                      <div class="ex-port">
                        <span class="ex-port-label">Input</span>
                        <MathExpression exprKey="x=5" {renderedMathMap} size="md" />
                      </div>

                      <div class="ex-conduit" aria-hidden="true">
                        {#if step === 2 && examplePulseKey > 0}
                          {#key examplePulseKey}
                            <span class="ex-pulse ex-pulse--left"></span>
                          {/key}
                        {/if}
                      </div>

                      <div class="ex-chamber" class:ex-chamber--active={step === 2}>
                        <span class="ex-port-label">
                          Rule <MathExpression exprKey="2x+3" {renderedMathMap} size="sm" />
                        </span>
                        <MathExpression
                          exprKey={step === 1 ? '2(5)+3' : '2(5)+3=13'}
                          {renderedMathMap}
                          size="md"
                        />
                      </div>

                      <div class="ex-conduit" aria-hidden="true">
                        {#if step === 2 && examplePulseKey > 0}
                          {#key examplePulseKey}
                            <span class="ex-pulse ex-pulse--right"></span>
                          {/key}
                        {/if}
                      </div>

                      <div class="ex-port" class:ex-port--out={step === 2}>
                        <span class="ex-port-label">Output</span>
                        <span class="ex-port-val" data-example-output={step === 2 ? '13' : '?'}>
                          {step === 2 ? '13' : '?'}
                        </span>
                      </div>
                    </div>

                    <div class="ex-tile-strip">
                      {#if step === 1}
                        <span class="proof-pill">Multiply 2 and 5, then add 3</span>
                      {:else}
                        <AlgebraTileCanvas
                          mode="rack"
                          items={[
                            { kind: 'x-pos', label: 'x = 5', ariaLabel: 'x-bar equal to 5' },
                            { kind: 'x-pos', label: 'x = 5', ariaLabel: 'x-bar equal to 5' },
                            { kind: 'one-pos' },
                            { kind: 'one-pos' },
                            { kind: 'one-pos' },
                          ]}
                          compact={true}
                          centered={true}
                        />
                        <span class="proof-pill proof-pill--leaf">
                          <MathExpression exprKey="2(5)+3=13" {renderedMathMap} size="sm" />
                        </span>
                      {/if}
                    </div>
                  </div>
                </div>
              {:else if visualState.format === 'broken-claim'}
                <div class="claim-wrap" data-example-stage="broken-claim">
                  <p class="claim-context ex-claim-context">
                    <span>Claim: Is</span>
                    <MathExpression exprKey="x+2" {renderedMathMap} size="sm" />
                    <span>always odd?</span>
                  </p>
                  <div class="compare-table">
                    <div class="ex-claim-row">
                      <MathExpression exprKey="x=1" {renderedMathMap} size="sm" />
                      <MathExpression exprKey="1+2=3" {renderedMathMap} size="sm" />
                      <span class="proof-pill proof-pill--leaf">Odd</span>
                    </div>
                    {#if step === 1}
                      <div class="ex-claim-row ex-claim-row--veiled">
                        <MathExpression exprKey="x=2" {renderedMathMap} size="sm" />
                        <span class="ex-veiled-q">?</span>
                        <span class="proof-pill">Check another x</span>
                      </div>
                    {:else}
                      <div class="ex-claim-row ex-claim-row--counter">
                        <MathExpression exprKey="x=2" {renderedMathMap} size="sm" />
                        <MathExpression exprKey="2+2=4" {renderedMathMap} size="sm" />
                        <span class="proof-pill proof-pill--amber">Even (breaks claim)</span>
                      </div>
                    {/if}
                  </div>
                </div>
              {:else if visualState.format === 'tile-builder' && !visualState.showZeroPairNote}
                <div class="ex-tile-stage" data-example-stage="tile-builder">
                  <div class="ex-target-row">
                    <span class="proof-pill">
                      <span>Target:</span>
                      <MathExpression exprKey="2x+1" {renderedMathMap} size="md" />
                    </span>
                  </div>
                  <AlgebraTileCanvas
                    mode="lanes"
                    xCount={step === 2 ? 2 : 0}
                    oneCount={step === 2 ? 1 : 0}
                    xLaneLabel={step === 2 ? 'x-bars (2)' : 'x-bars (0)'}
                    oneLaneLabel={step === 2 ? '1-tiles (1)' : '1-tiles (0)'}
                  />
                </div>
              {:else if visualState.format === 'tile-builder' && visualState.showZeroPairNote}
                <div class="ex-tile-stage" data-example-stage="tile-builder-zero-pair">
                  <div class="ex-zp-strip" class:ex-zp-strip--done={step === 2}>
                    <MathExpression exprKey="3x-x+1" {renderedMathMap} size="md" />
                    <div class="ex-zp-pair">
                      <AlgebraTileCanvas
                        mode="rack"
                        items={[
                          { kind: 'x-pos', cancelled: step === 2 },
                          { kind: 'x-neg', cancelled: step === 2 },
                        ]}
                        compact={true}
                        centered={true}
                      />
                      <ArrowRight size={15} aria-hidden="true" />
                      <span class="ex-zp-zero">0</span>
                    </div>
                    <span
                      class="proof-pill {step === 2 ? 'proof-pill--leaf' : 'proof-pill--amber'}"
                    >
                      {step === 2 ? '+x and -x cancelled to 0' : '+x and -x cancel to 0'}
                    </span>
                  </div>
                  <AlgebraTileCanvas
                    mode="lanes"
                    xCount={step === 2 ? 2 : 0}
                    oneCount={step === 2 ? 1 : 0}
                    xLaneLabel={step === 2 ? 'x-bars (2)' : 'x-bars (0)'}
                    oneLaneLabel={step === 2 ? '1-tiles (1)' : '1-tiles (0)'}
                    compact={true}
                  />
                </div>
              {:else if visualState.format === 'constraint-builder'}
                <div class="ex-machine-stage" data-example-stage="constraint-builder">
                  <div class="ex-chassis">
                    <div class="ex-pipeline">
                      <div class="ex-port">
                        <span class="ex-port-label">Input</span>
                        <MathExpression exprKey="x=3" {renderedMathMap} size="md" />
                      </div>

                      <div class="ex-conduit" aria-hidden="true"></div>

                      <div class="ex-chamber" class:ex-chamber--active={step === 2}>
                        <span class="ex-port-label">Rule Plate</span>
                        {#if step === 1}
                          <span class="ex-plate-slots">[ ? ] x + [ ? ]</span>
                        {:else}
                          <MathExpression exprKey="2x+5" {renderedMathMap} size="md" />
                        {/if}
                      </div>

                      <div class="ex-conduit" aria-hidden="true"></div>

                      <div class="ex-port" class:ex-port--out={step === 2}>
                        <span class="ex-port-label">Target</span>
                        <span class="ex-port-val">11</span>
                      </div>
                    </div>

                    <div class="ex-tile-strip">
                      {#if step === 1}
                        <span class="proof-pill">Pick x groups and extra ones to hit 11</span>
                      {:else}
                        <span class="proof-pill proof-pill--leaf">
                          <MathExpression exprKey="2(3)+5=11" {renderedMathMap} size="sm" />
                        </span>
                      {/if}
                    </div>
                  </div>
                </div>
              {:else if visualState.format === 'multi-select-equiv'}
                <div class="ex-ms-stage" data-example-stage="multi-select-equiv">
                  <span class="proof-pill">
                    <span>Match</span>
                    <MathExpression exprKey="2x" {renderedMathMap} size="sm" />
                  </span>
                  {#if step === 1}
                    <div class="ms-grid">
                      <div
                        class="ex-ms-card ex-ms-card--selected"
                        data-example-choice-highlight="true"
                      >
                        <MathExpression exprKey="x+x" {renderedMathMap} size="lg" />
                        <span class="ex-ms-check ex-ms-check--checked" aria-hidden="true">
                          <Check size={14} strokeWidth={3} />
                        </span>
                      </div>
                      <div class="ex-ms-card">
                        <MathExpression exprKey="2+x" {renderedMathMap} size="lg" />
                        <span class="ex-ms-check" aria-hidden="true"></span>
                      </div>
                    </div>
                  {:else}
                    <div class="ms-proof-list">
                      <div class="ms-proof-row ms-proof-row--match">
                        <div class="ms-proof-expr">
                          <span class="ms-proof-badge ms-proof-badge--match" aria-hidden="true">
                            <Check size={13} strokeWidth={3} />
                          </span>
                          <MathExpression exprKey="x+x" {renderedMathMap} size="sm" />
                        </div>
                        <AlgebraTileCanvas
                          mode="rack"
                          items={[{ kind: 'x-pos' }, { kind: 'x-pos' }]}
                          compact={true}
                        />
                        <span class="ms-proof-val">at x=3: 6</span>
                      </div>
                      <div class="ms-proof-row ms-proof-row--nonmatch">
                        <div class="ms-proof-expr">
                          <span class="ms-proof-badge" aria-hidden="true">
                            <X size={13} strokeWidth={2.8} />
                          </span>
                          <MathExpression exprKey="2+x" {renderedMathMap} size="sm" />
                        </div>
                        <AlgebraTileCanvas
                          mode="rack"
                          items={[{ kind: 'x-pos' }, { kind: 'one-pos' }, { kind: 'one-pos' }]}
                          compact={true}
                        />
                        <span class="ms-proof-val">at x=3: 5</span>
                      </div>
                    </div>
                  {/if}
                </div>
              {:else if visualState.format === 'tile-simplify-choice'}
                <div class="tile-workspace" data-example-stage="tile-simplify-choice">
                  <AlgebraTileCanvas
                    mode="scattered-choice"
                    boardTitle="Algebra tile canvas"
                    sourceExprKey="x+2+x"
                    groupedExprKey="2x+2"
                    scatteredGroups={[
                      { kind: 'x-pos', count: 1 },
                      { kind: 'one-pos', count: 2 },
                      { kind: 'x-pos', count: 1 },
                    ]}
                    groupedX={2}
                    groupedOnes={2}
                    showGroupedLanes={step === 2}
                    {renderedMathMap}
                    commitAnimKey={step === 2 ? examplePulseKey : 0}
                  />
                </div>
              {:else if visualState.format === 'area-distribute'}
                <div class="ex-area-stage" data-example-stage="area-distribute">
                  <div class="proof-pill" class:proof-pill--leaf={step === 2}>
                    <MathExpression
                      exprKey={step === 1 ? '2(x+1)' : '2(x+1)=2x+2'}
                      {renderedMathMap}
                      size="md"
                    />
                  </div>
                  <div class="ex-area-grid">
                    <div class="ex-area-corner">
                      <svg
                        width="14"
                        height="14"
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
                    <div class="ex-area-head ex-area-head--leaf">
                      <MathExpression exprKey="x" {renderedMathMap} size="md" />
                    </div>
                    <div class="ex-area-head ex-area-head--sky">
                      <MathExpression exprKey="+1" {renderedMathMap} size="md" />
                    </div>
                    <div class="ex-area-head">
                      <MathExpression exprKey="2" {renderedMathMap} size="md" />
                    </div>
                    <div
                      class="ex-area-box"
                      class:ex-area-box--active={step === 1}
                      class:ex-area-box--leaf={step === 2}
                    >
                      {#if step === 1}
                        <span class="ex-area-q">?</span>
                      {:else}
                        <MathExpression exprKey="2x" {renderedMathMap} size="lg" />
                      {/if}
                    </div>
                    <div
                      class="ex-area-box"
                      class:ex-area-box--idle={step === 1}
                      class:ex-area-box--sky={step === 2}
                    >
                      {#if step === 2}
                        {@render skyCellHatchSvg(`${safePrefix}-ex-area-hatch`)}
                        <span class="ex-area-val">
                          <MathExpression exprKey="+2" {renderedMathMap} size="lg" />
                        </span>
                      {:else}
                        <span class="ex-area-q">?</span>
                      {/if}
                    </div>
                  </div>
                </div>
              {:else if visualState.format === 'balance-predict'}
                <div class="balance-stage" data-example-stage="balance-predict">
                  <div class="balance-svg-wrap">
                    <PanBalanceSvg
                      kinematics={visualState.kinematics ?? undefined}
                      leftPanLayout={visualState.leftPanLayout ?? undefined}
                      rightPanLayout={visualState.rightPanLayout ?? undefined}
                    />
                  </div>
                  <div class="balance-pan-labels">
                    <div class="pan-readout" class:pan-readout--leaf={step === 2}>
                      {#if step === 1}
                        4 + 3
                      {:else}
                        <MathExpression exprKey="4+3=7" {renderedMathMap} size="sm" />
                      {/if}
                    </div>
                    <div class="proof-pill" class:proof-pill--leaf={step === 2}>
                      <MathExpression
                        exprKey={step === 1 ? '4+3=?+1' : '4+3=6+1'}
                        {renderedMathMap}
                        size="sm"
                      />
                    </div>
                    <div class="pan-readout" class:pan-readout--leaf={step === 2}>
                      {#if step === 1}
                        ? + 1
                      {:else}
                        <MathExpression exprKey="6+1=7" {renderedMathMap} size="sm" />
                      {/if}
                    </div>
                  </div>
                </div>
              {:else if visualState.format === 'stepper-pan'}
                <div class="balance-stage" data-example-stage="stepper-pan">
                  <div class="balance-svg-wrap">
                    <PanBalanceSvg
                      kinematics={visualState.kinematics ?? undefined}
                      leftPanLayout={visualState.leftPanLayout ?? undefined}
                      rightPanLayout={visualState.rightPanLayout ?? undefined}
                      ghost={step === 2 ? activeScaleGhost : null}
                      animKey={step === 2 ? scaleGhostKey : 0}
                    />
                  </div>
                  <div
                    class="eq-tape"
                    aria-label="Example equation steps"
                    data-example-eq-tape="true"
                  >
                    {#if step === 1}
                      {@render eqTapeRow('x+2=6', null, 'active', 'lg', 'Selected: - 2 both pans')}
                    {:else}
                      {@render eqTapeRow('x+2=6', '- 2 both pans', 'past', 'sm')}
                      {@render eqTapeRow('x=4', null, 'solved', 'lg')}
                    {/if}
                  </div>
                  {#if step === 2}
                    <div class="sub-check-bar" data-example-check="true">
                      <span>Check:</span>
                      <MathExpression exprKey="4+2=6" {renderedMathMap} size="sm" />
                    </div>
                  {/if}
                </div>
              {:else}
                <div class="ex-signed-stage" data-example-stage="stepper-signed">
                  <div
                    class="ex-signed-rail"
                    role="region"
                    aria-label={step === 1
                      ? 'Example signed tiles: left side holds 1 positive x-bar and 2 negative 1-tiles, equals right side holding 4 positive 1-tiles'
                      : 'Example signed tiles: left side holds 1 positive x-bar with 2 zero-pairs cancelled, equals right side holding 6 positive 1-tiles'}
                    data-example-signed-preview="true"
                  >
                    <div class="ex-signed-side">
                      <span class="ex-signed-title">Left side</span>
                      <div class="ex-signed-rack">
                        {#if step === 1}
                          <AlgebraTileCanvas
                            mode="rack"
                            items={[{ kind: 'x-pos' }, { kind: 'one-neg' }, { kind: 'one-neg' }]}
                            compact={true}
                            centered={true}
                          />
                        {:else}
                          <AlgebraTileCanvas
                            mode="rack"
                            items={[{ kind: 'x-pos' }]}
                            compact={true}
                            centered={true}
                          />
                          <span class="proof-pill proof-pill--leaf">2 zero-pairs cancelled</span>
                        {/if}
                      </div>
                    </div>
                    <span class="ex-signed-eq" aria-hidden="true">=</span>
                    <div class="ex-signed-side">
                      <span class="ex-signed-title">Right side</span>
                      <div class="ex-signed-rack">
                        <AlgebraTileCanvas
                          mode="rack"
                          items={buildTileItems(0, step === 1 ? 4 : 6)}
                          compact={true}
                          centered={true}
                        />
                      </div>
                    </div>
                  </div>
                  <div
                    class="eq-tape"
                    aria-label="Example equation steps"
                    data-example-eq-tape="true"
                  >
                    {#if step === 1}
                      {@render eqTapeRow('x-2=4', null, 'active', 'lg', 'Selected: + 2 both sides')}
                    {:else}
                      {@render eqTapeRow('x-2=4', '+ 2 both sides', 'past', 'sm')}
                      {@render eqTapeRow('x=6', null, 'solved', 'lg')}
                    {/if}
                  </div>
                  {#if step === 2}
                    <div class="sub-check-bar" data-example-check="true">
                      <span>Check:</span>
                      <MathExpression exprKey="6-2=4" {renderedMathMap} size="sm" />
                    </div>
                  {/if}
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
                    <div class="claim-dual-cards" data-partial-division-state="pre-commit">
                      <div class="claim-panel">
                        <span class="claim-panel-title">Original equation</span>
                        <MathExpression
                          exprKey={currentPuzzle.equationKey}
                          {renderedMathMap}
                          size="lg"
                        />
                      </div>
                      <div class="claim-panel">
                        <span class="claim-panel-title">Priya's first step</span>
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
                    <div class="claim-dual-cards" data-partial-division-state="revealed">
                      <div
                        class="claim-panel claim-panel--leaf"
                        data-partial-division-proof="valid"
                      >
                        <span class="claim-panel-title">Divide every term by 2</span>
                        <MathExpression
                          exprKey={currentPuzzle.goodStepKey}
                          {renderedMathMap}
                          size="lg"
                        />
                        <AlgebraTileCanvas
                          mode="rack"
                          items={buildTileItems(1, 3)}
                          compact={true}
                          centered={true}
                        />
                        <div class="proof-pill proof-pill--leaf" data-counterexample-proof="valid">
                          <MathExpression
                            exprKey={currentPuzzle.goodCheckKey}
                            {renderedMathMap}
                            size="sm"
                          />
                        </div>
                      </div>
                      <div
                        class="claim-panel claim-panel--amber"
                        data-partial-division-proof="invalid"
                      >
                        <span class="claim-panel-title">Priya's claim fails check</span>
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
                        <div
                          class="proof-pill proof-pill--amber"
                          data-counterexample-proof="invalid"
                        >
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
              <EquationStepperStage
                section="visual"
                idPrefix="{safePrefix}-step"
                puzzle={currentPuzzle}
                {visualState}
                {renderedMathMap}
                locked={lessonState.phase !== 'active'}
                feedbackOutcome={lessonState.feedback?.outcome ?? null}
                {canSubmit}
                activeGhost={activeScaleGhost}
                {scaleGhostKey}
                {stepAnimKey}
                showTransitionBadge={true}
                onSelectAction={handleSelectEquationStep}
                onResetPuzzle={handleResetPuzzle}
                onApplyStep={handleSubmit}
              />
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
          {#if isExample && visualState.kind === 'example'}
            {@const step = visualState.step}
            {#if visualState.format === 'rule-machine'}
              <div class="ex-choice-row ex-choice-row--3" aria-hidden="true">
                <span class="ex-choice-chip">25</span>
                <span
                  class="ex-choice-chip"
                  class:ex-choice-chip--highlight={step === 2}
                  data-example-choice-highlight={step === 2 ? 'true' : undefined}
                >
                  13
                </span>
                <span class="ex-choice-chip">10</span>
              </div>
            {:else if visualState.format === 'broken-claim'}
              <div class="ex-choice-row ex-choice-row--2" aria-hidden="true">
                <span class="ex-choice-chip">Yes, always odd</span>
                <span
                  class="ex-choice-chip"
                  class:ex-choice-chip--highlight={step === 2}
                  data-example-choice-highlight={step === 2 ? 'true' : undefined}
                >
                  No, x = 2 breaks it
                </span>
              </div>
            {:else if visualState.format === 'tile-builder'}
              <div class="ex-readout-row">
                <span
                  class="ex-choice-chip"
                  class:ex-choice-chip--highlight={step === 2}
                  data-example-choice-highlight={step === 2 ? 'true' : undefined}
                >
                  <MathExpression exprKey={step === 1 ? '0' : '2x+1'} {renderedMathMap} size="md" />
                </span>
              </div>
            {:else if visualState.format === 'constraint-builder'}
              <div class="ex-constrain-controls" aria-hidden="true">
                <div class="ex-constrain-group">
                  <span class="ex-constrain-label">x groups</span>
                  <span class="ex-mini-chip">1</span>
                  <span
                    class="ex-mini-chip"
                    class:ex-choice-chip--highlight={step === 2}
                    data-example-choice-highlight={step === 2 ? 'true' : undefined}
                  >
                    2
                  </span>
                  <span class="ex-mini-chip">3</span>
                </div>
                <div class="ex-constrain-group">
                  <span class="ex-constrain-label">Extra ones</span>
                  <span class="ex-mini-chip">+2</span>
                  <span
                    class="ex-mini-chip"
                    class:ex-choice-chip--highlight={step === 2}
                    data-example-choice-highlight={step === 2 ? 'true' : undefined}
                  >
                    +5
                  </span>
                  <span class="ex-mini-chip">+8</span>
                </div>
              </div>
            {:else if visualState.format === 'multi-select-equiv'}
              {#if step === 1}
                <p class="helper-caption">Test a quick value like x = 3 to compare each card.</p>
              {:else}
                <div class="proof-pill proof-pill--leaf">
                  <MathExpression exprKey="2x" {renderedMathMap} size="sm" />
                  <span>at</span>
                  <MathExpression exprKey="x=3" {renderedMathMap} size="sm" />
                  <span>equals 6</span>
                </div>
              {/if}
            {:else if visualState.format === 'tile-simplify-choice'}
              <div class="ex-choice-row ex-choice-row--3" aria-hidden="true">
                <span
                  class="ex-choice-chip"
                  class:ex-choice-chip--highlight={step === 2}
                  data-example-choice-highlight={step === 2 ? 'true' : undefined}
                >
                  <MathExpression exprKey="2x+2" {renderedMathMap} size="md" />
                </span>
                <span class="ex-choice-chip">
                  <MathExpression exprKey="4x" {renderedMathMap} size="md" />
                </span>
                <span class="ex-choice-chip">
                  <MathExpression exprKey="x+3" {renderedMathMap} size="md" />
                </span>
              </div>
            {:else if visualState.format === 'area-distribute'}
              {#if step === 1}
                <p class="helper-caption">Outer factor 2 multiplies x and also multiplies +1.</p>
              {:else}
                <div class="ex-choice-row ex-choice-row--2" aria-hidden="true">
                  <span
                    class="ex-choice-chip ex-choice-chip--highlight"
                    data-example-choice-highlight="true"
                  >
                    <MathExpression exprKey="2x" {renderedMathMap} size="md" />
                  </span>
                  <span
                    class="ex-choice-chip ex-choice-chip--sky"
                    data-example-choice-highlight="true"
                  >
                    <MathExpression exprKey="+2" {renderedMathMap} size="md" />
                  </span>
                </div>
              {/if}
            {:else if visualState.format === 'balance-predict'}
              <div class="ex-choice-row ex-choice-row--3" aria-hidden="true">
                <span class="ex-choice-chip">7</span>
                <span
                  class="ex-choice-chip"
                  class:ex-choice-chip--highlight={step === 2}
                  data-example-choice-highlight={step === 2 ? 'true' : undefined}
                >
                  6
                </span>
                <span class="ex-choice-chip">8</span>
              </div>
            {:else if visualState.format === 'stepper-pan'}
              <div class="ex-readout-row" aria-hidden="true">
                <span
                  class="ex-choice-chip ex-choice-chip--highlight"
                  data-example-choice-highlight="true"
                >
                  Remove 2 from both pans
                </span>
              </div>
            {:else}
              <div class="ex-readout-row" aria-hidden="true">
                <span
                  class="ex-choice-chip ex-choice-chip--highlight"
                  data-example-choice-highlight="true"
                >
                  Add 2 to both sides
                </span>
              </div>
            {/if}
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
                {@const lockedCorrect = isChoiceCorrectLocked(
                  choice,
                  currentPuzzle.correctValue,
                  visualState.revealProof,
                )}
                <Button
                  variant={getChoiceButtonVariant(choice)}
                  size="lg"
                  id="{safePrefix}-choice-{idx}"
                  class="choice-btn {lockedCorrect ? 'choice-btn--correct-lock' : ''}"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={lessonState.phase !== 'active'}
                  data-choice-value={choice.value}
                  onclick={() => handleSelectChoice(choice.value)}
                  onkeydown={(event: KeyboardEvent) =>
                    handleChoiceKeydown(event, idx, currentPuzzle.choices)}
                >
                  {#if choice.exprKey}
                    <MathExpression exprKey={choice.exprKey} {renderedMathMap} size="md" />
                  {:else}
                    {choice.label ?? choice.value}
                  {/if}
                </Button>
              {/each}
            </div>
          {:else if currentPuzzle.kind === 'tile-canvas-choice' && visualState.kind === 'tile-canvas-choice'}
            <div class="choices-grid choices-grid--3" role="radiogroup" aria-label="Answer choices">
              {#each currentPuzzle.choices as choice, idx (choice.value)}
                {@const isSelected = lessonState.selectedChoice === choice.value}
                {@const lockedCorrect = isChoiceCorrectLocked(
                  choice,
                  currentPuzzle.correctValue,
                  visualState.revealProof,
                )}
                <Button
                  variant={getChoiceButtonVariant(choice)}
                  size="lg"
                  id="{safePrefix}-choice-{idx}"
                  class="choice-btn {lockedCorrect ? 'choice-btn--correct-lock' : ''}"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={lessonState.phase !== 'active'}
                  data-choice-value={choice.value}
                  onclick={() => handleSelectChoice(choice.value)}
                  onkeydown={(event: KeyboardEvent) =>
                    handleChoiceKeydown(event, idx, currentPuzzle.choices)}
                >
                  {#if choice.exprKey}
                    <MathExpression exprKey={choice.exprKey} {renderedMathMap} size="md" />
                  {:else}
                    {choice.label ?? choice.value}
                  {/if}
                </Button>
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
              <Button
                variant="outline"
                size="md"
                id="{safePrefix}-tile-reset"
                disabled={lessonState.phase !== 'active' ||
                  (visualState.xCount === 0 &&
                    visualState.oneCount === 0 &&
                    !visualState.zeroPairCancelled)}
                onclick={handleResetPuzzle}
              >
                Start Over
              </Button>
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
                {@const lockedCorrect = isChoiceCorrectLocked(
                  choice,
                  currentPuzzle.correctValue,
                  visualState.revealProof,
                )}
                <Button
                  variant={getChoiceButtonVariant(choice)}
                  size="lg"
                  id="{safePrefix}-choice-{idx}"
                  class="choice-btn {lockedCorrect ? 'choice-btn--correct-lock' : ''}"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={lessonState.phase !== 'active'}
                  data-choice-value={choice.value}
                  onclick={() => handleSelectChoice(choice.value)}
                  onkeydown={(event: KeyboardEvent) =>
                    handleChoiceKeydown(event, idx, currentPuzzle.choices)}
                >
                  {#if choice.exprKey}
                    <MathExpression exprKey={choice.exprKey} {renderedMathMap} size="md" />
                  {:else}
                    {choice.label ?? choice.value}
                  {/if}
                </Button>
              {/each}
            </div>
          {:else if currentPuzzle.kind === 'equation-stepper' && visualState.kind === 'equation-stepper'}
            <EquationStepperStage
              section="controls"
              idPrefix="{safePrefix}-step"
              puzzle={currentPuzzle}
              {visualState}
              {renderedMathMap}
              locked={lessonState.phase !== 'active'}
              feedbackOutcome={lessonState.feedback?.outcome ?? null}
              {canSubmit}
              activeGhost={activeScaleGhost}
              {scaleGhostKey}
              {stepAnimKey}
              showTransitionBadge={false}
              onSelectAction={handleSelectEquationStep}
              onResetPuzzle={handleResetPuzzle}
              onApplyStep={handleSubmit}
            />
          {:else if currentPuzzle.kind === 'multi-select-equiv' && visualState.kind === 'multi-select-equiv'}
            <p class="helper-caption is-hidden-locked" aria-hidden="true">Pick all that match</p>
          {/if}
        </div>
      </div>
    {/snippet}

    {#snippet footerDock()}
      <LessonFeedbackCard
        variant="dock"
        {dockMode}
        exampleStep={visualState.kind === 'example' ? visualState.step : 1}
        exampleTotalSteps={2}
        {examplePrimaryLabel}
        examplePrimaryId="{safePrefix}-dock-example-next"
        onExampleNext={handleAdvanceExampleStep}
        onExampleBack={handleStepBackExample}
        {canSubmit}
        submitLabel={currentPuzzle.kind === 'equation-stepper' ? 'Apply Step' : 'Check'}
        submitId="{safePrefix}-dock-check"
        submitArmed={currentPuzzle.kind === 'equation-stepper' && canSubmit}
        onSubmit={handleSubmit}
        tone={isCorrectFeedback ? 'success' : 'miss'}
        title={lessonState.feedback?.title ?? ''}
        subtitle={lessonState.feedback?.body}
        burstTriggerKey={isCorrectFeedback ? burstTriggerKey : 0}
        nextLabel={isRetryFeedback ? 'Try Again' : 'Continue'}
        nextId={isRetryFeedback ? `${safePrefix}-dock-retry` : `${safePrefix}-dock-continue`}
        isRetry={isRetryFeedback}
        onNext={isRetryFeedback ? handleRetry : handleAdvance}
        secondaryLabel={isRevealMissFeedback ? 'Try Again' : undefined}
        secondaryId={isRevealMissFeedback ? `${safePrefix}-dock-retry` : undefined}
        onSecondary={isRevealMissFeedback ? handleRetry : undefined}
      />
    {/snippet}
  </PracticeSessionChrome>
{/key}

<style>
  :global(.prealgebra-lesson) {
    --prealg-sky-cell-hatch: rgba(20, 138, 207, 0.24);
    --z-surface: 1;
    --z-manip: 10;
    --z-op: 20;
    --z-guide: 30;
    --z-badge: 40;
    user-select: none;
  }

  :global([data-theme='dark']) :global(.prealgebra-lesson) {
    --prealg-sky-cell-hatch: rgba(100, 210, 255, 0.26);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) :global(.prealgebra-lesson) {
      --prealg-sky-cell-hatch: rgba(100, 210, 255, 0.26);
    }
  }

  /* Enforce youth 14px minimum floor and >=44px touch targets on shared prompt bar. */
  :global(.practice-session-chrome.prealgebra-lesson) :global(.unified-example-pill) {
    font-size: 14px;
  }

  :global(.practice-session-chrome.prealgebra-lesson)
    :global(.prompt-bar)
    :global(.unified-prompt-actions)
    :global(.unified-prompt-action-btn.btn) {
    font-size: 14px;
  }

  /* Clean Flat Stage Well (matches Stage 1 and Stage 2 surface) */
  .stage-shell {
    position: relative;
    isolation: isolate;
    width: 100%;
    min-height: 396px;
    padding: 20px 26px 18px;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    border-radius: 20px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    flex-shrink: 0;
  }

  .stage-shell--example {
    border-color: var(--av-sage-bd);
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

  /* Full-Size 2-Step In-Stage Worked Example Layouts */
  .ex-machine-stage {
    width: 100%;
    max-width: 640px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .ex-chassis {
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

  .ex-pipeline {
    width: 100%;
    display: grid;
    grid-template-columns: 102px 1fr 164px 1fr 106px;
    align-items: center;
  }

  .ex-port {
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

  .ex-port--out {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
  }

  .ex-port-label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-muted);
    line-height: 1.1;
  }

  .ex-port-val {
    font-family: var(--font-display);
    font-size: 21px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--color-info-fg);
    line-height: 1.1;
  }

  .ex-chamber {
    min-height: 76px;
    border-radius: 14px;
    background-color: var(--color-surface-subtle);
    border: 2px solid var(--color-border);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 6px 8px;
  }

  .ex-chamber--active {
    background-color: var(--color-success-subtle);
    border-color: var(--color-brand-border);
  }

  .ex-plate-slots {
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 700;
    color: var(--color-text-secondary);
  }

  .ex-conduit {
    position: relative;
    height: 6px;
    background-color: var(--color-border);
  }

  .ex-pulse {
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

  .ex-pulse--left {
    animation: ex-pulse-left 220ms ease-out forwards;
  }

  .ex-pulse--right {
    animation: ex-pulse-right 340ms ease-out forwards;
  }

  @keyframes ex-pulse-left {
    0% {
      transform: translateX(0%);
      opacity: 1;
    }
    100% {
      transform: translateX(420%);
      opacity: 0;
    }
  }

  @keyframes ex-pulse-right {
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

  .ex-tile-strip {
    width: 100%;
    padding-top: 10px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .ex-claim-context {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .ex-claim-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 9px 14px;
    border-radius: 12px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    font-size: 15px;
    font-weight: 700;
  }

  .ex-claim-row--veiled {
    background-color: var(--color-surface-subtle);
    border-style: dashed;
  }

  .ex-claim-row--counter {
    background-color: var(--color-miss-bg);
    border-color: var(--color-miss-border);
    color: var(--color-miss-fg);
  }

  .ex-veiled-q {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .ex-tile-stage {
    width: 100%;
    max-width: 620px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .ex-target-row {
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .ex-zp-strip {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 10px;
    padding: 10px 14px;
    border-radius: 14px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .ex-zp-strip--done {
    border-color: var(--color-success-border);
    background-color: var(--color-success-subtle);
  }

  .ex-zp-pair {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    padding: 4px 10px;
    border-radius: 10px;
    background-color: var(--color-warning-subtle);
    border: 1.5px dashed var(--color-warning-dot);
  }

  .ex-zp-zero {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 28px;
    height: 28px;
    padding: 0 7px;
    border-radius: 8px;
    background-color: var(--color-success-subtle);
    border: 1.5px solid var(--color-success-border);
    color: var(--color-success-fg);
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
  }

  .ex-ms-stage {
    width: 100%;
    max-width: 620px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .ex-ms-card {
    position: relative;
    min-height: 76px;
    padding: 12px 18px;
    border-radius: 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: var(--color-surface);
    color: var(--color-text);
    border: 1.5px solid var(--color-border);
    opacity: 1;
  }

  .ex-ms-card--selected {
    background-color: var(--color-btn-selected-bg);
    color: var(--color-btn-selected-fg);
    border-color: var(--color-btn-selected-border);
    box-shadow: 0 0 0 2px var(--color-brand);
    opacity: 1;
  }

  .ex-ms-check {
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

  .ex-ms-check--checked {
    border-color: var(--color-brand-border);
    background-color: var(--color-brand);
  }

  .ex-area-stage {
    width: 100%;
    max-width: 440px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .ex-area-grid {
    display: grid;
    grid-template-columns: 52px 1.25fr 1fr;
    grid-template-rows: 40px minmax(88px, auto);
    gap: 6px;
    width: 100%;
  }

  .ex-area-corner {
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-muted);
  }

  .ex-area-head {
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .ex-area-head--leaf {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }

  .ex-area-head--sky {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .ex-area-box {
    position: relative;
    overflow: hidden;
    border-radius: 12px;
    padding: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .ex-area-box--active {
    border: 2px solid var(--color-brand);
    box-shadow: 0 0 0 2px var(--color-brand-subtle);
  }

  .ex-area-box--idle {
    border-style: dashed;
  }

  .ex-area-box--leaf {
    background-color: var(--color-success-subtle);
    border: 1.5px solid var(--manip-a-rim);
    color: var(--color-success-fg);
  }

  .ex-area-box--sky {
    background-color: var(--color-info-subtle);
    border: 1.5px solid var(--manip-b-rim);
    color: var(--color-info-fg);
  }

  .ex-area-val {
    position: relative;
    z-index: 2;
  }

  .ex-area-q {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    color: var(--color-text-muted);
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

  .ex-signed-stage {
    width: 100%;
    max-width: 600px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .ex-signed-rail {
    width: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 36px minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    padding: 10px 14px;
    border-radius: 14px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .ex-signed-side {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    min-width: 0;
  }

  .ex-signed-title {
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-muted);
    line-height: 1.2;
  }

  .ex-signed-rack {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .ex-signed-eq {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background-color: var(--color-success-subtle);
    border: 1.5px solid var(--color-success-border);
    color: var(--color-success-fg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 700;
    margin: 0 auto;
  }

  /* Demo Controls Strip inside Example Stage (strictly opacity: 1) */
  .ex-choice-row {
    display: grid;
    gap: 10px;
    width: 100%;
  }

  .ex-choice-row--2 {
    grid-template-columns: repeat(2, 1fr);
    max-width: 520px;
  }

  .ex-choice-row--3 {
    grid-template-columns: repeat(3, 1fr);
    max-width: 520px;
  }

  .ex-readout-row {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
  }

  .ex-choice-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 46px;
    padding: 6px 16px;
    border-radius: 12px;
    background-color: var(--color-surface);
    color: var(--color-text);
    border: 1.5px solid var(--color-border);
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    text-align: center;
    opacity: 1;
  }

  .ex-choice-chip--highlight {
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    border-color: var(--color-success-border);
    box-shadow: 0 0 0 2px var(--color-brand);
    opacity: 1;
  }

  .ex-choice-chip--sky {
    background-color: var(--color-info-subtle);
    color: var(--color-info-fg);
    border-color: var(--color-info-border);
    box-shadow: 0 0 0 2px var(--manip-b-rim);
    opacity: 1;
  }

  .ex-constrain-controls {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 16px;
    flex-wrap: wrap;
  }

  .ex-constrain-group {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .ex-constrain-label {
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
    margin-right: 2px;
  }

  .ex-mini-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 38px;
    min-height: 36px;
    padding: 2px 10px;
    border-radius: 10px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    color: var(--color-text);
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
    opacity: 1;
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
    grid-template-columns: minmax(0, 1fr) 24px minmax(0, 1fr);
    align-items: center;
    position: relative;
    min-height: 28px;
  }

  .eq-row--whole {
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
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

  .eq-armed-tag {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-brand-subtle-fg);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-border);
    border-radius: 999px;
    padding: 1px 9px;
    white-space: nowrap;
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

  /* Multi-Select Equivalence Stage */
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

  .choices-grid :global(.choice-btn) {
    min-height: 52px;
    height: auto;
    padding: 6px 14px 8px;
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    line-height: 1.18;
    white-space: normal;
    text-align: center;
    border-radius: 12px;
  }

  .choices-grid :global(.choice-btn.btn--miss:disabled) {
    opacity: 1;
  }

  .choices-grid :global(.choice-btn.choice-btn--correct-lock),
  .choices-grid :global(.choice-btn.choice-btn--correct-lock:disabled) {
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    border-color: var(--color-success-border);
    box-shadow: inset 0 -2.5px 0 var(--color-brand-lip);
    opacity: 1;
  }

  /* Mobile Portrait (390x844) */
  @media (max-width: 640px) {
    :global(.practice-session-chrome.prealgebra-lesson)
      :global(.prompt-bar)
      :global(.unified-prompt-actions)
      :global(.unified-prompt-action-btn.btn) {
      font-size: 14px;
    }

    :global(.practice-session-chrome.prealgebra-lesson) :global(.dock-example-cta.btn) {
      height: auto;
      min-height: 52px;
      padding: 6px 16px 8px;
      white-space: normal;
      text-align: center;
      line-height: 1.18;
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

    .ex-chassis {
      padding: 10px;
      gap: 8px;
    }

    .ex-pipeline {
      grid-template-columns: 74px 1fr 122px 1fr 76px;
    }

    .ex-claim-row {
      padding: 7px 10px;
      gap: 6px;
      flex-wrap: wrap;
    }

    .ex-choice-row--2 {
      grid-template-columns: 1fr;
      max-width: 100%;
      gap: 7px;
    }

    .ex-choice-row--3 {
      max-width: 100%;
      gap: 7px;
    }

    .ex-choice-chip {
      min-height: 44px;
      padding: 5px 10px;
      font-size: 15px;
    }

    .ex-signed-rail {
      grid-template-columns: minmax(0, 1fr) 28px minmax(0, 1fr);
      padding: 8px;
      gap: 5px;
    }

    .ex-signed-eq {
      width: 26px;
      height: 26px;
      font-size: 15px;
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

    .eq-tape {
      padding: 6px 10px;
      gap: 3px;
    }

    .eq-armed-tag {
      display: none;
    }

    .ms-proof-list {
      gap: 5px;
    }

    .ms-proof-row {
      grid-template-columns: 1fr auto;
      gap: 4px 8px;
      padding: 6px 9px;
    }
  }

  /* Mobile Landscape 2-Column Split (844x390) */
  @media (max-height: 480px) and (min-width: 560px) {
    :global(.practice-session-chrome.prealgebra-lesson) :global(.lesson-main.lesson-main--docked) {
      grid-template-rows: minmax(44px, auto) minmax(0, 1fr) 134px;
    }

    :global(.practice-session-chrome.prealgebra-lesson)
      :global(.lesson-main.lesson-main--docked)
      :global(.prompt-bar.prompt-bar--docked) {
      height: auto;
      min-height: 44px;
    }

    :global(.practice-session-chrome.prealgebra-lesson)
      :global(.lesson-main.lesson-main--docked)
      :global(.unified-prompt-heading.unified-prompt-heading--example) {
      font-size: 14px;
      line-height: 1.18;
    }

    :global(.practice-session-chrome.prealgebra-lesson)
      :global(.lesson-main.lesson-main--docked)
      :global(.unified-prompt-actions)
      :global(.unified-prompt-action-btn.btn) {
      font-size: 14px;
    }

    :global(.practice-session-chrome.prealgebra-lesson) :global(.dock-example-cta.btn) {
      height: auto;
      min-height: 48px;
      padding: 6px 12px 8px;
      font-size: 14.5px;
      white-space: normal;
      text-align: center;
      line-height: 1.15;
    }

    .stage-shell {
      display: contents;
      border: none;
    }

    .stage-visual {
      grid-area: visual;
      height: 100%;
      min-height: 0;
      padding: 6px 10px;
      background-color: var(--color-surface-subtle);
      border: 1px solid var(--color-border);
      border-radius: 16px;
      overflow: hidden;
      gap: 4px;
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
      gap: 5px;
    }

    .ex-chassis {
      padding: 8px 10px;
      gap: 6px;
    }

    .ex-pipeline {
      grid-template-columns: 78px 1fr 142px 1fr 82px;
    }

    .ex-port {
      min-height: 56px;
      padding: 4px;
    }

    .ex-chamber {
      min-height: 60px;
      padding: 4px 6px;
    }

    .ex-tile-strip {
      padding-top: 6px;
      gap: 6px;
    }

    .ex-claim-row {
      padding: 5px 10px;
      gap: 6px;
    }

    .ex-tile-stage {
      gap: 5px;
    }

    .ex-zp-strip {
      padding: 6px 8px;
      gap: 6px;
    }

    .ex-area-stage {
      gap: 6px;
    }

    .ex-area-grid {
      grid-template-columns: 40px 1.25fr 1fr;
      grid-template-rows: 32px minmax(64px, auto);
      gap: 4px;
    }

    .ex-signed-stage {
      gap: 4px;
    }

    .ex-signed-rail {
      padding: 5px 8px;
      gap: 6px;
    }

    .ex-signed-side {
      gap: 3px;
    }

    .ex-signed-rack :global(.alg-tile--x-pos),
    .ex-signed-rack :global(.alg-tile--x-neg) {
      width: 52px;
      height: 22px;
      font-size: 14px;
    }

    .ex-signed-rack :global(.alg-tile--one-pos),
    .ex-signed-rack :global(.alg-tile--one-neg) {
      width: 22px;
      height: 22px;
      font-size: 14px;
    }

    .ex-choice-row--2 {
      grid-template-columns: 1fr;
      gap: 6px;
    }

    .ex-choice-row--3 {
      gap: 6px;
    }

    .ex-choice-chip {
      min-height: 40px;
      padding: 4px 10px;
      font-size: 14px;
    }

    .ex-constrain-controls {
      flex-direction: column;
      gap: 6px;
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

    .choices-grid :global(.choice-btn) {
      min-height: 44px;
      padding: 4px 10px 5px;
      font-size: 15px;
    }

    .balance-stage {
      gap: 4px;
    }

    /* Keep scale wide enough in landscape so 440x206 SVG labels stay >= 14px with zero overflow. */
    .balance-svg-wrap {
      max-width: 336px;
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

    .eq-armed-tag {
      display: none;
    }

    .sub-check-bar {
      padding: 3px 10px;
      gap: 6px;
      font-size: 14px;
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
  }

  /* Reduced Motion Parity */
  @media (prefers-reduced-motion: reduce) {
    .ms-card {
      transition: none;
    }

    .ms-card:active:not(:disabled) {
      transform: none;
    }

    .ex-pulse {
      display: none;
      animation: none;
    }
  }
</style>
