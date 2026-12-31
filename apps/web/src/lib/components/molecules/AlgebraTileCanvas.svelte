<script lang="ts" module>
  import type { PreAlgebraTileKind } from '#lib/domain/exercises/prealgebra/types.ts';

  export interface AlgebraTileDisplayItem {
    readonly kind: PreAlgebraTileKind;
    readonly label?: string;
    readonly ariaLabel?: string;
    readonly cancelled?: boolean;
  }
</script>

<script lang="ts">
  import MathExpression from '#lib/components/atoms/MathExpression.svelte';

  type CanvasMode = 'rack' | 'lanes' | 'builder';

  type Props = {
    mode?: CanvasMode;
    items?: readonly AlgebraTileDisplayItem[];
    xCount?: number;
    oneCount?: number;
    maxX?: number;
    maxOnes?: number;
    builtExprKey?: string;
    renderedMathMap?: Readonly<Record<string, string>>;
    boardTitle?: string;
    xLaneLabel?: string;
    oneLaneLabel?: string;
    machineFrame?: boolean;
    revealed?: boolean;
    disabled?: boolean;
    compact?: boolean;
    centered?: boolean;
    overflowOnesCount?: number;
    onAdjustTile?: (tile: 'x' | 'one', delta: 1 | -1) => void;
    class?: string;
  };

  let {
    mode = 'rack',
    items = [],
    xCount = 0,
    oneCount = 0,
    maxX = 5,
    maxOnes = 5,
    builtExprKey = '0',
    renderedMathMap = {},
    boardTitle = 'Tile workspace',
    xLaneLabel = 'x-bars',
    oneLaneLabel = '1-tiles',
    machineFrame = false,
    revealed = false,
    disabled = false,
    compact = false,
    centered = false,
    overflowOnesCount = 0,
    onAdjustTile,
    class: className = '',
  }: Props = $props();

  const rawId = $props.id();
  const safeId = $derived(rawId.replace(/[^a-zA-Z0-9_-]/g, ''));

  const clampedX = $derived(Math.max(0, Math.trunc(xCount)));
  const clampedOnes = $derived(Math.max(0, Math.trunc(oneCount)));
  const xIndices = $derived(Array.from({ length: clampedX }, (_, idx) => idx));
  const oneIndices = $derived(Array.from({ length: clampedOnes }, (_, idx) => idx));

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

  function handleAdjust(tile: 'x' | 'one', delta: 1 | -1) {
    if (disabled) {
      return;
    }
    onAdjustTile?.(tile, delta);
  }
</script>

{#snippet skyHatchPattern(patternId: string)}
  <svg class="tile-pattern-svg" aria-hidden="true" focusable="false">
    <defs>
      <pattern
        id={patternId}
        width="6"
        height="6"
        patternUnits="userSpaceOnUse"
        patternTransform="rotate(45)"
      >
        <line x1="0" y1="0" x2="0" y2="6" stroke="var(--alg-sky-hatch-stroke)" stroke-width="1.8" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#{patternId})" />
  </svg>
{/snippet}

{#snippet coralCrosshatchPattern(patternId: string)}
  <svg class="tile-pattern-svg" aria-hidden="true" focusable="false">
    <defs>
      <pattern id={patternId} width="7" height="7" patternUnits="userSpaceOnUse">
        <path
          d="M0 7 L7 0 M-1 1 L1 -1 M6 8 L8 6 M0 0 L7 7 M-1 6 L1 8 M6 -1 L8 1"
          stroke="var(--alg-coral-hatch-stroke)"
          stroke-width="1.1"
        />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#{patternId})" />
  </svg>
{/snippet}

{#snippet dualCueTile(
  kind: PreAlgebraTileKind,
  patternKey: string,
  labelOverride?: string,
  ariaLabelOverride?: string,
  cancelled?: boolean,
)}
  {@const textLabel = labelOverride ?? defaultTileLabel(kind)}
  {@const spoken = ariaLabelOverride ?? labelOverride ?? defaultTileAriaLabel(kind)}
  <span
    class="alg-tile alg-tile--{kind}"
    class:alg-tile--compact={compact}
    class:alg-tile--cancelled={cancelled === true}
    data-tile-kind={kind}
    role="img"
    aria-label={spoken}
  >
    {#if kind === 'one-pos'}
      {@render skyHatchPattern(`${safeId}-sky-${patternKey}`)}
    {:else if kind === 'x-neg' || kind === 'one-neg'}
      {@render coralCrosshatchPattern(`${safeId}-coral-${patternKey}`)}
    {/if}
    <span class="alg-tile__label" aria-hidden="true">{textLabel}</span>
  </span>
{/snippet}

<div class="alg-canvas {className}" data-tile-canvas-mode={mode}>
  {#if mode === 'rack'}
    <div class="tile-rack" class:tile-rack--centered={centered}>
      {#each items as item, idx (idx)}
        {@render dualCueTile(item.kind, `rack-${idx}`, item.label, item.ariaLabel, item.cancelled)}
      {/each}
      {#if overflowOnesCount > 0}
        <span class="alg-pill">+{overflowOnesCount} ones</span>
      {/if}
    </div>
  {:else if mode === 'lanes'}
    <div class="tile-lanes-static">
      <div class="tile-lane-static">
        <span class="tile-lane-static__label">{xLaneLabel}</span>
        <div class="tile-rack tile-rack--centered">
          {#each xIndices as idx (idx)}
            {@render dualCueTile('x-pos', `lane-x-${idx}`)}
          {/each}
        </div>
      </div>
      <div class="tile-divider" aria-hidden="true"></div>
      <div class="tile-lane-static">
        <span class="tile-lane-static__label">{oneLaneLabel}</span>
        <div class="tile-rack tile-rack--centered">
          {#each oneIndices as idx (idx)}
            {@render dualCueTile('one-pos', `lane-one-${idx}`)}
          {/each}
        </div>
      </div>
    </div>
  {:else}
    <div class="tile-board" class:tile-board--machine={machineFrame}>
      <div class="tile-board-head">
        <span class="tile-lane-label">{boardTitle}</span>
        <div class="alg-pill" class:alg-pill--leaf={revealed} data-built-expr-key={builtExprKey}>
          <MathExpression exprKey={builtExprKey} {renderedMathMap} size="md" />
        </div>
      </div>

      <div class="tile-lane-grid">
        <div class="tile-lane" data-tile-lane="x-bars">
          <div class="tile-lane-label">
            <span class="tile-lane-label-main">
              <span class="cue-swatch cue-swatch--x" aria-hidden="true"></span>
              <span>{xLaneLabel}</span>
            </span>
            <span class="tile-lane-count" data-lane-count="x">{clampedX}</span>
          </div>

          <div class="tile-rack" aria-live="polite">
            {#if clampedX === 0}
              <span class="tile-empty-hint">Add x-bars below</span>
            {:else}
              {#each xIndices as idx (idx)}
                {@render dualCueTile('x-pos', `builder-x-${idx}`)}
              {/each}
            {/if}
          </div>

          <div class="tile-lane-actions">
            <button
              type="button"
              id="{safeId}-add-x"
              class="tile-ctrl-btn"
              disabled={disabled || clampedX >= maxX}
              aria-label="Add one x-bar"
              data-tile-action="add-x"
              onclick={() => handleAdjust('x', 1)}
            >
              <span class="cue-swatch cue-swatch--x" aria-hidden="true"></span>
              <span>+ x</span>
            </button>
            <button
              type="button"
              id="{safeId}-sub-x"
              class="tile-ctrl-btn"
              disabled={disabled || clampedX <= 0}
              aria-label="Remove one x-bar"
              data-tile-action="remove-x"
              onclick={() => handleAdjust('x', -1)}
            >
              <span class="cue-swatch cue-swatch--x" aria-hidden="true"></span>
              <span>Remove x</span>
            </button>
          </div>
        </div>

        <div class="tile-divider" aria-hidden="true"></div>

        <div class="tile-lane" data-tile-lane="one-tiles">
          <div class="tile-lane-label">
            <span class="tile-lane-label-main">
              <span class="cue-swatch cue-swatch--one" aria-hidden="true"></span>
              <span>{oneLaneLabel}</span>
            </span>
            <span class="tile-lane-count" data-lane-count="one">{clampedOnes}</span>
          </div>

          <div class="tile-rack" aria-live="polite">
            {#if clampedOnes === 0}
              <span class="tile-empty-hint">Add 1-tiles below</span>
            {:else}
              {#each oneIndices as idx (idx)}
                {@render dualCueTile('one-pos', `builder-one-${idx}`)}
              {/each}
            {/if}
          </div>

          <div class="tile-lane-actions">
            <button
              type="button"
              id="{safeId}-add-1"
              class="tile-ctrl-btn"
              disabled={disabled || clampedOnes >= maxOnes}
              aria-label="Add one 1-tile"
              data-tile-action="add-one"
              onclick={() => handleAdjust('one', 1)}
            >
              <span class="cue-swatch cue-swatch--one" aria-hidden="true"></span>
              <span>+ 1</span>
            </button>
            <button
              type="button"
              id="{safeId}-sub-1"
              class="tile-ctrl-btn"
              disabled={disabled || clampedOnes <= 0}
              aria-label="Remove one 1-tile"
              data-tile-action="remove-one"
              onclick={() => handleAdjust('one', -1)}
            >
              <span class="cue-swatch cue-swatch--one" aria-hidden="true"></span>
              <span>Remove 1</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .alg-canvas {
    --alg-manip-a-ink: #0d2806;
    --alg-manip-b-ink: #072438;
    --alg-sky-hatch-stroke: rgba(255, 255, 255, 0.44);
    --alg-neg-bg: #fde8e8;
    --alg-neg-border: #b91c1c;
    --alg-neg-ink: #7f1d1d;
    --alg-coral-hatch-stroke: rgba(220, 38, 38, 0.28);
    --alg-font-math: 'Cambria Math', 'STIX Two Math', Georgia, 'Times New Roman', serif;

    width: 100%;
  }

  .alg-canvas[data-tile-canvas-mode='rack'] {
    width: auto;
  }

  :global([data-theme='dark']) .alg-canvas {
    --alg-manip-b-ink: #061c2c;
    --alg-sky-hatch-stroke: rgba(15, 17, 21, 0.3);
    --alg-neg-bg: #2f171b;
    --alg-neg-border: #f87171;
    --alg-neg-ink: #fecaca;
    --alg-coral-hatch-stroke: rgba(248, 113, 113, 0.36);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .alg-canvas {
      --alg-manip-b-ink: #061c2c;
      --alg-sky-hatch-stroke: rgba(15, 17, 21, 0.3);
      --alg-neg-bg: #2f171b;
      --alg-neg-border: #f87171;
      --alg-neg-ink: #fecaca;
      --alg-coral-hatch-stroke: rgba(248, 113, 113, 0.36);
    }
  }

  .alg-tile {
    position: relative;
    z-index: 10;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    font-family: var(--alg-font-math);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    flex-shrink: 0;
    transition:
      transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 220ms ease;
  }

  .alg-tile__label {
    position: relative;
    z-index: 2;
    line-height: 1;
    pointer-events: none;
    white-space: nowrap;
  }

  /* Non-integer ~2.39:1 aspect ratio so x-bars never visually look like an integer count of 1-tiles. */
  .alg-tile--x-pos {
    width: 86px;
    height: 36px;
    font-size: 18px;
    font-style: italic;
    color: var(--alg-manip-a-ink);
    background: linear-gradient(180deg, var(--manip-a-top) 0%, var(--manip-a-bot) 100%);
    border: 1.5px solid var(--manip-a-rim);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.24),
      inset 0 -2.5px 0 var(--manip-a-lip);
  }

  .alg-tile--one-pos {
    width: 36px;
    height: 36px;
    font-size: 16px;
    font-family: var(--font-sans);
    color: var(--alg-manip-b-ink);
    background: linear-gradient(180deg, var(--manip-b-top) 0%, var(--manip-b-bot) 100%);
    border: 1.5px solid var(--manip-b-rim);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.24),
      inset 0 -2.5px 0 var(--manip-b-lip);
  }

  .alg-tile--x-neg {
    width: 86px;
    height: 36px;
    font-size: 17px;
    color: var(--alg-neg-ink);
    background-color: var(--alg-neg-bg);
    border: 1.5px dashed var(--alg-neg-border);
    box-shadow: inset 0 -2px 0 rgba(185, 28, 28, 0.2);
  }

  .alg-tile--one-neg {
    width: 36px;
    height: 36px;
    font-size: 15px;
    font-family: var(--font-sans);
    color: var(--alg-neg-ink);
    background-color: var(--alg-neg-bg);
    border: 1.5px dashed var(--alg-neg-border);
    box-shadow: inset 0 -2px 0 rgba(185, 28, 28, 0.2);
  }

  .alg-tile--compact.alg-tile--x-pos,
  .alg-tile--compact.alg-tile--x-neg {
    width: 72px;
    height: 30px;
    font-size: 16px;
  }

  .alg-tile--compact.alg-tile--one-pos,
  .alg-tile--compact.alg-tile--one-neg {
    width: 30px;
    height: 30px;
    font-size: 14px;
  }

  .alg-tile--cancelled {
    opacity: 0;
    pointer-events: none;
  }

  .tile-pattern-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    pointer-events: none;
    z-index: 1;
  }

  .tile-board {
    width: 100%;
    border-radius: 16px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
    padding: 12px 16px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .tile-board--machine {
    border-color: var(--color-btn-outline-border);
  }

  .tile-board-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .alg-pill {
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

  .alg-pill--leaf {
    background-color: var(--color-success-subtle);
    color: var(--color-success-fg);
    border-color: var(--color-success-border);
  }

  .tile-lane-grid {
    display: grid;
    grid-template-columns: 1.15fr 1px 1fr;
    gap: 12px;
    align-items: stretch;
    min-height: 118px;
  }

  .tile-lanes-static {
    width: 100%;
    display: grid;
    grid-template-columns: 1.15fr 1px 1fr;
    gap: 10px;
    align-items: center;
    padding: 8px 10px;
    border-radius: 12px;
    background-color: var(--color-surface);
    border: 1.5px solid var(--color-border);
  }

  .tile-lane-static {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    min-width: 0;
  }

  .tile-lane-static__label {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-secondary);
  }

  .tile-divider {
    background-color: var(--color-border);
    width: 1px;
    align-self: stretch;
  }

  .tile-lane {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
    min-width: 0;
  }

  .tile-lane-label {
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text-secondary);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
  }

  .tile-lane-label-main {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .tile-lane-count {
    font-variant-numeric: tabular-nums;
  }

  .tile-rack {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 7px;
    min-height: 44px;
  }

  .tile-rack--centered {
    justify-content: center;
  }

  .tile-empty-hint {
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text-muted);
  }

  .tile-lane-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: nowrap;
  }

  .tile-ctrl-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 1;
    gap: 6px;
    min-height: 44px;
    min-width: 44px;
    padding: 0 11px 2px;
    border-radius: 12px;
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.15;
    white-space: nowrap;
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border: 1.5px solid var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2.5px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
    cursor: pointer;
    transition:
      transform 80ms cubic-bezier(0.2, 0, 0, 1),
      box-shadow 80ms ease,
      background-color 120ms ease,
      border-color 120ms ease,
      opacity 120ms ease;
  }

  .tile-ctrl-btn:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .tile-ctrl-btn:active:not(:disabled) {
    transform: translateY(1.5px);
    box-shadow: inset 0 1.5px 2px rgba(0, 0, 0, 0.22);
  }

  .tile-ctrl-btn:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 2px;
  }

  .tile-ctrl-btn:disabled {
    opacity: 0.46;
    cursor: not-allowed;
    pointer-events: none;
  }

  .cue-swatch {
    display: inline-block;
    flex-shrink: 0;
    border-radius: 3px;
    vertical-align: middle;
  }

  .cue-swatch--x {
    width: 18px;
    height: 10px;
    background: linear-gradient(180deg, var(--manip-a-top) 0%, var(--manip-a-bot) 100%);
    border: 1px solid var(--manip-a-rim);
    box-shadow: inset 0 -1.5px 0 var(--manip-a-lip);
  }

  .cue-swatch--one {
    width: 12px;
    height: 12px;
    background:
      repeating-linear-gradient(
        45deg,
        transparent,
        transparent 2.5px,
        var(--alg-sky-hatch-stroke) 2.5px,
        var(--alg-sky-hatch-stroke) 4px
      ),
      linear-gradient(180deg, var(--manip-b-top) 0%, var(--manip-b-bot) 100%);
    border: 1px solid var(--manip-b-rim);
    box-shadow: inset 0 -1.5px 0 var(--manip-b-lip);
  }

  @media (max-width: 640px) {
    .alg-tile--x-pos,
    .alg-tile--x-neg {
      width: 72px;
      height: 30px;
      font-size: 16px;
    }

    .alg-tile--one-pos,
    .alg-tile--one-neg {
      width: 30px;
      height: 30px;
      font-size: 14px;
    }

    .tile-board {
      padding: 10px 12px;
      gap: 8px;
    }

    .tile-lane-grid {
      grid-template-columns: 1fr;
      gap: 8px;
      min-height: 0;
    }

    .tile-divider {
      width: 100%;
      height: 1px;
    }

    .tile-rack {
      min-height: 34px;
      gap: 5px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .alg-tile--x-pos,
    .alg-tile--x-neg {
      width: 64px;
      height: 27px;
      font-size: 15px;
    }

    .alg-tile--one-pos,
    .alg-tile--one-neg {
      width: 27px;
      height: 27px;
      font-size: 14px;
    }

    .tile-board {
      padding: 7px 10px;
      gap: 5px;
    }

    .tile-lane-grid {
      min-height: 92px;
      gap: 8px;
    }

    .tile-lane {
      gap: 5px;
    }

    .tile-rack {
      min-height: 28px;
      gap: 4px;
    }

    .tile-ctrl-btn {
      padding: 0 7px 2px;
      gap: 5px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .alg-tile,
    .tile-ctrl-btn {
      transition: none;
    }

    .tile-ctrl-btn:active:not(:disabled) {
      transform: none;
    }
  }
</style>
