<script lang="ts">
  import type {
    PreAlgebraChoiceOption,
    PreAlgebraFeedbackOutcome,
    PreAlgebraVisualState,
    RuleMachineBuildPuzzleSpec,
    RuleMachineConstrainPuzzleSpec,
    RuleMachineEvalPuzzleSpec,
    RuleMachineProbePuzzleSpec,
  } from '#lib/domain/exercises/prealgebra/types.ts';
  import MathExpression from '#lib/components/atoms/MathExpression.svelte';
  import AlgebraTileCanvas, {
    type AlgebraTileDisplayItem,
  } from '#lib/components/molecules/AlgebraTileCanvas.svelte';

  type RuleMachinePuzzle =
    | RuleMachineEvalPuzzleSpec
    | RuleMachineProbePuzzleSpec
    | RuleMachineBuildPuzzleSpec
    | RuleMachineConstrainPuzzleSpec;

  type RuleMachineVisual = Extract<
    PreAlgebraVisualState,
    {
      readonly kind:
        | 'rule-machine-eval'
        | 'rule-machine-probe'
        | 'rule-machine-build'
        | 'rule-machine-constrain';
    }
  >;

  type Props = {
    puzzle: RuleMachinePuzzle;
    visualState: RuleMachineVisual;
    section?: 'both' | 'visual' | 'controls';
    idPrefix?: string;
    renderedMathMap: Readonly<Record<string, string>>;
    locked?: boolean;
    feedbackOutcome?: PreAlgebraFeedbackOutcome | null;
    selectedChoice?: string | null;
    canSubmit?: boolean;
    commitAnimKey?: number;
    probePulseKey?: number;
    onSelectChoice?: (value: string) => void;
    onProbeInput?: (input: number) => void;
    onAdjustTile?: (tile: 'x' | 'one', delta: 1 | -1) => void;
    onSelectCoeff?: (coeff: number) => void;
    onSelectConst?: (constant: number) => void;
    onResetPuzzle?: () => void;
    onSubmitAnswer?: () => void;
    class?: string;
  };

  let {
    puzzle,
    visualState,
    section = 'both',
    idPrefix,
    renderedMathMap,
    locked = false,
    feedbackOutcome = null,
    selectedChoice = null,
    canSubmit = false,
    commitAnimKey = 0,
    probePulseKey = 0,
    onSelectChoice,
    onProbeInput,
    onAdjustTile,
    onSelectCoeff,
    onSelectConst,
    onResetPuzzle,
    onSubmitAnswer,
    class: className = '',
  }: Props = $props();

  const rawId = $props.id();
  const safeId = $derived((idPrefix ?? rawId).replace(/[^a-zA-Z0-9_-]/g, ''));

  const showVisual = $derived(section === 'both' || section === 'visual');
  const showControls = $derived(section === 'both' || section === 'controls');

  const evalProofItems = $derived.by<readonly AlgebraTileDisplayItem[]>(() => {
    if (visualState.kind !== 'rule-machine-eval' || !visualState.showProofBars) {
      return [];
    }
    return visualState.proofBars.map((bar) => ({
      kind: 'x-pos',
      label: bar.label,
      ariaLabel: `x-bar equal to ${bar.label}`,
    }));
  });

  const unlockedCoeffs = $derived.by<readonly number[]>(() => {
    if (puzzle.kind !== 'rule-machine-constrain') {
      return [];
    }
    return puzzle.coeffOptions.filter((val) => !puzzle.lockedCoeffs.includes(val));
  });

  function focusById(id: string) {
    if (typeof document === 'undefined') {
      return;
    }
    const target = document.getElementById(id);
    if (target instanceof HTMLElement) {
      target.focus({ preventScroll: true });
    }
  }

  function getChoiceVariantClass(
    choice: PreAlgebraChoiceOption,
    correctValue: string,
    revealProof: boolean,
  ): string {
    const isSel = selectedChoice === choice.value;
    if (locked) {
      if (feedbackOutcome === 'correct' && isSel) {
        return 'kc-btn--correct-lock';
      }
      if (feedbackOutcome !== 'correct' && isSel) {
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
    if (locked || choices.length === 0) {
      return;
    }
    if (event.key === 'Enter') {
      const current = choices[index];
      if (current && selectedChoice === current.value && canSubmit) {
        event.preventDefault();
        event.stopPropagation();
        onSubmitAnswer?.();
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
        onSelectChoice?.(nextChoice.value);
        focusById(`${safeId}-choice-${nextIndex}`);
      }
    }
  }

  function handleProbeKeydown(event: KeyboardEvent, index: number, total: number) {
    if (locked || total <= 1) {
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
      focusById(`${safeId}-probe-${nextIndex}`);
    }
  }

  function handleCoeffKeydown(event: KeyboardEvent, coeff: number) {
    if (locked || unlockedCoeffs.length === 0) {
      return;
    }
    const pos = unlockedCoeffs.indexOf(coeff);
    if (pos === -1) {
      return;
    }
    let nextVal: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextVal = unlockedCoeffs[(pos + 1) % unlockedCoeffs.length] ?? null;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextVal = unlockedCoeffs[(pos - 1 + unlockedCoeffs.length) % unlockedCoeffs.length] ?? null;
    } else if (event.key === 'Home') {
      nextVal = unlockedCoeffs[0] ?? null;
    } else if (event.key === 'End') {
      nextVal = unlockedCoeffs[unlockedCoeffs.length - 1] ?? null;
    }
    if (nextVal !== null) {
      event.preventDefault();
      event.stopPropagation();
      onSelectCoeff?.(nextVal);
      focusById(`${safeId}-coeff-${nextVal}`);
    }
  }

  function handleConstKeydown(
    event: KeyboardEvent,
    constant: number,
    constOptions: readonly number[],
  ) {
    if (locked || constOptions.length === 0) {
      return;
    }
    const pos = constOptions.indexOf(constant);
    if (pos === -1) {
      return;
    }
    let nextVal: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextVal = constOptions[(pos + 1) % constOptions.length] ?? null;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextVal = constOptions[(pos - 1 + constOptions.length) % constOptions.length] ?? null;
    } else if (event.key === 'Home') {
      nextVal = constOptions[0] ?? null;
    } else if (event.key === 'End') {
      nextVal = constOptions[constOptions.length - 1] ?? null;
    }
    if (nextVal !== null) {
      event.preventDefault();
      event.stopPropagation();
      onSelectConst?.(nextVal);
      focusById(`${safeId}-const-${nextVal}`);
    }
  }
</script>

{#if showVisual}
  <div class="rm-visual-root {className}" data-rule-machine-kind={puzzle.kind}>
    {#if puzzle.kind === 'rule-machine-eval' && visualState.kind === 'rule-machine-eval'}
      <div class="machine-stage">
        <div class="machine-chassis">
          <div class="machine-pipeline">
            <div class="machine-port" data-machine-port="input">
              <span class="machine-port-label">Input</span>
              <MathExpression exprKey={puzzle.inputKey} {renderedMathMap} size="md" />
            </div>

            <div class="machine-conduit" aria-hidden="true">
              {#if visualState.revealProof && commitAnimKey > 0}
                {#key commitAnimKey}
                  <span class="machine-pulse machine-pulse--left"></span>
                {/key}
              {/if}
            </div>

            <div class="machine-chamber machine-chamber--open" data-machine-chamber="open">
              <span class="machine-port-label">Rule</span>
              <MathExpression exprKey={puzzle.expressionKey} {renderedMathMap} size="lg" />
            </div>

            <div class="machine-conduit" aria-hidden="true">
              {#if visualState.revealProof && commitAnimKey > 0}
                {#key commitAnimKey}
                  <span class="machine-pulse machine-pulse--right"></span>
                {/key}
              {/if}
            </div>

            <div
              class="machine-port machine-port--out"
              data-machine-port="output"
              data-output-shutter={visualState.outputShutterClosed ? 'closed' : 'open'}
            >
              {#if visualState.outputShutterClosed}
                <div class="machine-port-shutter">
                  <span class="machine-port-label">Output</span>
                  <span class="machine-port-val">?</span>
                </div>
              {:else}
                <span class="machine-port-label">Output</span>
                <span class="machine-port-val" data-output-revealed="true">
                  {puzzle.correctValue}
                </span>
                {#key commitAnimKey}
                  <div
                    class="machine-port-shutter machine-port-shutter--opening"
                    aria-hidden="true"
                  ></div>
                {/key}
              {/if}
            </div>
          </div>

          <div
            class="machine-output-bay"
            data-bay-shutter={visualState.bayShutterClosed ? 'closed' : 'open'}
          >
            {#if visualState.bayShutterClosed || !visualState.showProofBars}
              <div class="veiled-shutter" data-veiled-shutter="true">
                <span>Output bay sealed until you check</span>
              </div>
            {:else}
              <div class="veiled-bars-row" data-proof-bars="true">
                <AlgebraTileCanvas mode="rack" items={evalProofItems} centered={true} />
              </div>
              {#if visualState.proofPill && visualState.proofKey}
                <div class="proof-pill proof-pill--leaf" data-eval-proof-pill="true">
                  <span>{visualState.proofPill} |</span>
                  <MathExpression exprKey={visualState.proofKey} {renderedMathMap} size="sm" />
                </div>
              {/if}
              {#key commitAnimKey}
                <div class="veiled-shutter veiled-shutter--opening" aria-hidden="true"></div>
              {/key}
            {/if}
          </div>
        </div>
      </div>
    {:else if puzzle.kind === 'rule-machine-probe' && visualState.kind === 'rule-machine-probe'}
      <div class="machine-stage">
        <div class="machine-chassis">
          <div class="machine-pipeline">
            <div class="machine-port" data-machine-port="input">
              <span class="machine-port-label">Input</span>
              <span class="machine-port-val" data-active-probe-input={visualState.activeProbeInput}>
                {visualState.activeProbeInput}
              </span>
            </div>

            <div class="machine-conduit" aria-hidden="true">
              {#if probePulseKey > 0}
                {#key probePulseKey}
                  <span class="machine-pulse machine-pulse--left"></span>
                {/key}
              {/if}
            </div>

            <div
              class="machine-chamber"
              class:machine-chamber--open={!visualState.chamberShutterClosed}
              data-chamber-shutter={visualState.chamberShutterClosed ? 'closed' : 'open'}
            >
              {#if visualState.chamberShutterClosed || !visualState.revealedRuleKey}
                <div class="machine-chamber-shutter">
                  <span class="machine-port-label">Rule</span>
                  <span class="machine-port-val">?</span>
                </div>
              {:else}
                <span class="machine-port-label">Rule</span>
                <MathExpression exprKey={visualState.revealedRuleKey} {renderedMathMap} size="lg" />
                {#key commitAnimKey}
                  <div
                    class="machine-chamber-shutter machine-chamber-shutter--opening"
                    aria-hidden="true"
                  ></div>
                {/key}
              {/if}
            </div>

            <div class="machine-conduit" aria-hidden="true">
              {#if probePulseKey > 0}
                {#key probePulseKey}
                  <span class="machine-pulse machine-pulse--right"></span>
                {/key}
              {/if}
            </div>

            <div class="machine-port machine-port--out" data-machine-port="output">
              <span class="machine-port-label">Output</span>
              <span
                class="machine-port-val"
                data-active-probe-output={visualState.activeProbeOutput}
              >
                {visualState.activeProbeOutput}
              </span>
            </div>
          </div>

          <div class="machine-probe-deck">
            <span class="machine-step-label">1. Test inputs</span>
            <div class="machine-probe-row" role="group" aria-label="Test machine inputs">
              {#each puzzle.probes as probe, idx (probe.input)}
                {@const isTested = visualState.testedInputs.includes(probe.input)}
                {@const isViewing = visualState.activeProbeInput === probe.input}
                {@const isNext = !locked && visualState.nextUntestedInput === probe.input}
                <button
                  type="button"
                  id="{safeId}-probe-{idx}"
                  class="kc-btn probe-switch"
                  class:probe-switch--next={isNext}
                  class:probe-switch--viewing={!isNext && isViewing}
                  class:probe-switch--tested={!isNext && !isViewing && isTested}
                  disabled={locked}
                  aria-pressed={isViewing}
                  data-probe-input={probe.input}
                  data-probe-tested={isTested ? 'true' : 'false'}
                  onclick={() => onProbeInput?.(probe.input)}
                  onkeydown={(event) => handleProbeKeydown(event, idx, puzzle.probes.length)}
                >
                  Test x = {probe.input}
                </button>
              {/each}
            </div>
          </div>
        </div>

        <div class="machine-log-strip" aria-label="Tested input and output table">
          {#each visualState.visibleLogRows as row (row.input)}
            {#if row.logged}
              <div
                class="machine-log-chip"
                class:machine-log-chip--verified={visualState.revealProof}
                data-probe-log-input={row.input}
                data-probe-log-state="logged"
              >
                <span>Input {row.input} | Output {row.output}</span>
                {#if visualState.revealProof}
                  <MathExpression exprKey={row.proofKey} {renderedMathMap} size="sm" />
                {/if}
              </div>
            {:else}
              <div
                class="machine-log-chip machine-log-chip--empty"
                data-probe-log-input={row.input}
                data-probe-log-state="untested"
              >
                x = {row.input} untested
              </div>
            {/if}
          {/each}
        </div>
      </div>
    {:else if puzzle.kind === 'rule-machine-build' && visualState.kind === 'rule-machine-build'}
      <div class="tile-workspace">
        <AlgebraTileCanvas
          mode="builder"
          machineFrame={true}
          boardTitle={visualState.revealProof ? 'Rule chamber built' : 'Rule Machine build tray'}
          xCount={visualState.xCount}
          oneCount={visualState.oneCount}
          maxX={puzzle.maxX}
          maxOnes={puzzle.maxOnes}
          builtExprKey={visualState.builtExprKey}
          {renderedMathMap}
          revealed={visualState.revealProof}
          disabled={locked}
          {onAdjustTile}
        />
      </div>
    {:else if puzzle.kind === 'rule-machine-constrain' && visualState.kind === 'rule-machine-constrain'}
      {@const bOpText =
        visualState.selectedConst !== null && visualState.selectedConst < 0 ? '-' : '+'}
      <div class="machine-stage">
        <div class="machine-chassis">
          <div class="machine-pipeline">
            <div class="machine-port" data-machine-port="input">
              <span class="machine-port-label">Input</span>
              <MathExpression exprKey={`x=${puzzle.xValue}`} {renderedMathMap} size="md" />
            </div>

            <div class="machine-conduit" aria-hidden="true">
              {#if visualState.revealProof && commitAnimKey > 0}
                {#key commitAnimKey}
                  <span class="machine-pulse machine-pulse--left"></span>
                {/key}
              {/if}
            </div>

            <div
              class="machine-chamber"
              class:machine-chamber--open={visualState.revealProof}
              class:machine-chamber--plate={!visualState.revealProof}
            >
              <span class="machine-port-label">Rule plate</span>
              <div class="plate-formula" aria-label="Rule formula">
                <span
                  class="plate-slot"
                  class:plate-slot--filled={visualState.selectedCoeff !== null}
                  class:plate-slot--active={visualState.activeSlot === 'a'}
                  data-plate-slot="a"
                >
                  {visualState.selectedCoeff !== null ? visualState.selectedCoeff : '?'}
                </span>
                <var class="plate-var">x</var>
                <span class="plate-op">{bOpText}</span>
                <span
                  class="plate-slot"
                  class:plate-slot--filled={visualState.selectedConst !== null}
                  class:plate-slot--active={visualState.activeSlot === 'b'}
                  data-plate-slot="b"
                >
                  {visualState.selectedConst !== null ? Math.abs(visualState.selectedConst) : '?'}
                </span>
              </div>
            </div>

            <div class="machine-conduit" aria-hidden="true">
              {#if visualState.revealProof && commitAnimKey > 0}
                {#key commitAnimKey}
                  <span class="machine-pulse machine-pulse--right"></span>
                {/key}
              {/if}
            </div>

            <div class="machine-port machine-port--goal" data-machine-port="target">
              <span class="machine-port-label">Target</span>
              <span class="machine-port-val">{puzzle.targetTotal}</span>
            </div>
          </div>

          <div class="constrain-status-row">
            {#if visualState.showEvaluatedOutput && visualState.substitutionCheckKey}
              <div class="proof-pill proof-pill--leaf" data-constrain-eval="revealed">
                <MathExpression
                  exprKey={visualState.substitutionCheckKey}
                  {renderedMathMap}
                  size="sm"
                />
              </div>
            {:else}
              <div class="proof-pill" data-constrain-eval="hidden">
                <span>Output checked when you press Check</span>
              </div>
            {/if}
          </div>
        </div>
      </div>
    {/if}
  </div>
{/if}

{#if showControls}
  <div class="rm-controls-root {className}">
    {#if puzzle.kind === 'rule-machine-eval' && visualState.kind === 'rule-machine-eval'}
      <div class="choices-grid choices-grid--3" role="radiogroup" aria-label="Answer choices">
        {#each puzzle.choices as choice, idx (choice.value)}
          {@const isSelected = selectedChoice === choice.value}
          <button
            type="button"
            id="{safeId}-choice-{idx}"
            class="kc-btn choice-btn {getChoiceVariantClass(
              choice,
              puzzle.correctValue,
              visualState.revealProof,
            )}"
            role="radio"
            aria-checked={isSelected}
            disabled={locked}
            data-choice-value={choice.value}
            onclick={() => onSelectChoice?.(choice.value)}
            onkeydown={(event) => handleChoiceKeydown(event, idx, puzzle.choices)}
          >
            {#if choice.exprKey}
              <MathExpression exprKey={choice.exprKey} {renderedMathMap} size="md" />
            {:else}
              {choice.label ?? choice.value}
            {/if}
          </button>
        {/each}
      </div>
    {:else if puzzle.kind === 'rule-machine-probe' && visualState.kind === 'rule-machine-probe'}
      <p
        class="helper-caption"
        class:is-hidden-locked={visualState.hideActiveHelperCaption}
        aria-hidden={visualState.hideActiveHelperCaption}
      >
        2. Pick the hidden rule
      </p>
      <div class="choices-grid choices-grid--3" role="radiogroup" aria-label="Rule choices">
        {#each puzzle.choices as choice, idx (choice.value)}
          {@const isSelected = selectedChoice === choice.value}
          <button
            type="button"
            id="{safeId}-choice-{idx}"
            class="kc-btn choice-btn {getChoiceVariantClass(
              choice,
              puzzle.correctValue,
              visualState.revealProof,
            )}"
            role="radio"
            aria-checked={isSelected}
            disabled={locked}
            data-choice-value={choice.value}
            onclick={() => onSelectChoice?.(choice.value)}
            onkeydown={(event) => handleChoiceKeydown(event, idx, puzzle.choices)}
          >
            {#if choice.exprKey}
              <MathExpression exprKey={choice.exprKey} {renderedMathMap} size="md" />
            {:else}
              {choice.label ?? choice.value}
            {/if}
          </button>
        {/each}
      </div>
    {:else if puzzle.kind === 'rule-machine-build' && visualState.kind === 'rule-machine-build'}
      <div class="build-controls-row">
        <div class="landscape-target-chip">
          <span class="machine-port-label">Target:</span>
          <MathExpression exprKey={puzzle.targetExprKey} {renderedMathMap} size="md" />
        </div>
        <button
          type="button"
          id="{safeId}-tile-reset"
          class="kc-btn kc-btn--outline kc-btn--quiet"
          disabled={locked || (visualState.xCount === 0 && visualState.oneCount === 0)}
          onclick={() => onResetPuzzle?.()}
        >
          Start Over
        </button>
      </div>
    {:else if puzzle.kind === 'rule-machine-constrain' && visualState.kind === 'rule-machine-constrain'}
      <div class="picker-group">
        <div
          class="picker-group-row"
          class:picker-group-row--active={visualState.activeSlot === 'a'}
        >
          <span class="picker-label" id="{safeId}-coeff-label">x groups</span>
          <div class="picker-keys" role="group" aria-labelledby="{safeId}-coeff-label">
            {#each puzzle.coeffOptions as val (val)}
              {@const isLockedCoeff = visualState.lockedCoeffs.includes(val)}
              {@const isSel = visualState.selectedCoeff === val}
              {#if isLockedCoeff}
                <button
                  type="button"
                  class="kc-btn keycap-sm cut-key--locked"
                  disabled={true}
                  aria-disabled="true"
                  aria-label="{val} x groups locked"
                  data-coeff-value={val}
                  data-coeff-locked="true"
                >
                  <span class="cut-key__num">{val}</span>
                  <svg
                    class="cut-key-slash"
                    viewBox="0 0 48 48"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <line
                      x1="10"
                      y1="10"
                      x2="38"
                      y2="38"
                      stroke="var(--rm-locked-slash)"
                      stroke-width="2.5"
                      stroke-opacity="0.98"
                      stroke-linecap="round"
                    />
                  </svg>
                  <svg
                    class="cut-key-lock"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="1.8"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <rect x="3" y="7" width="10" height="7" rx="2" />
                    <path d="M5.5 7 V5 a2.5 2.5 0 0 1 5 0 v2" />
                  </svg>
                </button>
              {:else}
                {@const variantCls =
                  locked && feedbackOutcome === 'retry' && isSel
                    ? 'kc-btn--miss'
                    : visualState.revealProof && isSel
                      ? 'kc-btn--correct-lock'
                      : isSel
                        ? 'kc-btn--selected'
                        : 'kc-btn--outline'}
                <button
                  type="button"
                  id="{safeId}-coeff-{val}"
                  class="kc-btn keycap-sm {variantCls}"
                  disabled={locked}
                  aria-pressed={isSel}
                  aria-label="{val} x groups"
                  data-coeff-value={val}
                  data-coeff-locked="false"
                  onclick={() => onSelectCoeff?.(val)}
                  onkeydown={(event) => handleCoeffKeydown(event, val)}
                >
                  {val}
                </button>
              {/if}
            {/each}
          </div>
        </div>

        <div
          class="picker-group-row"
          class:picker-group-row--active={visualState.activeSlot === 'b'}
        >
          <span class="picker-label" id="{safeId}-const-label">Extra ones</span>
          <div class="picker-keys" role="group" aria-labelledby="{safeId}-const-label">
            {#each puzzle.constOptions as val (val)}
              {@const isSel = visualState.selectedConst === val}
              {@const formatted = val > 0 ? `+${val}` : String(val)}
              {@const variantCls =
                locked && feedbackOutcome === 'retry' && isSel
                  ? 'kc-btn--miss'
                  : visualState.revealProof && isSel
                    ? 'kc-btn--correct-lock'
                    : isSel
                      ? 'kc-btn--selected'
                      : 'kc-btn--outline'}
              <button
                type="button"
                id="{safeId}-const-{val}"
                class="kc-btn keycap-sm {variantCls}"
                disabled={locked}
                aria-pressed={isSel}
                aria-label="Extra ones {formatted}"
                data-const-value={val}
                onclick={() => onSelectConst?.(val)}
                onkeydown={(event) => handleConstKeydown(event, val, puzzle.constOptions)}
              >
                {formatted}
              </button>
            {/each}
          </div>
        </div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .rm-visual-root,
  .rm-controls-root {
    --rm-shutter-bg: #e7ebf2;
    --rm-shutter-stripe: rgba(23, 24, 28, 0.05);
    --rm-locked-bg: #eef0f4;
    --rm-locked-fg: #4b505d;
    --rm-locked-slash: #c04b40;
    --rm-font-math: 'Cambria Math', 'STIX Two Math', Georgia, 'Times New Roman', serif;

    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  :global([data-theme='dark']) .rm-visual-root,
  :global([data-theme='dark']) .rm-controls-root {
    --rm-shutter-bg: #232836;
    --rm-shutter-stripe: rgba(255, 255, 255, 0.04);
    --rm-locked-bg: #181b22;
    --rm-locked-fg: #9ba2b3;
    --rm-locked-slash: #e07e74;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .rm-visual-root,
    :global(:root:not([data-theme='light'])) .rm-controls-root {
      --rm-shutter-bg: #232836;
      --rm-shutter-stripe: rgba(255, 255, 255, 0.04);
      --rm-locked-bg: #181b22;
      --rm-locked-fg: #9ba2b3;
      --rm-locked-slash: #e07e74;
    }
  }

  .machine-stage {
    width: 100%;
    max-width: 640px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .tile-workspace {
    width: 100%;
    max-width: 640px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .machine-chassis {
    position: relative;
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

  .machine-pipeline {
    width: 100%;
    display: grid;
    grid-template-columns: 102px 1fr 164px 1fr 106px;
    align-items: center;
    gap: 0;
  }

  .machine-port {
    position: relative;
    z-index: 10;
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
    overflow: hidden;
  }

  .machine-port-label {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-muted);
    line-height: 1.1;
  }

  .machine-port-val {
    font-family: var(--font-display);
    font-size: 21px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--color-text);
    line-height: 1.1;
  }

  .machine-port--out {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
  }

  .machine-port--out .machine-port-val {
    color: var(--color-info-fg);
  }

  .machine-port--goal {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
  }

  .machine-port--goal .machine-port-val {
    color: var(--color-success-fg);
  }

  .machine-port-shutter {
    position: absolute;
    inset: -1px;
    z-index: 20;
    background-color: var(--rm-shutter-bg);
    background-image: repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 7px,
      var(--rm-shutter-stripe) 7px,
      var(--rm-shutter-stripe) 14px
    );
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    color: var(--color-text-secondary);
  }

  .machine-port-shutter--opening {
    pointer-events: none;
    animation: port-shutter-sweep 320ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  @keyframes port-shutter-sweep {
    0% {
      transform: translateX(0%);
      opacity: 1;
    }
    100% {
      transform: translateX(106%);
      opacity: 0;
    }
  }

  .machine-conduit {
    position: relative;
    height: 6px;
    background-color: var(--color-border);
    z-index: 1;
    overflow: visible;
  }

  .machine-pulse {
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

  .machine-pulse--left {
    animation: conduit-pulse-left 220ms ease-out forwards;
  }

  .machine-pulse--right {
    animation: conduit-pulse-right 340ms ease-out forwards;
  }

  @keyframes conduit-pulse-left {
    0% {
      transform: translateX(0%);
      opacity: 1;
    }
    85% {
      transform: translateX(360%);
      opacity: 1;
    }
    100% {
      transform: translateX(420%);
      opacity: 0;
    }
  }

  @keyframes conduit-pulse-right {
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

  .machine-chamber {
    position: relative;
    z-index: 10;
    min-height: 76px;
    border-radius: 14px;
    background-color: var(--color-surface-elevated);
    border: 2px solid var(--color-btn-outline-border);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 6px 8px;
    overflow: hidden;
  }

  .machine-chamber--open {
    background-color: var(--color-success-subtle);
    border-color: var(--color-brand-border);
  }

  .machine-chamber--plate {
    background-color: var(--color-surface-subtle);
    border-color: var(--color-btn-outline-border);
  }

  .machine-chamber-shutter {
    position: absolute;
    inset: -1px;
    z-index: 20;
    background-color: var(--rm-shutter-bg);
    background-image: repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 7px,
      var(--rm-shutter-stripe) 7px,
      var(--rm-shutter-stripe) 14px
    );
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
  }

  .machine-chamber-shutter--opening {
    pointer-events: none;
    animation: chamber-shutter-lift 320ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  @keyframes chamber-shutter-lift {
    0% {
      transform: translateY(0%);
      opacity: 1;
    }
    100% {
      transform: translateY(-105%);
      opacity: 0;
    }
  }

  .machine-output-bay {
    position: relative;
    width: 100%;
    min-height: 92px;
    border-radius: 12px;
    background-color: var(--color-surface-subtle);
    border: 1.5px solid var(--color-border);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 10px 14px;
    overflow: hidden;
  }

  .veiled-shutter {
    position: absolute;
    inset: -1px;
    z-index: 20;
    background-color: var(--rm-shutter-bg);
    background-image: repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 8px,
      var(--rm-shutter-stripe) 8px,
      var(--rm-shutter-stripe) 16px
    );
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: var(--color-text-secondary);
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    text-align: center;
    padding: 0 12px;
  }

  .veiled-shutter--opening {
    pointer-events: none;
    animation: bay-shutter-sweep 360ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  @keyframes bay-shutter-sweep {
    0% {
      transform: translateX(0%);
      opacity: 1;
    }
    100% {
      transform: translateX(104%);
      opacity: 0;
    }
  }

  .veiled-bars-row {
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10;
  }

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
    z-index: 40;
  }

  .proof-pill--leaf {
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    border-color: var(--color-success-border);
  }

  .machine-probe-deck {
    width: 100%;
    padding-top: 10px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 7px;
  }

  .machine-step-label {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
    line-height: 1.2;
  }

  .machine-probe-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
    width: 100%;
  }

  .machine-log-strip {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    min-height: 50px;
  }

  .machine-log-chip {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-height: 48px;
    padding: 5px 8px;
    border-radius: 12px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    font-size: 14px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    text-align: center;
  }

  .machine-log-chip--empty {
    border-style: dashed;
    background-color: transparent;
    color: var(--color-text-muted);
    font-weight: 600;
  }

  .machine-log-chip--verified {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }

  .constrain-status-row {
    display: flex;
    justify-content: center;
  }

  .plate-formula {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    font-family: var(--rm-font-math);
    font-size: 21px;
    font-weight: 700;
    color: var(--color-text);
  }

  .plate-var {
    font-style: italic;
    font-weight: 700;
  }

  .plate-op {
    padding: 0 0.12em;
  }

  .plate-slot {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 34px;
    height: 34px;
    padding: 0 7px;
    border-radius: 9px;
    background-color: var(--color-surface);
    border: 1.5px dashed var(--color-text-muted);
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 700;
    color: var(--color-text-secondary);
    transition:
      border-color 140ms ease,
      box-shadow 140ms ease,
      background-color 140ms ease;
  }

  .plate-slot--filled {
    border-style: solid;
    border-color: var(--color-btn-selected-border);
    background-color: var(--color-btn-selected-bg);
    color: var(--color-btn-selected-fg);
  }

  .plate-slot--active {
    border-style: solid;
    border-color: var(--color-brand-border);
    box-shadow: 0 0 0 2.5px var(--color-brand);
    color: var(--color-text);
  }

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

  .kc-btn:disabled,
  .kc-btn[aria-disabled='true'] {
    opacity: 0.46;
    cursor: not-allowed;
    pointer-events: none;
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

  .kc-btn:active:not(:disabled):not([aria-disabled='true']) {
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

  .probe-switch {
    min-height: 44px;
    padding: 0 14px 2px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    border-radius: 10px;
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border: 1.5px solid var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
  }

  .probe-switch:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .probe-switch--tested {
    background-color: var(--color-surface-subtle);
    color: var(--color-text-secondary);
    border-color: var(--color-border);
    box-shadow: inset 0 1px 2px rgba(23, 24, 28, 0.06);
  }

  .probe-switch--viewing {
    border-color: var(--color-info-border);
    background-color: var(--color-info-subtle);
    color: var(--color-info-fg);
  }

  .probe-switch--next {
    border-color: var(--color-brand-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2px 0 var(--color-btn-outline-lip),
      0 0 0 2px var(--color-brand);
  }

  .choices-grid {
    display: grid;
    gap: 10px;
    width: 100%;
  }

  .choices-grid--3 {
    grid-template-columns: repeat(3, 1fr);
    max-width: 580px;
  }

  .choice-btn {
    min-height: 52px;
    padding: 6px 14px 8px;
    font-size: 16px;
    white-space: normal;
    text-align: center;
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
    min-height: 44px;
    padding: 6px 16px;
    border-radius: 12px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    color: var(--color-text);
  }

  .picker-group {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 7px;
    align-items: center;
  }

  .picker-group-row {
    width: 100%;
    max-width: 540px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
    padding: 5px 10px;
    border-radius: 12px;
    border: 1.5px solid transparent;
    transition:
      border-color 140ms ease,
      background-color 140ms ease,
      box-shadow 140ms ease;
  }

  .picker-group-row--active {
    background-color: var(--color-surface);
    border-color: var(--color-brand-border);
    box-shadow: 0 0 0 2px var(--color-brand-subtle-border);
  }

  .picker-label {
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
    min-width: 96px;
    text-align: right;
  }

  .picker-keys {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    flex-wrap: wrap;
  }

  .keycap-sm {
    position: relative;
    min-width: 52px;
    min-height: 44px;
    padding: 0 12px 2px;
    font-size: 16px;
    border-radius: 11px;
  }

  .cut-key__num {
    position: relative;
    z-index: 1;
  }

  .kc-btn.cut-key--locked,
  .kc-btn.cut-key--locked:disabled,
  .kc-btn.cut-key--locked[aria-disabled='true'] {
    background-color: var(--rm-locked-bg);
    color: var(--rm-locked-fg);
    border: 1.5px dashed var(--color-btn-outline-border);
    box-shadow: none;
    opacity: 0.98;
    cursor: not-allowed;
    overflow: hidden;
  }

  .cut-key-slash {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .cut-key-lock {
    position: absolute;
    top: 3px;
    right: 3px;
    width: 13px;
    height: 13px;
    color: var(--rm-locked-slash);
    pointer-events: none;
  }

  @media (max-width: 640px) {
    .machine-chassis {
      padding: 10px;
      gap: 8px;
    }

    .machine-pipeline {
      grid-template-columns: 74px 1fr 122px 1fr 76px;
    }

    .machine-probe-deck {
      padding-top: 6px;
      gap: 5px;
    }

    .machine-probe-row {
      gap: 5px;
    }

    .probe-switch {
      padding: 0 9px 2px;
    }

    .machine-log-strip {
      grid-template-columns: 1fr;
      gap: 5px;
      min-height: 0;
    }

    .machine-log-chip {
      flex-direction: row;
      justify-content: space-between;
      min-height: 36px;
      padding: 4px 10px;
    }

    .plate-formula {
      font-size: 18px;
      gap: 3px;
    }

    .plate-slot {
      min-width: 28px;
      height: 28px;
      padding: 0 5px;
      font-size: 15px;
    }

    .picker-label {
      min-width: 0;
      text-align: center;
      width: 100%;
      line-height: 1.15;
    }

    .choices-grid--3 {
      grid-template-columns: repeat(3, 1fr);
      max-width: 100%;
      gap: 7px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .machine-stage {
      gap: 6px;
    }

    .machine-chassis {
      padding: 8px 10px;
      gap: 6px;
    }

    .machine-pipeline {
      grid-template-columns: 78px 1fr 142px 1fr 82px;
    }

    .machine-port {
      min-height: 58px;
      padding: 4px;
    }

    .machine-chamber {
      min-height: 64px;
      padding: 4px 6px;
    }

    .machine-output-bay {
      min-height: 76px;
      padding: 7px 10px;
      gap: 5px;
    }

    .machine-probe-deck {
      padding-top: 6px;
      gap: 5px;
    }

    .machine-log-strip {
      min-height: 38px;
      gap: 6px;
    }

    .machine-log-chip {
      min-height: 36px;
      padding: 3px 6px;
    }

    .plate-formula {
      font-size: 18px;
      gap: 3px;
    }

    .plate-slot {
      min-width: 28px;
      height: 28px;
      padding: 0 5px;
      font-size: 15px;
    }

    .choices-grid--3 {
      grid-template-columns: repeat(3, 1fr);
      max-width: 100%;
      gap: 6px;
    }

    .choice-btn {
      min-height: 44px;
      padding: 4px 10px 5px;
      font-size: 15px;
    }

    .landscape-target-chip {
      display: inline-flex;
    }

    .picker-group {
      gap: 4px;
    }

    .picker-group-row {
      padding: 2px 6px;
      gap: 4px;
    }

    .picker-label {
      min-width: 0;
      text-align: center;
      width: 100%;
      line-height: 1.15;
    }

    .picker-keys {
      gap: 5px;
    }

    .keycap-sm {
      min-width: 46px;
      min-height: 44px;
      padding: 0 8px 2px;
      font-size: 15px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .kc-btn,
    .plate-slot,
    .picker-group-row {
      transition: none;
    }

    .kc-btn:active:not(:disabled) {
      transform: none;
    }

    .machine-port-shutter--opening,
    .machine-chamber-shutter--opening,
    .veiled-shutter--opening,
    .machine-pulse {
      animation: none;
      display: none;
    }
  }
</style>
