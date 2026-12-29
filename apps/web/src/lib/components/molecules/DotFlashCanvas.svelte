<script lang="ts">
  import { Eye } from '@lucide/svelte';
  import TenFrameSvg from '#lib/components/molecules/TenFrameSvg.svelte';
  import TwinFrameStage from '#lib/components/molecules/TwinFrameStage.svelte';
  import type {
    ManipulativeShape,
    StimulusSpec,
    SubitizingPhase,
  } from '#lib/domain/exercises/subitizing/types.ts';

  type VfxMode = 'none' | 'entry-snap' | 'reveal-sweep';

  type Props = {
    stimulus: StimulusSpec | null;
    phase: SubitizingPhase;
    steadyMode: boolean;
    steadyTask?: boolean;
    cheerTokens?: boolean;
    showRevealBars?: boolean;
    partBrackets?: boolean;
    buildLayout?: boolean;
    highlightEmptyWells?: boolean;
    vfxMode?: VfxMode;
    reducedMotion?: boolean;
    vfxKey?: string | number;
    interactiveWells?: boolean;
    lockedWellCount?: number;
    placedWellIndices?: readonly number[];
    idlePulse?: boolean;
    onToggleWell?: (wellIndex: number) => void;
    idPrefix?: string;
    onStartFlash?: () => void;
    class?: string;
  };

  let {
    stimulus,
    phase,
    steadyMode,
    steadyTask = false,
    cheerTokens = false,
    showRevealBars,
    partBrackets = false,
    buildLayout = false,
    highlightEmptyWells = false,
    vfxMode = 'none',
    reducedMotion = false,
    vfxKey = 'static',
    interactiveWells = false,
    lockedWellCount = 0,
    placedWellIndices,
    idlePulse = false,
    onToggleWell,
    idPrefix,
    onStartFlash,
    class: className = '',
  }: Props = $props();

  const fallbackId = $props.id();
  const safePrefix = $derived((idPrefix ?? fallbackId).replace(/[^a-zA-Z0-9_-]/g, ''));

  const isAlwaysVisible = $derived(
    stimulus !== null &&
      (steadyMode || steadyTask || interactiveWells || stimulus.kind === 'twin-frame'),
  );
  const showTokens = $derived(
    stimulus !== null &&
      (phase === 'teach' || isAlwaysVisible || phase === 'flashing' || phase === 'feedback'),
  );
  const veilClosed = $derived(
    stimulus === null || (!isAlwaysVisible && (phase === 'ready' || phase === 'awaiting-answer')),
  );
  const effectiveRevealBars = $derived(
    showRevealBars ?? (phase === 'feedback' || phase === 'teach'),
  );
  const effectiveVfxMode = $derived<VfxMode>(reducedMotion ? 'none' : vfxMode);

  const dotTokenSlots = $derived.by(() => {
    if (stimulus === null || stimulus.kind !== 'dots') return [];
    let groupAOrder = 0;
    let groupBOrder = 0;
    return stimulus.tokens.map((token, idx) => {
      const sweepIndex = token.group === 'B' ? groupBOrder++ : groupAOrder++;
      return { token, idx, sweepIndex };
    });
  });

  function buildHexPath(cx: number, cy: number, radius: number): string {
    const pts: [number, number][] = [];
    for (let i = 0; i < 6; i += 1) {
      const ang = (Math.PI / 180) * (60 * i - 30);
      pts.push([cx + radius * Math.cos(ang), cy + radius * Math.sin(ang)]);
    }
    let d = '';
    for (let i = 0; i < 6; i += 1) {
      const prev = pts[(i + 5) % 6];
      const curr = pts[i];
      const next = pts[(i + 1) % 6];
      const v1x = prev[0] - curr[0];
      const v1y = prev[1] - curr[1];
      const v2x = next[0] - curr[0];
      const v2y = next[1] - curr[1];
      const l1 = Math.hypot(v1x, v1y);
      const l2 = Math.hypot(v2x, v2y);
      const cr = Math.min(radius * 0.28, l1 * 0.4, l2 * 0.4);
      const sx = (curr[0] + (v1x / l1) * cr).toFixed(1);
      const sy = (curr[1] + (v1y / l1) * cr).toFixed(1);
      const ex = (curr[0] + (v2x / l2) * cr).toFixed(1);
      const ey = (curr[1] + (v2y / l2) * cr).toFixed(1);
      const segment = `${i === 0 ? 'M ' : 'L '}${sx} ${sy}`;
      d += `${segment} Q ${curr[0].toFixed(1)} ${curr[1].toFixed(1)} ${ex} ${ey} `;
    }
    return `${d}Z`;
  }

  function buildSmilePath(cx: number, cy: number, r: number): string {
    const x1 = (cx - r * 0.4).toFixed(1);
    const y1 = (cy + r * 0.16).toFixed(1);
    const qx = cx.toFixed(1);
    const qy = (cy + r * 0.54).toFixed(1);
    const x2 = (cx + r * 0.4).toFixed(1);
    return `M ${x1} ${y1} Q ${qx} ${qy} ${x2} ${y1}`;
  }
</script>

{#snippet tokenShape(
  shape: ManipulativeShape,
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke?: string,
  strokeWidth?: number,
)}
  {#if shape === 'hex'}
    <path d={buildHexPath(cx, cy, size * 0.54)} {fill} {stroke} stroke-width={strokeWidth} />
  {:else}
    <rect
      x={(cx - size / 2).toFixed(1)}
      y={(cy - size / 2).toFixed(1)}
      width={size.toFixed(1)}
      height={size.toFixed(1)}
      rx={(size * 0.36).toFixed(1)}
      {fill}
      {stroke}
      stroke-width={strokeWidth}
    />
  {/if}
{/snippet}

<div class="study-frame {className}">
  {#if stimulus === null}
    <!-- Keep the stimulus unmounted while the Flash veil covers a retry prompt. -->
  {:else if stimulus.kind === 'twin-frame'}
    {#key vfxKey}
      <TwinFrameStage
        {stimulus}
        {showTokens}
        showRevealBars={effectiveRevealBars}
        partBrackets={partBrackets && effectiveRevealBars}
        {buildLayout}
        vfxMode={effectiveVfxMode}
        {reducedMotion}
        {cheerTokens}
        {interactiveWells}
        {lockedWellCount}
        {placedWellIndices}
        {idlePulse}
        {onToggleWell}
        idPrefix="{safePrefix}-twin"
      />
    {/key}
  {:else if stimulus.kind === 'five-frame' || stimulus.kind === 'ten-frame'}
    {#key vfxKey}
      <TenFrameSvg
        {stimulus}
        {showTokens}
        showRevealBars={effectiveRevealBars}
        partBrackets={partBrackets && effectiveRevealBars}
        {highlightEmptyWells}
        vfxMode={effectiveVfxMode}
        {reducedMotion}
        {cheerTokens}
        {interactiveWells}
        {lockedWellCount}
        {placedWellIndices}
        {idlePulse}
        {onToggleWell}
        idPrefix="{safePrefix}-frame"
      />
    {/key}
  {:else}
    {#key vfxKey}
      <svg
        class="dot-canvas-svg"
        viewBox="0 0 320 200"
        role="img"
        aria-label="Dot flash display"
        xmlns="http://www.w3.org/2000/svg"
      >
        <title>Dot flash display</title>
        <defs>
          <linearGradient id="{safePrefix}-grad-a" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" class="stop-a-top" />
            <stop offset="100%" class="stop-a-bot" />
          </linearGradient>
          <linearGradient id="{safePrefix}-grad-b" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" class="stop-b-top" />
            <stop offset="100%" class="stop-b-bot" />
          </linearGradient>
        </defs>

        {#if showTokens}
          {#each dotTokenSlots as slot (slot.token.id)}
            {@const token = slot.token}
            {@const isB = token.group === 'B'}
            {@const size = token.r * 2}
            {@const scale = size / 34}
            {@const r = token.r}
            {@const gx = Number((token.x - r * 0.2).toFixed(1))}
            {@const gy = Number((token.y - r * 0.48).toFixed(1))}
            {@const smilePath = isB ? buildSmilePath(token.x, token.y, r) : ''}
            {@const tokenAnimClass =
              effectiveVfxMode === 'reveal-sweep'
                ? 'token-sweep-wave'
                : effectiveVfxMode === 'entry-snap'
                  ? 'token-snap-settle'
                  : !reducedMotion && cheerTokens
                    ? 'token-hop'
                    : ''}
            {@const tokenAnimDelay =
              effectiveVfxMode === 'reveal-sweep'
                ? `${isB ? 240 + slot.sweepIndex * 35 : slot.sweepIndex * 40}ms`
                : effectiveVfxMode === 'entry-snap'
                  ? `${slot.idx * 30}ms`
                  : !reducedMotion && cheerTokens
                    ? `${slot.idx * 32}ms`
                    : undefined}
            <g class={tokenAnimClass} style:animation-delay={tokenAnimDelay}>
              {@render tokenShape(
                token.shape,
                token.x,
                token.y + 5.5 * scale,
                size * 0.94,
                'var(--manip-shadow)',
              )}
              {@render tokenShape(
                token.shape,
                token.x,
                token.y + 3.9 * scale,
                size,
                isB ? 'var(--manip-b-lip)' : 'var(--manip-a-lip)',
              )}
              {@render tokenShape(
                token.shape,
                token.x,
                token.y,
                size,
                `url(#${safePrefix}-grad-${isB ? 'b' : 'a'})`,
                isB ? 'var(--manip-b-rim)' : 'var(--manip-a-rim)',
                1.35,
              )}
              <ellipse
                cx={gx}
                cy={gy}
                rx={(r * 0.42).toFixed(1)}
                ry={(r * 0.16).toFixed(1)}
                fill="var(--manip-gloss)"
                transform="rotate(-12 {gx} {gy})"
              />
              {#if isB}
                <path
                  d={smilePath}
                  fill="none"
                  stroke="rgba(10, 25, 60, 0.28)"
                  stroke-width={(3.1 * scale).toFixed(1)}
                  stroke-linecap="round"
                  transform="translate(0 {(0.9 * scale).toFixed(1)})"
                />
                <path
                  d={smilePath}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.92)"
                  stroke-width={(2.4 * scale).toFixed(1)}
                  stroke-linecap="round"
                />
              {/if}
            </g>
          {/each}
        {/if}
      </svg>
    {/key}
  {/if}

  <div class="veil-layer {veilClosed ? '' : 'veil-layer--open'}" aria-hidden={!veilClosed}>
    {#if veilClosed && phase === 'ready'}
      <button type="button" class="show-dots-cta" onclick={onStartFlash}>
        <Eye size={20} strokeWidth={2.35} aria-hidden="true" />
        <span>Show Counters</span>
      </button>
    {:else if veilClosed && (phase === 'awaiting-answer' || stimulus === null)}
      <svg
        class="veil-watermark"
        width="44"
        height="44"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z"
          stroke="currentColor"
          stroke-width="2.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle cx="18" cy="7" r="2.5" fill="currentColor" />
      </svg>
    {/if}
  </div>
</div>

<style>
  .study-frame {
    width: 100%;
    height: 330px;
    flex-shrink: 0;
    border-radius: var(--radius-xl);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    box-shadow: inset 0 1px 3px rgba(23, 24, 28, 0.04);
    position: relative;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }

  .dot-canvas-svg {
    width: 100%;
    height: 100%;
    max-width: 440px;
    display: block;
  }

  .stop-a-top {
    stop-color: var(--manip-a-top);
  }

  .stop-a-bot {
    stop-color: var(--manip-a-bot);
  }

  .stop-b-top {
    stop-color: var(--manip-b-top);
  }

  .stop-b-bot {
    stop-color: var(--manip-b-bot);
  }

  .token-hop {
    transform-box: fill-box;
    transform-origin: center;
    animation: token-cheer 440ms cubic-bezier(0.175, 0.885, 0.32, 1.35) both;
  }

  @keyframes token-cheer {
    0% {
      transform: translateY(0) scale(1);
    }
    42% {
      transform: translateY(-5px) scale(1.07);
    }
    100% {
      transform: translateY(0) scale(1);
    }
  }

  .token-snap-settle {
    transform-box: fill-box;
    transform-origin: center;
    animation: token-snap 180ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  @keyframes token-snap {
    0% {
      transform: translateY(-10px) scale(1.12);
      opacity: 0.45;
    }
    72% {
      transform: translateY(1.2px) scale(0.97);
      opacity: 1;
    }
    100% {
      transform: translateY(0) scale(1);
      opacity: 1;
    }
  }

  .token-sweep-wave {
    transform-box: fill-box;
    transform-origin: center;
    animation: token-sweep 340ms cubic-bezier(0.22, 1, 0.36, 1) both;
  }

  @keyframes token-sweep {
    0% {
      transform: scale(1);
      filter: brightness(1);
    }
    42% {
      transform: scale(1.11) translateY(-2.5px);
      filter: brightness(1.14);
    }
    100% {
      transform: scale(1);
      filter: brightness(1);
    }
  }

  .veil-layer {
    position: absolute;
    inset: 0;
    background-color: var(--veil-bg);
    backdrop-filter: blur(1.5px);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    opacity: 1;
    transition: opacity 180ms ease;
  }

  .veil-layer--open {
    opacity: 0;
    pointer-events: none;
  }

  .veil-watermark {
    opacity: 0.24;
    color: var(--color-text-muted);
    display: block;
  }

  .show-dots-cta {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    height: 52px;
    padding: 0 28px;
    border-radius: 14px;
    font-family: var(--font-display);
    font-size: 17px;
    font-weight: 700;
    letter-spacing: -0.01em;
    white-space: nowrap;
    cursor: pointer;
    user-select: none;
    background-color: var(--color-brand);
    color: var(--color-brand-fg);
    border: 1px solid var(--color-btn-primary-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-primary-sheen),
      inset 0 -3px 0 var(--color-btn-primary-lip),
      0 4px 12px rgba(20, 48, 12, 0.16);
    transition:
      transform 80ms cubic-bezier(0.2, 0, 0, 1),
      box-shadow 80ms ease,
      background-color 120ms ease;
  }

  .show-dots-cta:hover {
    background-color: var(--color-brand-hover);
  }

  .show-dots-cta:active {
    transform: translateY(1.5px);
    box-shadow: inset 0 1.5px 2px rgba(0, 0, 0, 0.22);
  }

  .show-dots-cta:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  @media (max-width: 640px) {
    .study-frame {
      height: 264px;
      padding: 12px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .study-frame {
      height: 240px;
      padding: 10px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .veil-layer,
    .show-dots-cta {
      transition: none;
    }

    .show-dots-cta:active {
      transform: none;
    }

    .token-hop,
    .token-snap-settle,
    .token-sweep-wave {
      animation: none;
    }
  }
</style>
