<script lang="ts">
  import { formatAlgebraSpokenLabel } from '#lib/domain/math/spoken-expression.ts';
  import type {
    AreaCanvasPuzzleSpec,
    AreaRegionKey,
    PreAlgebraFeedbackOutcome,
    PreAlgebraVisualState,
  } from '#lib/domain/exercises/prealgebra/types.ts';
  import MathExpression from '#lib/components/atoms/MathExpression.svelte';
  import AlgebraTileCanvas, {
    type AlgebraTileDisplayItem,
  } from '#lib/components/molecules/AlgebraTileCanvas.svelte';

  type AreaVisualState = Extract<PreAlgebraVisualState, { readonly kind: 'area-canvas' }>;

  type Props = {
    puzzle: AreaCanvasPuzzleSpec;
    visualState: AreaVisualState;
    section?: 'both' | 'visual' | 'controls';
    idPrefix?: string;
    renderedMathMap: Readonly<Record<string, string>>;
    locked?: boolean;
    feedbackOutcome?: PreAlgebraFeedbackOutcome | null;
    canSubmit?: boolean;
    commitAnimKey?: number;
    onSelectRegion?: (region: AreaRegionKey) => void;
    onSelectChoice?: (choice: string, region?: AreaRegionKey) => void;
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
    canSubmit = false,
    commitAnimKey = 0,
    onSelectRegion,
    onSelectChoice,
    onSubmitAnswer,
    class: className = '',
  }: Props = $props();

  const rawId = $props.id();
  const safeId = $derived((idPrefix ?? rawId).replace(/[^a-zA-Z0-9_-]/g, ''));

  const showVisual = $derived(section === 'both' || section === 'visual');
  const showControls = $derived(section === 'both' || section === 'controls');

  const isNeg = $derived(puzzle.isNegativeFactor);
  const activeIsLeft = $derived(visualState.activeRegion === 'left');
  const isLeftActive = $derived(!locked && activeIsLeft);
  const isRightActive = $derived(!locked && !activeIsLeft);

  const leftTone = $derived(visualState.areaGeometry.leftBox.tone);
  const rightTone = $derived(visualState.areaGeometry.rightBox.tone);

  const positiveRowIndices = $derived.by(() => {
    if (puzzle.isNegativeFactor || !visualState.revealProof) {
      return [] as readonly number[];
    }
    return Array.from({ length: puzzle.rows }, (_, idx) => idx);
  });

  const positiveRightRowItems = $derived.by<readonly AlgebraTileDisplayItem[]>(() => {
    if (puzzle.isNegativeFactor) {
      return [];
    }
    return Array.from({ length: puzzle.onesPerRow }, () => ({ kind: 'one-pos' }));
  });

  const positiveLeftRowItems: readonly AlgebraTileDisplayItem[] = Object.freeze([
    { kind: 'x-pos' },
  ]);

  const activeOptions = $derived(activeIsLeft ? puzzle.leftOptions : puzzle.rightOptions);
  const activeCurrentPick = $derived(activeIsLeft ? visualState.leftPick : visualState.rightPick);
  const activeCorrectOption = $derived(activeIsLeft ? puzzle.correctLeft : puzzle.correctRight);

  const resultProofMode = $derived.by(() => {
    if (puzzle.resultExprKey.includes('=')) {
      return { kind: 'single' as const, key: puzzle.resultExprKey };
    }
    const combinedKey = `${puzzle.exprKey}=${puzzle.resultExprKey}`;
    if (Object.hasOwn(renderedMathMap, combinedKey)) {
      return { kind: 'single' as const, key: combinedKey };
    }
    return { kind: 'split' as const, leftKey: puzzle.exprKey, rightKey: puzzle.resultExprKey };
  });

  function safeSpoken(exprKey: string): string {
    try {
      const formatted = formatAlgebraSpokenLabel(exprKey);
      return formatted.length > 0 ? formatted : exprKey;
    } catch {
      return exprKey;
    }
  }

  const leftCellAriaLabel = $derived.by(() => {
    if (visualState.revealProof) {
      return `Left region: ${safeSpoken(puzzle.correctLeft)}`;
    }
    return `Left region: ${visualState.leftPick ? safeSpoken(visualState.leftPick) : 'unfilled'}`;
  });

  const rightCellAriaLabel = $derived.by(() => {
    if (visualState.revealProof) {
      return `Right region: ${safeSpoken(puzzle.correctRight)}`;
    }
    return `Right region: ${visualState.rightPick ? safeSpoken(visualState.rightPick) : 'unfilled'}`;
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

  function resolveCellToneClass(
    tone: AreaVisualState['areaGeometry']['leftBox']['tone'],
    hasPick: boolean,
    isActive: boolean,
  ): string {
    if (tone === 'leaf') return 'area-cell--leaf';
    if (tone === 'sky') return 'area-cell--sky';
    if (tone === 'neg') return 'area-cell--neg';
    if (tone === 'miss') return 'area-cell--miss';
    const classes: string[] = [];
    if (hasPick) classes.push('area-cell--filled');
    if (isActive) classes.push('area-cell--active');
    return classes.join(' ');
  }

  function resolvePickerVariantClass(opt: string): string {
    const isSel = activeCurrentPick === opt;
    if (locked && feedbackOutcome === 'retry' && isSel) {
      return 'kc-btn--miss';
    }
    if (visualState.revealProof && opt === activeCorrectOption) {
      return 'kc-btn--correct-lock';
    }
    if (locked && !visualState.revealProof && isSel) {
      return 'kc-btn--miss';
    }
    return isSel ? 'kc-btn--selected' : 'kc-btn--outline';
  }

  function handleSelectRegion(region: AreaRegionKey) {
    if (locked) {
      return;
    }
    onSelectRegion?.(region);
  }

  function handlePickOption(opt: string) {
    if (locked) {
      return;
    }
    onSelectChoice?.(opt, visualState.activeRegion);
  }

  function handleCellKeydown(event: KeyboardEvent, region: AreaRegionKey) {
    if (locked) {
      return;
    }
    if (event.key === 'ArrowRight' && region === 'left') {
      event.preventDefault();
      event.stopPropagation();
      onSelectRegion?.('right');
      focusById(`${safeId}-cell-right`);
    } else if (event.key === 'ArrowLeft' && region === 'right') {
      event.preventDefault();
      event.stopPropagation();
      onSelectRegion?.('left');
      focusById(`${safeId}-cell-left`);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      focusById(`${safeId}-opt-0`);
    }
  }

  function handleOptionKeydown(event: KeyboardEvent, index: number, total: number) {
    if (locked || total === 0) {
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      focusById(activeIsLeft ? `${safeId}-cell-left` : `${safeId}-cell-right`);
      return;
    }
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % total;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + total) % total;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = total - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      event.stopPropagation();
      focusById(`${safeId}-opt-${nextIndex}`);
      return;
    }
    if (event.key === 'Enter') {
      const opt = activeOptions[index];
      if (opt !== undefined && activeCurrentPick === opt && canSubmit) {
        event.preventDefault();
        event.stopPropagation();
        onSubmitAnswer?.();
      }
    }
  }
</script>

{#snippet skyHatchPattern(patternId: string)}
  <svg class="area-pattern-svg" aria-hidden="true" focusable="false">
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
          stroke="var(--area-sky-hatch-stroke)"
          stroke-width="1.8"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#{patternId})" />
  </svg>
{/snippet}

{#snippet coralCrosshatchPattern(patternId: string)}
  <svg class="area-pattern-svg" aria-hidden="true" focusable="false">
    <defs>
      <pattern id={patternId} width="7" height="7" patternUnits="userSpaceOnUse">
        <path
          d="M0 7 L7 0 M-1 1 L1 -1 M6 8 L8 6 M0 0 L7 7 M-1 6 L1 8 M6 -1 L8 1"
          stroke="var(--area-coral-hatch-stroke)"
          stroke-width="1.1"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#{patternId})" />
  </svg>
{/snippet}

{#if showVisual}
  <div
    class="area-visual-root {className}"
    data-area-stage="true"
    data-area-negative={isNeg ? 'true' : 'false'}
  >
    <div class="area-stage">
      <div class="area-grid" role="group" aria-label="Area distribution rectangle">
        <div class="area-corner">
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

        <div class="area-header-pill area-header-pill--leaf" data-area-header="left">
          <MathExpression exprKey={puzzle.leftHeaderKey} {renderedMathMap} size="md" />
        </div>

        <div
          class="area-header-pill {isNeg ? 'area-header-pill--neg' : 'area-header-pill--sky'}"
          data-area-header="right"
        >
          <MathExpression exprKey={puzzle.rightHeaderKey} {renderedMathMap} size="md" />
        </div>

        <div
          class="area-header-pill {isNeg ? 'area-header-pill--neg' : ''}"
          data-area-factor="true"
        >
          <MathExpression exprKey={puzzle.factorKey} {renderedMathMap} size="lg" />
        </div>

        <button
          type="button"
          id="{safeId}-cell-left"
          class="area-cell {resolveCellToneClass(
            leftTone,
            visualState.leftPick !== null,
            isLeftActive,
          )}"
          disabled={locked}
          aria-pressed={isLeftActive}
          aria-label={leftCellAriaLabel}
          data-area-cell="left"
          data-area-tone={leftTone}
          onclick={() => handleSelectRegion('left')}
          onkeydown={(event) => handleCellKeydown(event, 'left')}
        >
          {#if visualState.revealProof}
            {#if puzzle.isNegativeFactor}
              {@render coralCrosshatchPattern(`${safeId}-coral-left`)}
              <span class="area-cell-val" data-area-revealed-term="left">
                <MathExpression exprKey={puzzle.correctLeft} {renderedMathMap} size="lg" />
              </span>
              <span class="area-cell-note" data-area-proof-note="left">
                {puzzle.leftProofNote}
              </span>
            {:else}
              <div class="area-mini-rows" data-area-rows="left">
                {#each positiveRowIndices as rowIdx (rowIdx)}
                  <div class="area-mini-row">
                    <AlgebraTileCanvas
                      mode="rack"
                      items={positiveLeftRowItems}
                      compact={true}
                      centered={true}
                    />
                  </div>
                {/each}
              </div>
              <div class="area-proof-pill area-proof-pill--leaf" data-area-revealed-term="left">
                <MathExpression exprKey={puzzle.correctLeft} {renderedMathMap} size="sm" />
              </div>
            {/if}
          {:else}
            <span class="area-cell-tag">{isLeftActive ? 'Active' : 'Left'}</span>
            {#if visualState.leftPick !== null}
              <span class="area-cell-val" data-area-picked-term="left">
                <MathExpression exprKey={visualState.leftPick} {renderedMathMap} size="lg" />
              </span>
            {:else}
              <span class="area-cell-placeholder" aria-hidden="true">?</span>
            {/if}
          {/if}
        </button>

        <button
          type="button"
          id="{safeId}-cell-right"
          class="area-cell {resolveCellToneClass(
            rightTone,
            visualState.rightPick !== null,
            isRightActive,
          )}"
          class:area-cell--flip-reveal={visualState.areaGeometry.polarityFlipRevealed &&
            commitAnimKey > 0}
          disabled={locked}
          aria-pressed={isRightActive}
          aria-label={rightCellAriaLabel}
          data-area-cell="right"
          data-area-tone={rightTone}
          onclick={() => handleSelectRegion('right')}
          onkeydown={(event) => handleCellKeydown(event, 'right')}
        >
          {#if visualState.revealProof}
            {#if puzzle.isNegativeFactor}
              {@render skyHatchPattern(`${safeId}-sky-right`)}
              <span class="area-cell-val" data-area-revealed-term="right">
                <MathExpression exprKey={puzzle.correctRight} {renderedMathMap} size="lg" />
              </span>
              <span class="area-cell-note" data-area-proof-note="right" data-sign-flip-note="true">
                {puzzle.rightProofNote}
              </span>
            {:else}
              {@render skyHatchPattern(`${safeId}-sky-right`)}
              <div class="area-mini-rows" data-area-rows="right">
                {#each positiveRowIndices as rowIdx (rowIdx)}
                  <div class="area-mini-row">
                    <AlgebraTileCanvas
                      mode="rack"
                      items={positiveRightRowItems}
                      compact={true}
                      centered={true}
                    />
                  </div>
                {/each}
              </div>
              <div class="area-proof-pill" data-area-revealed-term="right">
                <MathExpression exprKey={puzzle.correctRight} {renderedMathMap} size="sm" />
              </div>
            {/if}
          {:else}
            <span class="area-cell-tag">{isRightActive ? 'Active' : 'Right'}</span>
            {#if visualState.rightPick !== null}
              <span class="area-cell-val" data-area-picked-term="right">
                <MathExpression exprKey={visualState.rightPick} {renderedMathMap} size="lg" />
              </span>
            {:else}
              <span class="area-cell-placeholder" aria-hidden="true">?</span>
            {/if}
          {/if}
        </button>
      </div>

      <div
        class="area-result-slot"
        data-area-result-visible={visualState.revealProof ? 'true' : 'false'}
      >
        {#if visualState.revealProof}
          <div class="area-proof-pill area-proof-pill--leaf" data-area-result-proof="true">
            {#if resultProofMode.kind === 'single'}
              <MathExpression exprKey={resultProofMode.key} {renderedMathMap} size="md" />
            {:else}
              <MathExpression exprKey={resultProofMode.leftKey} {renderedMathMap} size="md" />
              <span class="area-eq-sep" aria-hidden="true">=</span>
              <MathExpression exprKey={resultProofMode.rightKey} {renderedMathMap} size="md" />
            {/if}
          </div>
        {:else}
          <span class="area-result-placeholder" aria-hidden="true"></span>
        {/if}
      </div>
    </div>
  </div>
{/if}

{#if showControls}
  <div class="area-controls-root {className}">
    <div class="area-picker-bar" data-area-picker="true">
      <div
        class="area-picker-head"
        class:is-hidden-locked={locked}
        aria-hidden={locked}
        data-area-picker-head="true"
      >
        <span class="area-picker-pill">{activeIsLeft ? 'Left region' : 'Right region'}</span>
        <span>Tap either box above to switch</span>
      </div>

      <div
        class="picker-keys"
        role="group"
        aria-label={activeIsLeft ? 'Left region term choices' : 'Right region term choices'}
      >
        {#each activeOptions as opt, idx (opt)}
          {@const isSel = activeCurrentPick === opt}
          <button
            type="button"
            id="{safeId}-opt-{idx}"
            class="kc-btn keycap-sm {resolvePickerVariantClass(opt)}"
            disabled={locked}
            aria-pressed={isSel}
            data-area-option={opt}
            data-area-option-region={visualState.activeRegion}
            onclick={() => handlePickOption(opt)}
            onkeydown={(event) => handleOptionKeydown(event, idx, activeOptions.length)}
          >
            <MathExpression exprKey={opt} {renderedMathMap} size="sm" />
          </button>
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  .area-visual-root,
  .area-controls-root {
    --area-neg-bg: #fde8e8;
    --area-neg-border: #b91c1c;
    --area-neg-ink: #7f1d1d;
    --area-sky-hatch-stroke: rgba(20, 138, 207, 0.24);
    --area-coral-hatch-stroke: rgba(220, 38, 38, 0.28);

    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  :global([data-theme='dark']) .area-visual-root,
  :global([data-theme='dark']) .area-controls-root {
    --area-neg-bg: #2f171b;
    --area-neg-border: #f87171;
    --area-neg-ink: #fecaca;
    --area-sky-hatch-stroke: rgba(100, 210, 255, 0.26);
    --area-coral-hatch-stroke: rgba(248, 113, 113, 0.36);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .area-visual-root,
    :global(:root:not([data-theme='light'])) .area-controls-root {
      --area-neg-bg: #2f171b;
      --area-neg-border: #f87171;
      --area-neg-ink: #fecaca;
      --area-sky-hatch-stroke: rgba(100, 210, 255, 0.26);
      --area-coral-hatch-stroke: rgba(248, 113, 113, 0.36);
    }
  }

  .area-stage {
    width: 100%;
    max-width: 560px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
  }

  .area-grid {
    width: 100%;
    display: grid;
    grid-template-columns: 60px 1.45fr 1fr;
    grid-template-rows: 38px minmax(144px, auto);
    gap: 7px;
    align-items: stretch;
  }

  .area-corner {
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .area-header-pill {
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 10px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    color: var(--color-text);
    font-size: 17px;
    font-weight: 700;
  }

  .area-header-pill--leaf {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }

  .area-header-pill--sky {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .area-header-pill--neg {
    background-color: var(--area-neg-bg);
    border: 1.5px dashed var(--area-neg-border);
    color: var(--area-neg-ink);
  }

  .area-cell {
    position: relative;
    min-height: 144px;
    border-radius: 14px;
    background-color: var(--color-surface);
    color: var(--color-text);
    border: 2px solid var(--color-btn-outline-border);
    padding: 10px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 6px;
    overflow: hidden;
    text-align: center;
    cursor: pointer;
    transition:
      border-color 140ms ease,
      background-color 160ms ease,
      box-shadow 140ms ease,
      transform 80ms ease;
  }

  .area-cell:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .area-cell:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 2px;
  }

  .area-cell:disabled {
    cursor: default;
  }

  .area-cell--active {
    border-color: var(--color-brand-border);
    box-shadow: 0 0 0 2.5px var(--color-brand);
    background-color: var(--color-brand-subtle);
  }

  .area-cell--filled {
    border-color: var(--color-btn-selected-border);
    background-color: var(--color-surface);
  }

  .area-cell--filled.area-cell--active {
    background-color: var(--color-brand-subtle);
  }

  /* Neutral amber highlight applied equally to both cells on Attempt-1 misses. */
  .area-cell--miss {
    border-color: var(--color-miss-border);
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
    box-shadow: none;
  }

  .area-cell--leaf {
    border-color: var(--manip-a-rim);
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    box-shadow: none;
  }

  .area-cell--sky {
    border-color: var(--manip-b-rim);
    background-color: var(--color-info-subtle);
    color: var(--color-info-fg);
    box-shadow: none;
  }

  .area-cell--neg {
    border: 2px dashed var(--area-neg-border);
    background-color: var(--area-neg-bg);
    color: var(--area-neg-ink);
    box-shadow: none;
  }

  .area-cell--flip-reveal {
    animation: area-polarity-flip 360ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  @keyframes area-polarity-flip {
    0% {
      transform: scaleX(1);
    }
    48% {
      transform: scaleX(0.06);
    }
    100% {
      transform: scaleX(1);
    }
  }

  .area-pattern-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
    z-index: 1;
  }

  .area-cell-tag {
    position: absolute;
    top: 7px;
    left: 8px;
    padding: 1px 8px;
    border-radius: 999px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text-muted);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    z-index: 2;
  }

  .area-cell--active .area-cell-tag {
    background-color: var(--color-brand);
    color: var(--color-brand-fg);
    border-color: var(--color-btn-primary-border);
  }

  .area-cell-val {
    position: relative;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .area-cell-placeholder {
    position: relative;
    z-index: 2;
    font-family: var(--font-display);
    font-size: 24px;
    font-weight: 700;
    color: var(--color-text-muted);
    line-height: 1.1;
  }

  .area-cell--miss .area-cell-placeholder {
    color: var(--color-miss-fg);
  }

  .area-cell-note {
    position: relative;
    z-index: 2;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    color: inherit;
    text-align: center;
    line-height: 1.2;
  }

  .area-mini-rows {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: center;
  }

  .area-mini-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }

  .area-mini-rows :global(.tile-rack) {
    min-height: 0;
    gap: 4px;
  }

  /* Keep unfolded area-row tiles compact and non-integer (~2.42:1) so cell height stays locked. */
  .area-mini-rows :global(.alg-tile--x-pos) {
    width: 58px;
    height: 24px;
    font-size: 14px;
  }

  .area-mini-rows :global(.alg-tile--one-pos) {
    width: 24px;
    height: 24px;
    font-size: 14px;
  }

  .area-proof-pill {
    position: relative;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 28px;
    padding: 3px 12px;
    border-radius: 999px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    background-color: var(--color-surface);
    color: var(--color-text);
    border: 1.5px solid var(--color-border);
  }

  .area-proof-pill--leaf {
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    border-color: var(--color-success-border);
  }

  .area-eq-sep {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    line-height: 1;
  }

  /* Reserve vertical space so revealing the sum pill causes zero layout shift. */
  .area-result-slot {
    min-height: 34px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .area-result-placeholder {
    display: inline-block;
    min-height: 30px;
    visibility: hidden;
  }

  .area-picker-bar {
    width: 100%;
    max-width: 520px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .area-picker-head {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
    min-height: 28px;
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
  }

  /* Reserve header geometry when controls lock to keep vertical CLS at 0px. */
  .area-picker-head.is-hidden-locked {
    visibility: hidden;
  }

  .area-picker-pill {
    display: inline-flex;
    align-items: center;
    padding: 2px 10px;
    border-radius: 999px;
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    font-size: 14px;
    font-weight: 700;
  }

  .picker-keys {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
  }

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

  .keycap-sm {
    min-width: 64px;
    min-height: 44px;
    padding: 0 14px 2px;
    font-size: 16px;
    border-radius: 11px;
  }

  @media (max-width: 640px) {
    .area-grid {
      grid-template-columns: 48px 1.4fr 1fr;
      grid-template-rows: 36px minmax(140px, auto);
      gap: 6px;
    }

    .area-cell {
      min-height: 140px;
      padding: 8px;
      gap: 5px;
    }

    .area-picker-head {
      gap: 6px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .area-stage {
      gap: 4px;
    }

    .area-grid {
      grid-template-columns: 52px 1.45fr 1fr;
      grid-template-rows: 32px minmax(120px, auto);
      gap: 5px;
    }

    .area-cell {
      min-height: 120px;
      padding: 6px 8px;
      gap: 4px;
    }

    .area-mini-rows {
      gap: 3px;
    }

    .area-mini-rows :global(.alg-tile--x-pos) {
      width: 52px;
      height: 22px;
      font-size: 14px;
    }

    .area-mini-rows :global(.alg-tile--one-pos) {
      width: 22px;
      height: 22px;
      font-size: 14px;
    }

    .area-mini-rows :global(.tile-rack) {
      min-height: 22px;
      gap: 4px;
    }

    .area-proof-pill {
      min-height: 26px;
      padding: 2px 10px;
    }

    .area-result-slot {
      min-height: 28px;
    }

    .area-result-placeholder {
      min-height: 26px;
    }

    .area-picker-bar {
      gap: 6px;
    }

    .picker-keys {
      gap: 6px;
    }

    .keycap-sm {
      min-width: 56px;
      min-height: 44px;
      padding: 0 11px 2px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .area-cell,
    .kc-btn {
      transition: none;
    }

    .area-cell--flip-reveal {
      animation: none;
    }

    .kc-btn:active:not(:disabled) {
      transform: none;
    }
  }
</style>
