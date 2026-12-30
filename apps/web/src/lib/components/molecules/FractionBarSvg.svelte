<script lang="ts">
  import type { EqualBarGeometry, FractionsTone } from '#lib/domain/exercises/fractions/types.ts';

  type BarVariant = 'standard' | 'mystery' | 'race';

  type Props = {
    variant?: BarVariant;
    geometry?: EqualBarGeometry | null;
    tone?: FractionsTone;
    veiled?: boolean;
    animateShutterReveal?: boolean;
    shutterDelayMs?: number;
    ghostSlice?: { readonly leftPct: number; readonly widthPct: number } | null;
    animateGhost?: boolean;
    mysteryTargetPct?: number;
    mysteryCuts?: number;
    showMysteryCuts?: boolean;
    raceFillPct?: number;
    raceWarn?: boolean;
    animateRace?: boolean;
    raceDelayMs?: number;
    compactQuad?: boolean;
    animateMerge?: boolean;
    animateOverlay?: boolean;
    revealFillRace?: boolean;
    residualPct?: number;
    animateResidual?: boolean;
    shortfallRangePct?: readonly [number, number] | null;
    animateShortfall?: boolean;
    interactive?: boolean;
    trackId?: string;
    ariaLabel?: string;
    onToggleSegment?: (segmentIndex: number) => void;
    onSetShaded?: (shaded: number) => void;
    class?: string;
  };

  let {
    variant = 'standard',
    geometry = null,
    tone = 'leaf',
    veiled = false,
    animateShutterReveal = false,
    shutterDelayMs = 0,
    ghostSlice = null,
    animateGhost = false,
    mysteryTargetPct = 0,
    mysteryCuts = 1,
    showMysteryCuts = false,
    raceFillPct = 0,
    raceWarn = false,
    animateRace = false,
    raceDelayMs = 0,
    compactQuad = false,
    animateMerge = false,
    animateOverlay = false,
    revealFillRace = false,
    residualPct = 0,
    animateResidual = false,
    shortfallRangePct = null,
    animateShortfall = false,
    interactive = false,
    trackId,
    ariaLabel = 'Shaded pieces in your bar',
    onToggleSegment,
    onSetShaded,
    class: className = '',
  }: Props = $props();

  const rawId = $props.id();
  const safeId = $derived(rawId.replace(/[^a-zA-Z0-9_-]/g, ''));
  const effectiveTone = $derived<FractionsTone>(geometry?.tone ?? tone);
  const showBarSegments = $derived(variant === 'standard' && !veiled && geometry !== null);
  const showSkyHatch = $derived(
    showBarSegments && geometry !== null && effectiveTone === 'sky' && geometry.shadedPct > 0,
  );
  const showRaceSkyHatch = $derived(
    variant === 'race' && effectiveTone === 'sky' && raceFillPct > 0,
  );
  const mysterySeamPositions = $derived.by<readonly number[]>(() => {
    if (variant !== 'mystery' || !showMysteryCuts || mysteryCuts <= 1) {
      return [];
    }
    const positions: number[] = [];
    for (let i = 1; i < mysteryCuts; i += 1) {
      positions.push(Math.round((i / mysteryCuts) * 1000000) / 10000);
    }
    return positions;
  });

  let trackEl = $state<HTMLDivElement | null>(null);
  let dragging = false;
  let startIdx = -1;
  let movedDuringDrag = false;

  function segmentIndexFromClientX(clientX: number): number {
    if (!trackEl || !geometry) {
      return 1;
    }
    const rect = trackEl.getBoundingClientRect();
    if (rect.width <= 0) {
      return 1;
    }
    const ratio = Math.max(0, Math.min(0.9999, (clientX - rect.left) / rect.width));
    return Math.floor(ratio * geometry.cuts) + 1;
  }

  function handlePointerDown(event: PointerEvent) {
    if (!interactive || !geometry || !trackEl) {
      return;
    }
    event.preventDefault();
    dragging = true;
    movedDuringDrag = false;
    if (typeof trackEl.setPointerCapture === 'function') {
      try {
        trackEl.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture failures on synthetic pointer events.
      }
    }
    startIdx = segmentIndexFromClientX(event.clientX);
  }

  function handlePointerMove(event: PointerEvent) {
    if (!dragging || !interactive || !geometry) {
      return;
    }
    const idx = segmentIndexFromClientX(event.clientX);
    if (idx !== startIdx) {
      movedDuringDrag = true;
    }
    if (idx !== geometry.shaded) {
      onSetShaded?.(idx);
    }
  }

  function handlePointerUp() {
    if (!dragging || !interactive || !geometry) {
      return;
    }
    dragging = false;
    if (!movedDuringDrag && startIdx >= 1) {
      if (onToggleSegment) {
        onToggleSegment(startIdx - 1);
      } else {
        const nextVal = startIdx === geometry.shaded ? startIdx - 1 : startIdx;
        onSetShaded?.(nextVal);
      }
    }
  }

  function handlePointerCancel() {
    dragging = false;
  }

  function handleSliderKeydown(event: KeyboardEvent) {
    if (!interactive || !geometry) {
      return;
    }
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      event.stopPropagation();
      onSetShaded?.(Math.min(geometry.cuts, geometry.shaded + 1));
      return;
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      event.stopPropagation();
      onSetShaded?.(Math.max(0, geometry.shaded - 1));
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      event.stopPropagation();
      onSetShaded?.(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      event.stopPropagation();
      onSetShaded?.(geometry.cuts);
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      event.stopPropagation();
      const next = geometry.shaded < geometry.cuts ? geometry.shaded + 1 : 0;
      onSetShaded?.(next);
      return;
    }
    if (/^[0-9]$/.test(event.key)) {
      const numericVal = Number(event.key);
      if (numericVal >= 0 && numericVal <= geometry.cuts) {
        event.preventDefault();
        event.stopPropagation();
        onSetShaded?.(numericVal);
      }
    }
  }
</script>

{#snippet diagonalHatchSvg(patternId: string)}
  <svg class="hatch-svg" aria-hidden="true" focusable="false">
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

{#if interactive && geometry}
  <div
    bind:this={trackEl}
    id={trackId}
    class="bar-track bar-track--interactive {className}"
    role="slider"
    tabindex="0"
    aria-label={ariaLabel}
    aria-valuemin={0}
    aria-valuemax={geometry.cuts}
    aria-valuenow={geometry.shaded}
    aria-valuetext={`${geometry.shaded} of ${geometry.cuts} pieces shaded`}
    onpointerdown={handlePointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerUp}
    onpointercancel={handlePointerCancel}
    onkeydown={handleSliderKeydown}
  >
    <div class="bar-segments">
      {#each geometry.segments as seg (seg.index)}
        <div
          class="bar-seg {seg.shaded ? `bar-seg--${seg.tone}` : 'bar-seg--hover'}"
          data-segment-index={seg.index}
        ></div>
      {/each}
    </div>

    {#if showSkyHatch}
      <div class="bar-hatch-layer" style:width="{geometry.shadedPct}%">
        {@render diagonalHatchSvg(`${safeId}-sky-hatch`)}
      </div>
    {/if}

    {#if geometry.seams.length > 0}
      <div class="bar-cuts">
        {#each geometry.seams as seam (seam.index)}
          <div
            class="cut-seam {seam.shadedEdge
              ? effectiveTone === 'sky'
                ? 'cut-seam--shaded-sky'
                : 'cut-seam--shaded-leaf'
              : ''}"
            style:left="{seam.leftPct}%"
          ></div>
        {/each}
      </div>
    {/if}

    {#if geometry.overlaySeamsPct.length > 0}
      <div class="bar-cuts">
        {#each geometry.overlaySeamsPct as overlayPct (overlayPct)}
          <div
            class="cut-seam cut-seam--overlay {animateOverlay ? 'cut-seam--overlay-animate' : ''}"
            data-overlay-seam="true"
            style:left="{overlayPct}%"
          ></div>
        {/each}
      </div>
    {/if}
  </div>
{:else if variant === 'mystery'}
  <div class="bar-track {className}" data-bar-variant="mystery">
    <div class="bar-fill bar-fill--mystery" style:width="{mysteryTargetPct}%"></div>
    {#if mysterySeamPositions.length > 0}
      <div class="bar-cuts">
        {#each mysterySeamPositions as seamPct (seamPct)}
          <div class="cut-seam" style:left="{seamPct}%"></div>
        {/each}
      </div>
    {/if}
  </div>
{:else if variant === 'race'}
  <div
    class="bar-track bar-track--race {raceWarn ? 'is-order-warn' : ''} {className}"
    data-bar-variant="race"
  >
    <div
      class="bar-fill bar-fill--{effectiveTone} {animateRace ? 'bar-fill--animate-race' : ''}"
      style:width="{raceFillPct}%"
      style:animation-delay={animateRace && raceDelayMs > 0 ? `${raceDelayMs}ms` : undefined}
    >
      {#if showRaceSkyHatch}
        {@render diagonalHatchSvg(`${safeId}-race-hatch`)}
      {/if}
    </div>
  </div>
{:else}
  <div
    class="bar-track {compactQuad ? 'bar-track--quad' : ''} {className}"
    data-veiled={veiled ? 'true' : 'false'}
    data-bar-tone={effectiveTone}
  >
    {#if showBarSegments && geometry}
      {#if revealFillRace}
        <div
          class="bar-fill bar-fill--{effectiveTone} {animateRace ? 'bar-fill--animate-race' : ''}"
          style:width="{geometry.shadedPct}%"
          style:animation-delay={animateRace && raceDelayMs > 0 ? `${raceDelayMs}ms` : undefined}
        >
          {#if showSkyHatch}
            {@render diagonalHatchSvg(`${safeId}-sky-hatch`)}
          {/if}
        </div>
      {:else}
        <div class="bar-segments">
          {#each geometry.segments as seg (seg.index)}
            <div
              class="bar-seg {seg.shaded ? `bar-seg--${seg.tone}` : ''}"
              data-segment-index={seg.index}
            ></div>
          {/each}
        </div>

        {#if showSkyHatch}
          <div class="bar-hatch-layer" style:width="{geometry.shadedPct}%">
            {@render diagonalHatchSvg(`${safeId}-sky-hatch`)}
          </div>
        {/if}
      {/if}

      {#if ghostSlice}
        <div
          class="bar-fill bar-fill--ghost-sky {animateGhost ? 'bar-fill--ghost-animate' : ''}"
          style:left="{ghostSlice.leftPct}%"
          style:width="{ghostSlice.widthPct}%"
        >
          {@render diagonalHatchSvg(`${safeId}-ghost-hatch`)}
        </div>
      {/if}

      {#if geometry.seams.length > 0}
        <div class="bar-cuts">
          {#each geometry.seams as seam (seam.index)}
            <div
              class="cut-seam {seam.shadedEdge
                ? effectiveTone === 'sky'
                  ? 'cut-seam--shaded-sky'
                  : 'cut-seam--shaded-leaf'
                : ''} {seam.merging ? 'cut-seam--merging' : ''} {seam.merging && animateMerge
                ? 'cut-seam--merging-animate'
                : ''}"
              data-merging-seam={seam.merging ? 'true' : undefined}
              style:left="{seam.leftPct}%"
            ></div>
          {/each}
        </div>
      {/if}

      {#if geometry.overlaySeamsPct.length > 0}
        <div class="bar-cuts">
          {#each geometry.overlaySeamsPct as overlayPct (overlayPct)}
            <div
              class="cut-seam cut-seam--overlay {animateOverlay ? 'cut-seam--overlay-animate' : ''}"
              data-overlay-seam="true"
              style:left="{overlayPct}%"
            ></div>
          {/each}
        </div>
      {/if}

      {#if residualPct > 0}
        <div
          class="residual-box {animateResidual ? 'residual-box--animate' : ''}"
          data-residual-box="true"
          style:width="calc({residualPct}% - 5px)"
        ></div>
      {/if}

      {#if shortfallRangePct}
        <div
          class="shortfall-box {animateShortfall ? 'shortfall-box--animate' : ''}"
          data-shortfall-box="true"
          style:left="{shortfallRangePct[0]}%"
          style:width="{Math.max(0, shortfallRangePct[1] - shortfallRangePct[0])}%"
        ></div>
      {/if}
    {/if}

    {#if veiled || animateShutterReveal}
      <div
        class="bar-shutter {!veiled ? 'is-revealed' : ''} {!veiled && animateShutterReveal
          ? 'bar-shutter--sweep'
          : ''}"
        style:animation-delay={!veiled && animateShutterReveal && shutterDelayMs > 0
          ? `${shutterDelayMs}ms`
          : undefined}
        aria-hidden="true"
      >
        <div class="shutter-accent shutter-accent--{effectiveTone}">
          {#if effectiveTone === 'sky'}
            {@render diagonalHatchSvg(`${safeId}-shutter-hatch`)}
          {/if}
        </div>
      </div>
    {/if}
  </div>
{/if}

<style>
  .bar-track {
    --frac-hatch-stroke: rgba(10, 68, 110, 0.3);
    --frac-shutter-bg: #e7ebf2;
    --frac-shutter-stripe: rgba(23, 24, 28, 0.045);
    --frac-cut-line: rgba(23, 24, 28, 0.32);
    --frac-cut-line-shaded: rgba(13, 40, 6, 0.38);
    --frac-cut-line-sky: rgba(10, 56, 92, 0.42);
    --frac-overlay-seam: rgba(23, 24, 28, 0.78);
    --frac-mystery-top: #e8b042;
    --frac-mystery-bot: #d49322;
    --frac-mystery-lip: #a56d10;
    --frac-mystery-rim: #b57a14;

    position: relative;
    z-index: 1;
    width: 100%;
    height: 58px;
    border-radius: 13px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
    overflow: hidden;
    touch-action: none;
  }

  :global([data-theme='dark']) .bar-track {
    --frac-hatch-stroke: rgba(8, 38, 64, 0.38);
    --frac-shutter-bg: #232836;
    --frac-shutter-stripe: rgba(255, 255, 255, 0.04);
    --frac-cut-line: rgba(244, 244, 246, 0.24);
    --frac-cut-line-shaded: rgba(13, 40, 6, 0.44);
    --frac-cut-line-sky: rgba(8, 38, 64, 0.46);
    --frac-overlay-seam: rgba(255, 255, 255, 0.88);
    --frac-mystery-top: #f0bc52;
    --frac-mystery-bot: #d49624;
    --frac-mystery-lip: #8a5b0c;
    --frac-mystery-rim: #b87c16;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .bar-track {
      --frac-hatch-stroke: rgba(8, 38, 64, 0.38);
      --frac-shutter-bg: #232836;
      --frac-shutter-stripe: rgba(255, 255, 255, 0.04);
      --frac-cut-line: rgba(244, 244, 246, 0.24);
      --frac-cut-line-shaded: rgba(13, 40, 6, 0.44);
      --frac-cut-line-sky: rgba(8, 38, 64, 0.46);
      --frac-overlay-seam: rgba(255, 255, 255, 0.88);
      --frac-mystery-top: #f0bc52;
      --frac-mystery-bot: #d49624;
      --frac-mystery-lip: #8a5b0c;
      --frac-mystery-rim: #b87c16;
    }
  }

  .bar-track--interactive {
    cursor: pointer;
    border-color: var(--color-btn-outline-border);
  }

  .bar-track--interactive:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 2px;
  }

  .bar-track--race {
    height: 30px;
    border-radius: 9px;
    box-shadow: none;
  }

  .bar-track--quad {
    height: 44px;
    border-radius: 10px;
  }

  .bar-track--race.is-order-warn {
    border-color: var(--color-warning-dot);
    box-shadow: 0 0 0 2px rgba(217, 119, 6, 0.22);
  }

  .bar-segments {
    position: absolute;
    inset: 0;
    z-index: 10;
    display: flex;
    width: 100%;
    height: 100%;
  }

  .bar-seg {
    position: relative;
    flex: 1;
    height: 100%;
    overflow: hidden;
    transition: background-color 110ms ease;
  }

  .bar-seg--leaf {
    background: linear-gradient(180deg, var(--manip-a-top) 0%, var(--manip-a-bot) 100%);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.42),
      inset 0 -3px 0 var(--manip-a-lip);
  }

  .bar-seg--sky {
    background: linear-gradient(180deg, var(--manip-b-top) 0%, var(--manip-b-bot) 100%);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.4),
      inset 0 -3px 0 var(--manip-b-lip);
  }

  .bar-seg--amber {
    background: linear-gradient(180deg, var(--manip-c-top) 0%, var(--manip-c-bot) 100%);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.44),
      inset 0 -3px 0 var(--manip-c-lip);
  }

  .bar-seg--hover:hover {
    background-color: rgba(56, 194, 255, 0.12);
  }

  .bar-hatch-layer {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    z-index: 15;
    pointer-events: none;
    overflow: hidden;
  }

  .hatch-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
  }

  .bar-fill {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
    z-index: 10;
    transform-origin: left center;
    overflow: hidden;
  }

  .bar-fill--leaf {
    background: linear-gradient(180deg, var(--manip-a-top) 0%, var(--manip-a-bot) 100%);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.42),
      inset 0 -3px 0 var(--manip-a-lip);
    border-right: 1.5px solid var(--manip-a-rim);
  }

  .bar-fill--sky {
    background: linear-gradient(180deg, var(--manip-b-top) 0%, var(--manip-b-bot) 100%);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.4),
      inset 0 -3px 0 var(--manip-b-lip);
    border-right: 1.5px solid var(--manip-b-rim);
  }

  .bar-fill--amber {
    background: linear-gradient(180deg, var(--manip-c-top) 0%, var(--manip-c-bot) 100%);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.44),
      inset 0 -3px 0 var(--manip-c-lip);
    border-right: 1.5px solid var(--manip-c-rim);
  }

  .bar-fill--mystery {
    background: linear-gradient(180deg, var(--frac-mystery-top) 0%, var(--frac-mystery-bot) 100%);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.36),
      inset 0 -3px 0 var(--frac-mystery-lip);
    border-right: 2px solid var(--frac-mystery-rim);
  }

  .bar-fill--ghost-sky {
    z-index: 16;
    background: linear-gradient(180deg, var(--manip-b-top) 0%, var(--manip-b-bot) 100%);
    opacity: 0.86;
    border: 2px dashed var(--manip-b-lip);
    border-radius: 0 6px 6px 0;
  }

  .bar-fill--ghost-animate {
    animation: ghost-slice-slide 280ms cubic-bezier(0.22, 1, 0.36, 1) 340ms both;
  }

  @keyframes ghost-slice-slide {
    0% {
      transform: translateX(-100%);
      opacity: 0;
    }
    15% {
      transform: translateX(-100%);
      opacity: 0.9;
    }
    100% {
      transform: translateX(0%);
      opacity: 0.86;
    }
  }

  .bar-fill--animate-race {
    animation: race-bar-grow 360ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  @keyframes race-bar-grow {
    from {
      transform: scaleX(0);
    }
    to {
      transform: scaleX(1);
    }
  }

  .bar-cuts {
    position: absolute;
    inset: 0;
    z-index: 20;
    pointer-events: none;
  }

  .cut-seam {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 2px;
    background-color: var(--frac-cut-line);
    transform: translateX(-1px);
  }

  .cut-seam--shaded-leaf {
    background-color: var(--frac-cut-line-shaded);
  }

  .cut-seam--shaded-sky {
    background-color: var(--frac-cut-line-sky);
  }

  .cut-seam--overlay {
    width: 0;
    background: none;
    border-left: 2.5px dashed var(--frac-overlay-seam);
    transform: translateX(-1px);
    transform-origin: top center;
  }

  .cut-seam--overlay-animate {
    animation: cut-seam-overlay-in 360ms cubic-bezier(0.22, 1, 0.36, 1) 160ms both;
  }

  @keyframes cut-seam-overlay-in {
    from {
      opacity: 0;
      transform: translateX(-1px) scaleY(0.15);
    }
    to {
      opacity: 1;
      transform: translateX(-1px) scaleY(1);
    }
  }

  .cut-seam--merging {
    background-color: var(--color-warning-dot);
    opacity: 0;
  }

  .cut-seam--merging-animate {
    animation: cut-seam-merge 480ms ease-out forwards;
  }

  @keyframes cut-seam-merge {
    0% {
      opacity: 1;
      transform: translateX(-1px) scaleY(1);
    }
    35% {
      opacity: 1;
      transform: translateX(-1px) scaleY(1.04);
    }
    100% {
      opacity: 0;
      transform: translateX(-1px) scaleY(0.2);
    }
  }

  .residual-box {
    position: absolute;
    top: 3px;
    bottom: 3px;
    right: 3px;
    z-index: 30;
    border: 2.5px dashed var(--color-warning-dot);
    background-color: rgba(217, 119, 6, 0.16);
    border-radius: 6px;
    pointer-events: none;
  }

  .residual-box--animate {
    animation: residual-fade-in 280ms ease-out 360ms both;
  }

  @keyframes residual-fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  .shortfall-box {
    position: absolute;
    top: 3px;
    bottom: 3px;
    z-index: 30;
    border: 2px dashed var(--color-warning-dot);
    background-color: rgba(217, 119, 6, 0.16);
    border-radius: 5px;
    pointer-events: none;
  }

  .shortfall-box--animate {
    animation: shortfall-fade-in 260ms ease-out 340ms both;
  }

  @keyframes shortfall-fade-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }

  /* Inset -1px prevents any corner pixel leak behind rounded track borders. */
  .bar-shutter {
    position: absolute;
    inset: -1px;
    z-index: 30;
    background-color: var(--frac-shutter-bg);
    background-image: repeating-linear-gradient(
      -45deg,
      transparent,
      transparent 8px,
      var(--frac-shutter-stripe) 8px,
      var(--frac-shutter-stripe) 16px
    );
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    pointer-events: none;
  }

  .bar-shutter.is-revealed {
    transform: translateX(104%);
    opacity: 0;
  }

  .bar-shutter--sweep {
    animation: shutter-sweep-open 360ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  @keyframes shutter-sweep-open {
    0% {
      transform: translateX(0%);
      opacity: 1;
    }
    85% {
      transform: translateX(104%);
      opacity: 0.9;
    }
    100% {
      transform: translateX(104%);
      opacity: 0;
    }
  }

  .shutter-accent {
    position: relative;
    height: 6px;
    width: 100%;
    overflow: hidden;
  }

  .shutter-accent--leaf {
    background-color: var(--manip-a-top);
  }

  .shutter-accent--sky {
    background-color: var(--manip-b-top);
  }

  .shutter-accent--amber {
    background-color: var(--manip-c-top);
  }

  @media (max-width: 640px) {
    .bar-track {
      height: 54px;
    }

    .bar-track--quad {
      height: 42px;
    }

    .bar-track--race {
      height: 30px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .bar-track {
      height: 44px;
    }

    .bar-track--quad {
      height: 36px;
      border-radius: 8px;
    }

    .bar-track--race {
      height: 24px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .bar-seg {
      transition: none;
    }

    .bar-shutter--sweep,
    .bar-fill--ghost-animate,
    .bar-fill--animate-race,
    .cut-seam--overlay-animate,
    .residual-box--animate,
    .shortfall-box--animate {
      animation: none;
    }

    .cut-seam--merging,
    .cut-seam--merging-animate {
      animation: none;
      opacity: 0;
    }
  }
</style>
