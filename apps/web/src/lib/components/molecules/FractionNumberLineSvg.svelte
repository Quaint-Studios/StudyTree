<script lang="ts">
  import {
    NUMBER_LINE_ARC_VIEWBOX,
    type NumberLineGeometry,
    type NumberLineHopArcGeometry,
    type NumberLineStepDirection,
    type NumberLineTickGeometry,
    type TickMistakeGeometry,
  } from '#lib/domain/exercises/fractions/index.ts';
  import FractionExpression from '#lib/components/atoms/FractionExpression.svelte';

  type NumberLineVariant = 'number-line' | 'tick-mistake';

  type Props = {
    variant: NumberLineVariant;
    numberLineGeometry?: NumberLineGeometry | null;
    tickMistakeGeometry?: TickMistakeGeometry | null;
    targetNum?: number;
    targetDen?: number;
    pinFraction?: readonly [number, number];
    trueFraction?: readonly [number, number];
    pinPlaced?: boolean;
    pinValue?: number;
    interactive?: boolean;
    isMiss?: boolean;
    isCorrect?: boolean;
    showProofArcs?: boolean;
    commitAnimKey?: number;
    sliderId?: string;
    renderedMathMap?: Readonly<Record<string, string>>;
    onSetPos?: (value: number) => void;
    onStep?: (direction: NumberLineStepDirection, fine: boolean) => void;
    onSubmit?: () => void;
    onFeedbackEnter?: () => void;
    class?: string;
  };

  let {
    variant,
    numberLineGeometry = null,
    tickMistakeGeometry = null,
    targetNum = 1,
    targetDen = 2,
    pinFraction = [4, 5],
    trueFraction = [1, 4],
    pinPlaced = false,
    pinValue = 0,
    interactive = false,
    isMiss = false,
    isCorrect = false,
    showProofArcs = false,
    commitAnimKey = 0,
    sliderId,
    renderedMathMap = {},
    onSetPos,
    onStep,
    onSubmit,
    onFeedbackEnter,
    class: className = '',
  }: Props = $props();

  const targetExpr = $derived(`${targetNum}/${targetDen}`);
  const pinFractionExpr = $derived(`${pinFraction[0]}/${pinFraction[1]}`);
  const trueFractionExpr = $derived(`${trueFraction[0]}/${trueFraction[1]}`);

  const activeEndpoints = $derived<readonly NumberLineTickGeometry[]>(
    variant === 'number-line'
      ? (numberLineGeometry?.endpoints ?? [])
      : (tickMistakeGeometry?.endpoints ?? []),
  );

  const activeHopArcs = $derived<readonly NumberLineHopArcGeometry[]>(
    variant === 'number-line'
      ? (numberLineGeometry?.hopArcs ?? [])
      : (tickMistakeGeometry?.hopArcs ?? []),
  );

  let railEl = $state<HTMLDivElement | null>(null);
  let dragging = false;

  function updatePinFromClientX(clientX: number) {
    if (!railEl || !numberLineGeometry) {
      return;
    }
    const rect = railEl.getBoundingClientRect();
    if (rect.width <= 0) {
      return;
    }
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    onSetPos?.(ratio * numberLineGeometry.maxVal);
  }

  function handlePointerDown(event: PointerEvent) {
    if (variant !== 'number-line' || !interactive || !railEl) {
      return;
    }
    event.preventDefault();
    dragging = true;
    if (typeof railEl.setPointerCapture === 'function') {
      try {
        railEl.setPointerCapture(event.pointerId);
      } catch {
        // Ignore pointer capture errors on synthetic browser events.
      }
    }
    updatePinFromClientX(event.clientX);
  }

  function handlePointerMove(event: PointerEvent) {
    if (!dragging || variant !== 'number-line' || !interactive) {
      return;
    }
    updatePinFromClientX(event.clientX);
  }

  function handlePointerUp() {
    dragging = false;
  }

  function handlePointerCancel() {
    dragging = false;
  }

  function handleSliderKeydown(event: KeyboardEvent) {
    if (variant !== 'number-line' || !numberLineGeometry) {
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      if (interactive) {
        if (pinPlaced) {
          onSubmit?.();
        }
      } else {
        onFeedbackEnter?.();
      }
      return;
    }

    if (!interactive) {
      return;
    }

    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      onStep?.('right', event.shiftKey);
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      onStep?.('left', event.shiftKey);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      event.stopPropagation();
      onStep?.('home', false);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      onStep?.('end', false);
    }
  }
</script>

<div class="nl-stage {className}" data-nl-variant={variant}>
  <div class="nl-top-lane">
    {#if variant === 'number-line' && numberLineGeometry}
      {#if showProofArcs && numberLineGeometry.targetPct !== null}
        {#key commitAnimKey}
          {#if numberLineGeometry.maxVal === 2 && numberLineGeometry.wholePillLabel}
            <div
              class="proof-pill proof-pill--leaf proof-pill--fade"
              style:left="25%"
              data-nl-proof-pill="whole"
            >
              {numberLineGeometry.wholePillLabel}
            </div>
          {/if}
          <div
            class="proof-pill proof-pill--leaf proof-pill--frac proof-pill--fade {numberLineGeometry.maxVal ===
            2
              ? 'proof-pill--fade-late'
              : ''}"
            style:left="{numberLineGeometry.targetPct}%"
            data-nl-proof-pill="target"
          >
            <FractionExpression exprKey={targetExpr} {renderedMathMap} size="sm" />
          </div>
        {/key}
      {:else if !showProofArcs && numberLineGeometry.attempt1Landmark}
        {@const landmark = numberLineGeometry.attempt1Landmark}
        {#if landmark.kind === 'span-highlight' && landmark.label !== null && landmark.labelPct !== null}
          {#key commitAnimKey}
            <div
              class="proof-pill proof-pill--amber proof-pill--fade"
              style:left="{landmark.labelPct}%"
              data-nl-landmark-pill="true"
            >
              {landmark.label}
            </div>
          {/key}
        {/if}
      {/if}
    {:else if variant === 'tick-mistake' && tickMistakeGeometry}
      {#if !showProofArcs}
        <div
          class="proof-pill proof-pill--amber"
          style:left="{tickMistakeGeometry.pinPct}%"
          data-nl-claim-pill="true"
        >
          {trueFractionExpr} ?
        </div>
      {:else}
        {#key commitAnimKey}
          {#if tickMistakeGeometry.trueMarkerPct !== null}
            <div
              class="proof-pill proof-pill--leaf proof-pill--fade proof-pill--true-marker"
              style:left="{tickMistakeGeometry.trueMarkerPct}%"
              data-nl-proof-pill="true-fraction"
            >
              True {trueFractionExpr}
            </div>
          {/if}
          <div
            class="proof-pill proof-pill--amber proof-pill--right proof-pill--fade"
            data-nl-proof-pill="pin-spaces"
          >
            Pin is {pinFractionExpr} ({pinFraction[1]} spaces)
          </div>
        {/key}
      {/if}
    {/if}
  </div>

  <div class="nl-arc-lane">
    {#if variant === 'number-line' && !showProofArcs && numberLineGeometry?.attempt1Landmark?.kind === 'amber-tick'}
      {@const landmark = numberLineGeometry.attempt1Landmark}
      {#key commitAnimKey}
        <div
          class="proof-pill proof-pill--amber proof-pill--tick-anchor {landmark.label.includes('/')
            ? 'proof-pill--frac'
            : ''} proof-pill--fade"
          style:left="{landmark.pct}%"
          data-nl-landmark-pill="true"
        >
          {#if landmark.label.includes('/')}
            <FractionExpression exprKey={landmark.label} {renderedMathMap} size="sm" />
          {:else}
            {landmark.label}
          {/if}
        </div>
      {/key}
    {:else if showProofArcs && activeHopArcs.length > 0}
      {#key commitAnimKey}
        <svg
          class="nl-arc-svg"
          viewBox="0 0 {NUMBER_LINE_ARC_VIEWBOX.width} {NUMBER_LINE_ARC_VIEWBOX.height}"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          {#each activeHopArcs as arc (arc.index)}
            <path
              class="nl-arc-path nl-arc-path--{arc.tone} {arc.dashed
                ? 'nl-arc-path--dashed'
                : 'nl-arc-path--solid'}"
              d="M {arc.x1} {arc.yBase} Q {arc.xm} {arc.yPeak} {arc.x2} {arc.yBase}"
              fill="none"
              pathLength={arc.dashed ? undefined : 100}
              stroke-width={variant === 'tick-mistake' ? '3.2' : '3.5'}
              stroke-dasharray={arc.dashed ? '6 5' : undefined}
              stroke-linecap="round"
              vector-effect="non-scaling-stroke"
              style:--arc-index={arc.index}
              data-hop-arc={arc.index}
              data-hop-tone={arc.tone}
            />
          {/each}
        </svg>
      {/key}
    {/if}
  </div>

  {#if variant === 'number-line' && numberLineGeometry}
    <div
      bind:this={railEl}
      id={sliderId}
      class="nl-rail-lane"
      class:nl-rail-lane--static={!interactive}
      role="slider"
      tabindex={interactive ? 0 : -1}
      aria-label="Number line from 0 to {numberLineGeometry.maxVal}"
      aria-valuemin={0}
      aria-valuemax={numberLineGeometry.maxVal}
      aria-valuenow={pinPlaced ? Number(pinValue.toFixed(2)) : 0}
      aria-valuetext={pinPlaced ? 'Pin placed on number line' : 'Pin not placed yet'}
      aria-disabled={!interactive ? 'true' : undefined}
      onpointerdown={handlePointerDown}
      onpointermove={handlePointerMove}
      onpointerup={handlePointerUp}
      onpointercancel={handlePointerCancel}
      onkeydown={handleSliderKeydown}
    >
      <div class="nl-rail-bar"></div>

      {#each numberLineGeometry.endpoints as ep (ep.value)}
        <div
          class="nl-tick nl-tick--major"
          style:left="{ep.pct}%"
          data-nl-tick="major"
          aria-hidden="true"
        ></div>
      {/each}

      {#if !showProofArcs && numberLineGeometry.attempt1Landmark}
        {@const landmark = numberLineGeometry.attempt1Landmark}
        {#if landmark.kind === 'amber-tick'}
          <div
            class="nl-tick nl-tick--amber"
            style:left="{landmark.pct}%"
            data-nl-tick="attempt1-landmark"
            aria-hidden="true"
          ></div>
        {:else}
          <div
            class="nl-span-highlight"
            style:left="{landmark.leftPct}%"
            style:width="{landmark.widthPct}%"
            data-nl-span-highlight="true"
            aria-hidden="true"
          ></div>
        {/if}
      {/if}

      {#if showProofArcs}
        {#each numberLineGeometry.proofTicks as tickMark (tickMark.pct)}
          <div
            class="nl-tick nl-tick--proof nl-fade-in"
            style:left="{tickMark.pct}%"
            data-nl-tick="proof"
            aria-hidden="true"
          ></div>
        {/each}

        {#if numberLineGeometry.targetPct !== null}
          <div
            class="nl-tick nl-tick--proof nl-tick--target nl-fade-in"
            style:left="{numberLineGeometry.targetPct}%"
            data-nl-tick="target"
            aria-hidden="true"
          ></div>
          {#if isMiss}
            <div
              class="nl-pin nl-pin--small nl-pin--target nl-fade-in"
              style:left="{numberLineGeometry.targetPct}%"
              data-nl-pin="target"
              aria-hidden="true"
            >
              <div class="nl-pin-disc"></div>
            </div>
          {/if}
        {/if}
      {/if}

      {#if pinPlaced && numberLineGeometry.pinPct !== null}
        <div
          class="nl-pin {isMiss ? 'nl-pin--miss' : ''} {isCorrect ? 'nl-pin--snap' : ''}"
          style:left="{numberLineGeometry.pinPct}%"
          data-nl-pin="user"
          aria-hidden="true"
        >
          <div class="nl-pin-disc"></div>
        </div>
      {/if}
    </div>
  {:else if variant === 'tick-mistake' && tickMistakeGeometry}
    <div class="nl-rail-lane nl-rail-lane--static">
      <div class="nl-rail-bar"></div>

      {#each tickMistakeGeometry.endpoints as ep (ep.value)}
        <div
          class="nl-tick nl-tick--major"
          style:left="{ep.pct}%"
          data-nl-tick="major"
          aria-hidden="true"
        ></div>
      {/each}

      {#each tickMistakeGeometry.interiorTicks as tickMark (tickMark.pct)}
        <div
          class="nl-tick nl-tick--interior"
          style:left="{tickMark.pct}%"
          data-nl-tick="interior"
          aria-hidden="true"
        ></div>
      {/each}

      <div
        class="nl-pin nl-pin--amber"
        style:left="{tickMistakeGeometry.pinPct}%"
        data-nl-pin="leo"
        aria-hidden="true"
      >
        <div class="nl-pin-disc"></div>
      </div>

      {#if showProofArcs && tickMistakeGeometry.trueMarkerPct !== null}
        {#key commitAnimKey}
          <div
            class="nl-tick nl-tick--proof nl-tick--target nl-fade-in"
            style:left="{tickMistakeGeometry.trueMarkerPct}%"
            data-nl-tick="true-target"
            aria-hidden="true"
          ></div>
          <div
            class="nl-pin nl-pin--small nl-pin--target nl-fade-in"
            style:left="{tickMistakeGeometry.trueMarkerPct}%"
            data-nl-pin="true-target"
            aria-hidden="true"
          >
            <div class="nl-pin-disc"></div>
          </div>
        {/key}
      {/if}
    </div>
  {/if}

  <div class="nl-bottom-lane">
    {#each activeEndpoints as ep (ep.value)}
      {@const epLabel = ep.label ?? String(ep.value)}
      <span class="nl-endpoint" style:left="{ep.pct}%" data-nl-endpoint={epLabel}>
        <FractionExpression exprKey={epLabel} {renderedMathMap} size="md" />
      </span>
    {/each}
  </div>
</div>

<style>
  .nl-stage {
    --nl-proof-tick: var(--manip-a-lip);
    --nl-span-bg: rgba(217, 119, 6, 0.28);

    position: relative;
    width: 100%;
    padding: 0 28px;
    display: flex;
    flex-direction: column;
    justify-content: center;
  }

  :global([data-theme='dark']) .nl-stage {
    --nl-proof-tick: var(--manip-a-top);
    --nl-span-bg: rgba(251, 191, 36, 0.24);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .nl-stage {
      --nl-proof-tick: var(--manip-a-top);
      --nl-span-bg: rgba(251, 191, 36, 0.24);
    }
  }

  .nl-top-lane {
    position: relative;
    height: 44px;
    z-index: 40;
  }

  .nl-arc-lane {
    position: relative;
    height: 50px;
    z-index: 30;
    pointer-events: none;
  }

  .nl-arc-svg {
    width: 100%;
    height: 100%;
    overflow: visible;
    display: block;
  }

  .nl-arc-path--leaf {
    stroke: var(--manip-a-bot);
  }

  .nl-arc-path--sky {
    stroke: var(--manip-b-bot);
  }

  .nl-arc-path--amber {
    stroke: var(--color-warning-dot);
  }

  .nl-arc-path--muted {
    stroke: var(--color-text-muted);
  }

  .nl-arc-path--solid {
    stroke-dasharray: 102;
    stroke-dashoffset: 0;
    animation: nl-arc-draw 210ms cubic-bezier(0.22, 1, 0.36, 1) calc(var(--arc-index, 0) * 90ms)
      both;
  }

  .nl-arc-path--dashed {
    animation: nl-fade-in 200ms ease-out 360ms both;
  }

  @keyframes nl-arc-draw {
    from {
      stroke-dashoffset: 102;
      opacity: 0.35;
    }
    to {
      stroke-dashoffset: 0;
      opacity: 1;
    }
  }

  @keyframes nl-fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .nl-fade-in {
    animation: nl-fade-in 220ms ease-out 180ms both;
  }

  .proof-pill {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    z-index: 40;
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
    line-height: 1.15;
    white-space: nowrap;
    background-color: var(--color-surface);
    color: var(--color-text);
    border: 1.5px solid var(--color-border);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  }

  .proof-pill--frac {
    padding: 2px 10px;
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

  .proof-pill--tick-anchor {
    top: auto;
    bottom: 2px;
    transform: translateX(-50%);
  }

  .proof-pill--right {
    left: auto;
    right: 0;
    transform: translateY(-50%);
  }

  .proof-pill--fade {
    animation: nl-fade-in 220ms ease-out 240ms both;
  }

  .proof-pill--fade-late {
    animation-delay: 360ms;
  }

  .nl-rail-lane {
    position: relative;
    height: 56px;
    display: flex;
    align-items: center;
    cursor: pointer;
    touch-action: none;
  }

  .nl-rail-lane--static {
    cursor: default;
  }

  .nl-rail-lane:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 4px;
    border-radius: 10px;
  }

  .nl-rail-bar {
    position: relative;
    z-index: 1;
    width: 100%;
    height: 6px;
    border-radius: 999px;
    background-color: var(--color-btn-outline-border);
  }

  .nl-tick {
    position: absolute;
    top: 50%;
    transform: translate(-50%, -50%);
    z-index: 30;
    pointer-events: none;
    border-radius: 2px;
  }

  .nl-tick--major {
    width: 3.5px;
    height: 24px;
    background-color: var(--color-text);
  }

  .nl-tick--interior {
    width: 2.5px;
    height: 18px;
    background-color: var(--color-text-secondary);
  }

  .nl-tick--proof {
    width: 2.5px;
    height: 16px;
    background-color: var(--nl-proof-tick);
  }

  .nl-tick--target {
    width: 3px;
    height: 24px;
  }

  .nl-tick--amber {
    width: 3px;
    height: 22px;
    background-color: var(--color-warning-dot);
  }

  .nl-span-highlight {
    position: absolute;
    top: 50%;
    height: 12px;
    transform: translateY(-50%);
    z-index: 10;
    border-radius: 999px;
    background-color: var(--nl-span-bg);
    border: 1.5px dashed var(--color-warning-dot);
    pointer-events: none;
  }

  .nl-pin {
    position: absolute;
    top: 50%;
    width: 48px;
    height: 48px;
    transform: translate(-50%, -50%);
    z-index: 40;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  .nl-pin--target {
    z-index: 38;
  }

  .nl-pin--snap {
    transition: left 260ms cubic-bezier(0.22, 1, 0.36, 1);
  }

  .nl-pin-disc {
    width: 30px;
    height: 30px;
    border-radius: 50%;
    background: linear-gradient(180deg, var(--manip-a-top) 0%, var(--manip-a-bot) 100%);
    border: 2.5px solid var(--color-surface);
    box-shadow:
      0 0 0 2px var(--manip-a-lip),
      0 3px 8px rgba(0, 0, 0, 0.22);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .nl-pin-disc::after {
    content: '';
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: #ffffff;
  }

  .nl-pin--miss .nl-pin-disc,
  .nl-pin--amber .nl-pin-disc {
    background: linear-gradient(180deg, var(--manip-c-top) 0%, var(--manip-c-bot) 100%);
    box-shadow:
      0 0 0 2px var(--manip-c-lip),
      0 3px 8px rgba(0, 0, 0, 0.22);
  }

  .nl-pin--small .nl-pin-disc {
    width: 24px;
    height: 24px;
  }

  .nl-bottom-lane {
    position: relative;
    height: 34px;
    z-index: 40;
  }

  .nl-endpoint {
    position: absolute;
    top: 4px;
    transform: translateX(-50%);
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    color: var(--color-text);
    line-height: 1.1;
  }

  .nl-endpoint :global(.fraction-expr) {
    font-size: inherit;
  }

  @media (max-width: 640px) {
    .nl-stage {
      padding: 0 16px;
    }

    .proof-pill {
      padding: 2px 10px;
    }

    .proof-pill--true-marker {
      left: 0 !important;
      transform: translateY(-50%);
    }

    .nl-endpoint {
      font-size: 16px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .nl-top-lane {
      height: 38px;
    }

    .nl-arc-lane {
      height: 38px;
    }

    .nl-rail-lane {
      height: 46px;
    }

    .nl-bottom-lane {
      height: 26px;
    }

    .nl-endpoint {
      font-size: 16px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .nl-arc-path--solid {
      animation: none;
      stroke-dasharray: none;
      stroke-dashoffset: 0;
    }

    .nl-arc-path--dashed,
    .nl-fade-in,
    .proof-pill--fade {
      animation: none;
    }

    .nl-pin--snap {
      transition: none;
    }
  }
</style>
