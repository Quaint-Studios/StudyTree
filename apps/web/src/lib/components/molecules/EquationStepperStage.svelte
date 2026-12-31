<script lang="ts">
  import { computeSignedZeroPairGeometry } from '#lib/domain/exercises/prealgebra/geometry.ts';
  import type {
    EquationStepActionSpec,
    EquationStepperPuzzleSpec,
    PreAlgebraFeedbackOutcome,
    PreAlgebraTileKind,
    PreAlgebraVisualState,
    ScaleGhostSpec,
    SignedZeroPairGeometry,
    SignedZeroPairItem,
  } from '#lib/domain/exercises/prealgebra/types.ts';
  import MathExpression from '#lib/components/atoms/MathExpression.svelte';
  import PanBalanceSvg from '#lib/components/molecules/PanBalanceSvg.svelte';

  type StepperVisualState = Extract<PreAlgebraVisualState, { readonly kind: 'equation-stepper' }>;

  type Props = {
    puzzle: EquationStepperPuzzleSpec;
    visualState: StepperVisualState;
    section?: 'both' | 'visual' | 'controls';
    idPrefix?: string;
    renderedMathMap: Readonly<Record<string, string>>;
    locked?: boolean;
    feedbackOutcome?: PreAlgebraFeedbackOutcome | null;
    canSubmit?: boolean;
    activeGhost?: ScaleGhostSpec | null;
    scaleGhostKey?: number;
    stepAnimKey?: number;
    showTransitionBadge?: boolean;
    onSelectAction?: (actionId: string) => void;
    onResetPuzzle?: () => void;
    onApplyStep?: () => void;
    class?: string;
  };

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

  function defaultTileLabel(kind: PreAlgebraTileKind): string {
    switch (kind) {
      case 'x-pos':
        return 'x';
      case 'one-pos':
        return '1';
      case 'x-neg':
        return '-x';
      case 'one-neg':
        return '-1';
    }
  }

  function defaultTileAriaLabel(kind: PreAlgebraTileKind): string {
    switch (kind) {
      case 'x-pos':
        return 'positive x-bar';
      case 'one-pos':
        return 'positive 1-tile';
      case 'x-neg':
        return 'negative x-bar';
      case 'one-neg':
        return 'negative 1-tile';
    }
  }

  function describeSignedSide(items: readonly SignedZeroPairItem[]): string {
    let xPos = 0;
    let xNeg = 0;
    let onePos = 0;
    let oneNeg = 0;
    for (const item of items) {
      if (item.cancelled) {
        continue;
      }
      if (item.kind === 'x-pos') xPos += 1;
      else if (item.kind === 'x-neg') xNeg += 1;
      else if (item.kind === 'one-pos') onePos += 1;
      else oneNeg += 1;
    }
    const parts: string[] = [];
    if (xPos > 0) parts.push(`${xPos} positive ${xPos === 1 ? 'x-bar' : 'x-bars'}`);
    if (xNeg > 0) parts.push(`${xNeg} negative ${xNeg === 1 ? 'x-bar' : 'x-bars'}`);
    if (onePos > 0) parts.push(`${onePos} positive ${onePos === 1 ? '1-tile' : '1-tiles'}`);
    if (oneNeg > 0) parts.push(`${oneNeg} negative ${oneNeg === 1 ? '1-tile' : '1-tiles'}`);
    return parts.length > 0 ? parts.join(' and ') : 'zero';
  }

  let {
    puzzle,
    visualState,
    section = 'both',
    idPrefix,
    renderedMathMap,
    locked = false,
    feedbackOutcome = null,
    canSubmit = false,
    activeGhost = null,
    scaleGhostKey = 0,
    stepAnimKey = 0,
    showTransitionBadge = true,
    onSelectAction,
    onResetPuzzle,
    onApplyStep,
    class: className = '',
  }: Props = $props();

  const rawId = $props.id();
  const safeId = $derived((idPrefix ?? rawId).replace(/[^a-zA-Z0-9_-]/g, ''));
  const svgPatternPrefix = $derived(rawId.replace(/[^a-zA-Z0-9_-]/g, ''));

  const showVisual = $derived(section === 'both' || section === 'visual');
  const showControls = $derived(section === 'both' || section === 'controls');

  const activeNode = $derived(puzzle.nodes[visualState.currentNodeId]);
  const hasBalanceAbove = $derived(
    visualState.visualMode === 'pan-balance' || visualState.visualMode === 'linked-pan',
  );
  const visibleHistory = $derived(visualState.stepHistory.slice(-3));

  const resolvedSignedGeometry = $derived.by<SignedZeroPairGeometry | null>(() => {
    if (visualState.visualMode !== 'signed-zero-pair') {
      return null;
    }
    if (visualState.signedZeroPairGeometry) {
      return visualState.signedZeroPairGeometry;
    }
    return computeSignedZeroPairGeometry({
      leftXPos: activeNode?.left?.x ?? 0,
      leftOnes: activeNode?.left?.ones ?? 0,
      rightOnes: activeNode?.right?.ones ?? 0,
      cancelledOnePairs: activeNode?.left?.cancelledPairs ?? 0,
    });
  });

  const activeLeftSignedItems = $derived(
    resolvedSignedGeometry
      ? resolvedSignedGeometry.leftItems.filter((item) => !item.cancelled)
      : [],
  );

  const cancelledLeftSignedItems = $derived(
    resolvedSignedGeometry ? resolvedSignedGeometry.leftItems.filter((item) => item.cancelled) : [],
  );

  const activeRightSignedItems = $derived(
    resolvedSignedGeometry
      ? resolvedSignedGeometry.rightItems.filter((item) => !item.cancelled)
      : [],
  );

  const cancelledZeroPairLabel = $derived.by(() => {
    const count = resolvedSignedGeometry?.cancelledPairCount ?? 0;
    return `${count} ${count === 1 ? 'zero-pair' : 'zero-pairs'} cancelled`;
  });

  const signedRailAriaLabel = $derived.by(() => {
    if (!resolvedSignedGeometry) {
      return '';
    }
    const leftDesc = describeSignedSide(resolvedSignedGeometry.leftItems);
    const rightDesc = describeSignedSide(resolvedSignedGeometry.rightItems);
    const cancelledCount = resolvedSignedGeometry.cancelledPairCount;
    const cancelSuffix =
      cancelledCount > 0
        ? `, ${cancelledCount} ${cancelledCount === 1 ? 'zero-pair' : 'zero-pairs'} cancelled`
        : '';
    return `Signed tile equation: left side holds ${leftDesc}, equals right side holding ${rightDesc}${cancelSuffix}`;
  });

  const pendingSubstitutionSides = $derived.by(() => {
    const startEq = puzzle.nodes[puzzle.startNodeId]?.equationKey ?? '';
    const fallbackSides = splitEquationSides(startEq);
    const leftKey = puzzle.subLeftPendingKey ?? fallbackSides?.lhs ?? null;
    const rightKey = puzzle.subRightPendingKey ?? fallbackSides?.rhs ?? null;
    if (!leftKey || !rightKey) {
      return null;
    }
    return { leftKey, rightKey };
  });

  const showStepReset = $derived(
    visualState.stepHistory.length > 0 && !visualState.isSolvedNode && !locked,
  );

  function focusById(id: string) {
    if (typeof document === 'undefined') {
      return;
    }
    const target = document.getElementById(id);
    if (target instanceof HTMLElement) {
      target.focus({ preventScroll: true });
    }
  }

  function handleSelectAction(actionId: string) {
    if (locked) {
      return;
    }
    onSelectAction?.(actionId);
  }

  function handleStepActionKeydown(
    event: KeyboardEvent,
    index: number,
    actions: readonly EquationStepActionSpec[],
  ) {
    if (locked || actions.length === 0) {
      return;
    }
    if (event.key === 'Enter') {
      const current = actions[index];
      if (current && visualState.selectedActionId === current.id && canSubmit) {
        event.preventDefault();
        event.stopPropagation();
        onApplyStep?.();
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
      focusById(`${safeId}-act-${nextIndex}`);
    }
  }
</script>

{#snippet skyHatchPattern(patternId: string)}
  <svg class="signed-tile__pattern" aria-hidden="true" focusable="false">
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
          stroke="var(--stepper-sky-hatch-stroke)"
          stroke-width="1.8"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#{patternId})" />
  </svg>
{/snippet}

{#snippet coralCrosshatchPattern(patternId: string)}
  <svg class="signed-tile__pattern" aria-hidden="true" focusable="false">
    <defs>
      <pattern id={patternId} width="7" height="7" patternUnits="userSpaceOnUse">
        <path
          d="M0 7 L7 0 M-1 1 L1 -1 M6 8 L8 6 M0 0 L7 7 M-1 6 L1 8 M6 -1 L8 1"
          stroke="var(--stepper-coral-hatch-stroke)"
          stroke-width="1.1"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#{patternId})" />
  </svg>
{/snippet}

{#snippet signedTile(item: SignedZeroPairItem)}
  <span
    class="signed-tile signed-tile--{item.kind}"
    class:signed-tile--cancelled={item.cancelled}
    data-signed-tile-id={item.id}
    data-tile-kind={item.kind}
    data-tile-cancelled={item.cancelled ? 'true' : 'false'}
    data-tile-final-opacity={String(item.finalOpacity)}
    role={item.cancelled ? undefined : 'img'}
    aria-label={item.cancelled ? undefined : defaultTileAriaLabel(item.kind)}
    aria-hidden={item.cancelled ? 'true' : undefined}
  >
    {#if item.kind === 'one-pos'}
      {@render skyHatchPattern(`${svgPatternPrefix}-sky-${item.id}`)}
    {:else if item.kind === 'x-neg' || item.kind === 'one-neg'}
      {@render coralCrosshatchPattern(`${svgPatternPrefix}-coral-${item.id}`)}
    {/if}
    <span class="signed-tile__label" aria-hidden="true">{defaultTileLabel(item.kind)}</span>
  </span>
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
    class:eq-row--step-enter={rowVariant !== 'past' && stepAnimKey > 0}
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

{#if showVisual}
  <div
    class="stepper-stage {className}"
    class:stepper-stage--has-balance={hasBalanceAbove}
    class:stepper-stage--solved={visualState.isSolvedNode}
    data-stepper-mode={visualState.visualMode}
    data-stepper-node={visualState.currentNodeId}
  >
    {#if showTransitionBadge && puzzle.transitionBadge}
      <span class="stepper-transition-badge" data-transition-badge="true">
        {puzzle.transitionBadge}
      </span>
    {/if}

    {#if hasBalanceAbove && visualState.kinematics && visualState.leftPanLayout && visualState.rightPanLayout}
      <div class="stepper-upper">
        <div class="balance-svg-wrap">
          <PanBalanceSvg
            kinematics={visualState.kinematics}
            leftPanLayout={visualState.leftPanLayout}
            rightPanLayout={visualState.rightPanLayout}
            ghost={activeGhost}
            animKey={scaleGhostKey}
          />
        </div>
      </div>
    {:else if visualState.visualMode === 'signed-zero-pair' && resolvedSignedGeometry}
      <div
        class="signed-rail"
        role="region"
        aria-label={signedRailAriaLabel}
        data-signed-zero-pair-rail="true"
        data-cancelled-pair-count={resolvedSignedGeometry.cancelledPairCount}
      >
        <div class="signed-side" data-signed-side="left">
          <span class="signed-side-title">Left side</span>
          <div class="signed-tile-rack">
            {#each activeLeftSignedItems as item (item.id)}
              {@render signedTile(item)}
            {/each}
            {#if cancelledLeftSignedItems.length > 0}
              {#key stepAnimKey}
                <div
                  class="signed-zp-cancelled"
                  data-signed-zp-cancelled="true"
                  data-cancelled-pairs={resolvedSignedGeometry.cancelledPairCount}
                >
                  <span class="signed-zp-ghosts" aria-hidden="true">
                    {#each cancelledLeftSignedItems as item (item.id)}
                      {@render signedTile(item)}
                    {/each}
                  </span>
                  <span class="signed-zp-chip" data-signed-zp-chip="true">
                    {cancelledZeroPairLabel}
                  </span>
                </div>
              {/key}
            {/if}
          </div>
        </div>

        <div class="signed-eq-hub" aria-hidden="true">=</div>

        <div class="signed-side" data-signed-side="right">
          <span class="signed-side-title">Right side</span>
          <div class="signed-tile-rack">
            {#each activeRightSignedItems as item (item.id)}
              {@render signedTile(item)}
            {/each}
          </div>
        </div>
      </div>
    {:else if visualState.visualMode === 'symbolic-only'}
      {#if visualState.showSubstitutionProof && visualState.substitutionKey}
        <div class="sub-check-bar" data-substitution-check="true">
          <span>Substitution check:</span>
          <MathExpression exprKey={visualState.substitutionKey} {renderedMathMap} size="md" />
        </div>
      {:else if pendingSubstitutionSides}
        <div class="sub-check-bar sub-check-bar--pending" data-substitution-check="pending">
          <span>Left:</span>
          <MathExpression exprKey={pendingSubstitutionSides.leftKey} {renderedMathMap} size="sm" />
          <span aria-hidden="true">|</span>
          <span>Right:</span>
          <MathExpression exprKey={pendingSubstitutionSides.rightKey} {renderedMathMap} size="sm" />
        </div>
      {/if}
    {/if}

    <div class="eq-tape" aria-label="Equation steps" data-eq-tape="true">
      {#each visibleHistory as entry, hIdx (`${entry.nodeId}-${hIdx}`)}
        {@render eqTapeRow(entry.equationKey, entry.opTag, 'past', 'sm', null)}
      {/each}
      {#key `${visualState.currentNodeId}-${stepAnimKey}`}
        {@render eqTapeRow(
          visualState.currentEquationKey,
          null,
          visualState.isSolvedNode ? 'solved' : 'active',
          'lg',
          visualState.isSolvedNode ? null : visualState.armedPreviewText,
        )}
      {/key}
    </div>

    {#if visualState.visualMode !== 'symbolic-only' && visualState.showSubstitutionProof && visualState.substitutionKey}
      <div class="sub-check-bar" data-substitution-check="true">
        <span>Substitution check:</span>
        <MathExpression exprKey={visualState.substitutionKey} {renderedMathMap} size="sm" />
      </div>
    {/if}
  </div>
{/if}

{#if showControls}
  <div class="stepper-controls-root {className}">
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
          id="{safeId}-reset"
          class="kc-btn kc-btn--outline kc-btn--quiet stepper-reset-btn"
          onclick={() => onResetPuzzle?.()}
        >
          Start Over
        </button>
      {/if}
    </div>

    {#if activeNode && !visualState.isSolvedNode}
      <div
        class="step-actions-grid"
        class:step-actions-grid--3={activeNode.actions.length === 3}
        class:step-actions-grid--4={activeNode.actions.length >= 4}
        role="group"
        aria-label="Equation step choices"
      >
        {#each activeNode.actions as act, idx (act.id)}
          {@const isSelected = visualState.selectedActionId === act.id}
          {@const stepVariant =
            locked && feedbackOutcome === 'retry' && isSelected
              ? 'kc-btn--miss'
              : isSelected
                ? 'kc-btn--selected'
                : 'kc-btn--outline'}
          <button
            type="button"
            id="{safeId}-act-{idx}"
            class="kc-btn step-btn {stepVariant}"
            disabled={locked}
            aria-pressed={isSelected}
            data-step-action={act.id}
            data-step-armed={isSelected ? 'true' : 'false'}
            onclick={() => handleSelectAction(act.id)}
            onkeydown={(event) => handleStepActionKeydown(event, idx, activeNode.actions)}
          >
            {act.label}
          </button>
        {/each}
      </div>
    {/if}
  </div>
{/if}

<style>
  .stepper-stage,
  .stepper-controls-root {
    --stepper-manip-a-ink: #0d2806;
    --stepper-manip-b-ink: #072438;
    --stepper-sky-hatch-stroke: rgba(255, 255, 255, 0.44);
    --stepper-neg-bg: #fde8e8;
    --stepper-neg-border: #b91c1c;
    --stepper-neg-ink: #7f1d1d;
    --stepper-coral-hatch-stroke: rgba(220, 38, 38, 0.28);
    --stepper-font-math: 'Cambria Math', 'STIX Two Math', Georgia, 'Times New Roman', serif;
  }

  :global([data-theme='dark']) .stepper-stage,
  :global([data-theme='dark']) .stepper-controls-root {
    --stepper-manip-b-ink: #061c2c;
    --stepper-sky-hatch-stroke: rgba(15, 17, 21, 0.3);
    --stepper-neg-bg: #2f171b;
    --stepper-neg-border: #f87171;
    --stepper-neg-ink: #fecaca;
    --stepper-coral-hatch-stroke: rgba(248, 113, 113, 0.36);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .stepper-stage,
    :global(:root:not([data-theme='light'])) .stepper-controls-root {
      --stepper-manip-b-ink: #061c2c;
      --stepper-sky-hatch-stroke: rgba(15, 17, 21, 0.3);
      --stepper-neg-bg: #2f171b;
      --stepper-neg-border: #f87171;
      --stepper-neg-ink: #fecaca;
      --stepper-coral-hatch-stroke: rgba(248, 113, 113, 0.36);
    }
  }

  .stepper-stage {
    width: 100%;
    max-width: 620px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .stepper-controls-root {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  .stepper-transition-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-height: 30px;
    padding: 4px 12px;
    border-radius: 999px;
    background-color: var(--color-info-subtle);
    border: 1px solid var(--color-info-border);
    color: var(--color-info-fg);
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.2;
  }

  .stepper-upper {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }

  .balance-svg-wrap {
    width: 100%;
    max-width: 492px;
    position: relative;
    z-index: 10;
    display: flex;
    justify-content: center;
  }

  /* Two-Column Dual-Cue Signed Zero-Pair Tile Rail */
  .signed-rail {
    width: 100%;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 42px minmax(0, 1fr);
    align-items: center;
    gap: 8px;
    padding: 12px 14px;
    border-radius: 16px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
  }

  .signed-side {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .signed-side-title {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-muted);
    line-height: 1.2;
  }

  .signed-eq-hub {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    background-color: var(--color-success-subtle);
    border: 1.5px solid var(--color-success-border);
    color: var(--color-success-fg);
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    margin: 0 auto;
    flex-shrink: 0;
  }

  .signed-tile-rack {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 36px;
    width: 100%;
  }

  .signed-tile {
    position: relative;
    z-index: 10;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 7px;
    font-family: var(--stepper-font-math);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    flex-shrink: 0;
  }

  .signed-tile__label {
    position: relative;
    z-index: 2;
    line-height: 1;
    pointer-events: none;
    white-space: nowrap;
  }

  .signed-tile__pattern {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
    z-index: 1;
  }

  /* Non-integer 2.4:1 ratio on x-bars so variable bars stay visually distinct from 1-tiles. */
  .signed-tile--x-pos {
    width: 72px;
    height: 30px;
    font-size: 16px;
    font-style: italic;
    color: var(--stepper-manip-a-ink);
    background: linear-gradient(180deg, var(--manip-a-top) 0%, var(--manip-a-bot) 100%);
    border: 1.5px solid var(--manip-a-rim);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.24),
      inset 0 -2px 0 var(--manip-a-lip);
  }

  .signed-tile--one-pos {
    width: 30px;
    height: 30px;
    font-size: 14px;
    font-family: var(--font-sans);
    color: var(--stepper-manip-b-ink);
    background: linear-gradient(180deg, var(--manip-b-top) 0%, var(--manip-b-bot) 100%);
    border: 1.5px solid var(--manip-b-rim);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.24),
      inset 0 -2px 0 var(--manip-b-lip);
  }

  .signed-tile--x-neg {
    width: 72px;
    height: 30px;
    font-size: 16px;
    color: var(--stepper-neg-ink);
    background-color: var(--stepper-neg-bg);
    border: 1.5px dashed var(--stepper-neg-border);
    box-shadow: inset 0 -2px 0 rgba(185, 28, 28, 0.2);
  }

  .signed-tile--one-neg {
    width: 30px;
    height: 30px;
    font-size: 14px;
    font-family: var(--font-sans);
    color: var(--stepper-neg-ink);
    background-color: var(--stepper-neg-bg);
    border: 1.5px dashed var(--stepper-neg-border);
    box-shadow: inset 0 -2px 0 rgba(185, 28, 28, 0.2);
  }

  .signed-zp-cancelled {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  .signed-zp-ghosts {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    display: inline-flex;
    align-items: center;
    gap: 2px;
    width: 0;
    height: 0;
    overflow: hidden;
    pointer-events: none;
  }

  .signed-tile--cancelled {
    opacity: 0;
    pointer-events: none;
    animation: signed-zp-vanish 380ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  @keyframes signed-zp-vanish {
    0% {
      opacity: 1;
      transform: scale(1);
    }
    100% {
      opacity: 0;
      transform: scale(0.6);
    }
  }

  .signed-zp-chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 3px 10px;
    border-radius: 999px;
    background-color: var(--color-success-subtle);
    border: 1px solid var(--color-success-border);
    color: var(--color-success-fg);
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.2;
    white-space: nowrap;
  }

  /* Stationary-Center Equals Equation Tape */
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
    z-index: 30;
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

  .eq-row--step-enter {
    animation: eq-row-drop 260ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  @keyframes eq-row-drop {
    0% {
      opacity: 0.25;
      transform: translateY(-5px);
    }
    100% {
      opacity: 1;
      transform: translateY(0px);
    }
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
    font-family: var(--font-sans);
    font-size: 15px;
    font-weight: 700;
    z-index: 40;
  }

  .sub-check-bar--pending {
    background-color: var(--color-surface);
    border: 1.5px dashed var(--color-border);
    color: var(--color-text-secondary);
  }

  /* Step Controls & Action Pills */
  .stepper-controls-head {
    width: 100%;
    max-width: 580px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    flex-wrap: wrap;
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

  .kc-btn:active:not(:disabled) {
    transform: translateY(1.5px);
    box-shadow: inset 0 1.5px 2px rgba(0, 0, 0, 0.22);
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

  .kc-btn--quiet {
    min-height: 44px;
    padding: 0 14px 2px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    border-radius: 10px;
  }

  .step-btn {
    min-height: 48px;
    padding: 6px 14px 8px;
    font-size: 15px;
    white-space: normal;
    text-align: center;
  }

  /* Mobile Portrait */
  @media (max-width: 640px) {
    .stepper-stage {
      gap: 6px;
    }

    .signed-rail {
      grid-template-columns: minmax(0, 1fr) 30px minmax(0, 1fr);
      padding: 8px;
      gap: 5px;
    }

    .signed-eq-hub {
      width: 28px;
      height: 28px;
      font-size: 16px;
    }

    .signed-tile-rack {
      gap: 4px;
      min-height: 30px;
    }

    .signed-tile--x-pos,
    .signed-tile--x-neg {
      width: 64px;
      height: 27px;
      font-size: 15px;
    }

    .signed-tile--one-pos,
    .signed-tile--one-neg {
      width: 27px;
      height: 27px;
      font-size: 14px;
    }

    .eq-tape {
      padding: 6px 10px;
      gap: 3px;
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
  }

  /* Mobile Landscape 2-Column Split */
  @media (max-height: 480px) and (min-width: 560px) {
    .stepper-stage {
      gap: 4px;
    }

    /* Keep scale wide enough in landscape so 440x206 SVG labels stay >= 14px with zero overflow. */
    .balance-svg-wrap {
      max-width: 320px;
    }

    .signed-rail {
      padding: 5px 8px;
      gap: 6px;
    }

    .signed-side {
      gap: 3px;
    }

    .signed-tile-rack {
      gap: 3px;
      min-height: 24px;
    }

    .signed-tile--x-pos,
    .signed-tile--x-neg {
      width: 53px;
      height: 22px;
      font-size: 14px;
    }

    .signed-tile--one-pos,
    .signed-tile--one-neg {
      width: 22px;
      height: 22px;
      font-size: 14px;
    }

    .eq-tape {
      max-width: 100%;
      padding: 4px 10px;
      gap: 2px;
    }

    .eq-row {
      min-height: 22px;
    }

    .stepper-stage:not(.stepper-stage--has-balance) .eq-armed-slot--desktop {
      display: none;
    }

    .stepper-stage:not(.stepper-stage--has-balance) .eq-armed-row-mobile {
      display: flex;
      min-height: 22px;
    }

    .stepper-stage:not(.stepper-stage--has-balance) .eq-row--active {
      row-gap: 2px;
      padding: 2px 6px;
    }

    /* Cap visible past steps in landscape when a balance scale sits above the tape. */
    .stepper-stage--has-balance .eq-row--past:nth-last-child(n + 4) {
      display: none;
    }

    .stepper-stage--has-balance.stepper-stage--solved .eq-row--past:nth-last-child(n + 3) {
      display: none;
    }

    .sub-check-bar {
      padding: 3px 10px;
      gap: 6px;
      font-size: 14px;
    }

    .stepper-controls-head {
      justify-content: space-between;
    }

    .step-actions-grid,
    .step-actions-grid--4 {
      grid-template-columns: 1fr 1fr;
      gap: 5px;
    }

    .step-actions-grid--3 > :last-child {
      grid-column: 1 / -1;
    }

    .step-btn {
      min-height: 44px;
      padding: 4px 8px 5px;
      font-size: 14px;
      line-height: 1.15;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .kc-btn {
      transition: none;
    }

    .kc-btn:active:not(:disabled) {
      transform: none;
    }

    .signed-tile--cancelled {
      animation: none;
      opacity: 0;
    }

    .eq-row--step-enter {
      animation: none;
    }
  }
</style>
