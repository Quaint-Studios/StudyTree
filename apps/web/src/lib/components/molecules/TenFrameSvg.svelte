<script lang="ts">
  import type {
    FiveFrameStimulus,
    FrameCell,
    ManipulativeShape,
    TenFrameStimulus,
    TokenGroup,
  } from '#lib/domain/exercises/subitizing/types.ts';

  type Props = {
    stimulus: FiveFrameStimulus | TenFrameStimulus;
    showTokens: boolean;
    showRevealBars: boolean;
    cheerTokens?: boolean;
    idPrefix?: string;
    class?: string;
  };

  interface RevealBar {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly group: TokenGroup;
  }

  const CELL_SIZE = 50;
  const CELL_GAP = 7;
  const CELL_X0 = 21;
  const TOKEN_SCALE = 0.88;
  const TOKEN_SIZE = 34 * TOKEN_SCALE;
  const TOKEN_RADIUS = TOKEN_SIZE / 2;

  let {
    stimulus,
    showTokens,
    showRevealBars,
    cheerTokens = false,
    idPrefix,
    class: className = '',
  }: Props = $props();

  const fallbackId = $props.id();
  const safePrefix = $derived((idPrefix ?? fallbackId).replace(/[^a-zA-Z0-9_-]/g, ''));
  const isTenFrame = $derived(stimulus.kind === 'ten-frame');
  const viewBox = $derived(isTenFrame ? '0 0 320 164' : '0 0 320 100');
  const titleText = $derived(isTenFrame ? 'Ten-frame display' : 'Five-frame display');
  const cellY0 = $derived(isTenFrame ? 26 : 24);
  const trayY = $derived(isTenFrame ? 16 : 14);
  const trayHeight = $derived(isTenFrame ? 127 : 70);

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

  function buildRowBars(rowCells: readonly FrameCell[], y: number, rowKey: string): RevealBar[] {
    const bars: RevealBar[] = [];
    let col = 0;
    while (col < rowCells.length) {
      const group = rowCells[col]?.group ?? null;
      if (group === null) {
        col += 1;
        continue;
      }
      const startCol = col;
      while (col < rowCells.length && rowCells[col]?.group === group) {
        col += 1;
      }
      const len = col - startCol;
      bars.push({
        id: `${rowKey}-${startCol}-${group}`,
        x: CELL_X0 + startCol * (CELL_SIZE + CELL_GAP),
        y,
        width: len * CELL_SIZE + (len - 1) * CELL_GAP,
        group,
      });
    }
    return bars;
  }

  const cellSlots = $derived.by(() => {
    let hopOrder = 0;
    return stimulus.cells.map((cell) => {
      const col = cell.index % 5;
      const row = Math.floor(cell.index / 5);
      const wx = CELL_X0 + col * (CELL_SIZE + CELL_GAP);
      const wy = cellY0 + row * (CELL_SIZE + CELL_GAP);
      const cx = wx + CELL_SIZE / 2;
      const cy = wy + CELL_SIZE / 2;
      const filled = showTokens && cell.group !== null;
      const currentHopIndex = filled ? hopOrder : -1;
      if (filled) {
        hopOrder += 1;
      }
      return {
        index: cell.index,
        group: cell.group,
        cx,
        cy,
        tokenY: cy - 1,
        filled,
        hopIndex: currentHopIndex,
        clipId: `${safePrefix}-well-${cell.index}`,
      };
    });
  });

  const revealBars = $derived.by<RevealBar[]>(() => {
    if (!showRevealBars || !showTokens) return [];
    if (!isTenFrame) {
      return buildRowBars(stimulus.cells.slice(0, 5), 85, 'f5');
    }
    return [
      ...buildRowBars(stimulus.cells.slice(0, 5), 11.5, 'top'),
      ...buildRowBars(stimulus.cells.slice(5, 10), 145, 'bot'),
    ];
  });

  const shape: ManipulativeShape = $derived(stimulus.shape);
</script>

{#snippet shapeEl(
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke?: string,
  strokeWidth?: number,
  opacity?: number,
)}
  {#if shape === 'hex'}
    <path
      d={buildHexPath(cx, cy, size * 0.54)}
      {fill}
      {stroke}
      stroke-width={strokeWidth}
      {opacity}
    />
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
      {opacity}
    />
  {/if}
{/snippet}

<svg
  class="ten-frame-svg {className}"
  {viewBox}
  role="img"
  aria-label={titleText}
  xmlns="http://www.w3.org/2000/svg"
>
  <title>{titleText}</title>
  <defs>
    <linearGradient id="{safePrefix}-grad-a" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" class="stop-a-top" />
      <stop offset="100%" class="stop-a-bot" />
    </linearGradient>
    <linearGradient id="{safePrefix}-grad-b" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" class="stop-b-top" />
      <stop offset="100%" class="stop-b-bot" />
    </linearGradient>
    <clipPath id="{safePrefix}-tray">
      <rect x="12" y={trayY} width="296" height={trayHeight} rx="20" />
    </clipPath>
    {#each cellSlots as slot (slot.index)}
      <clipPath id={slot.clipId}>
        {#if shape === 'hex'}
          <path d={buildHexPath(slot.cx, slot.cy, (CELL_SIZE - 1) * 0.54)} />
        {:else}
          <rect
            x={(slot.cx - (CELL_SIZE - 1) / 2).toFixed(1)}
            y={(slot.cy - (CELL_SIZE - 1) / 2).toFixed(1)}
            width={(CELL_SIZE - 1).toFixed(1)}
            height={(CELL_SIZE - 1).toFixed(1)}
            rx={((CELL_SIZE - 1) * 0.36).toFixed(1)}
          />
        {/if}
      </clipPath>
    {/each}
  </defs>

  <rect x="12" y={trayY + 3.5} width="296" height={trayHeight} rx="20" fill="var(--tray-lip)" />
  <rect x="12" y={trayY} width="296" height={trayHeight} rx="20" fill="var(--tray-bg)" />
  <g clip-path="url(#{safePrefix}-tray)">
    <rect
      x="12"
      y={trayY + 1.5}
      width="296"
      height={trayHeight}
      rx="20"
      fill="none"
      stroke="var(--tray-inner-top)"
      stroke-width="2"
    />
  </g>
  <rect
    x="12"
    y={trayY}
    width="296"
    height={trayHeight}
    rx="20"
    fill="none"
    stroke="var(--tray-border)"
    stroke-width="1.35"
  />

  {#each cellSlots as slot (slot.index)}
    <g>
      {@render shapeEl(
        slot.cx,
        slot.cy,
        CELL_SIZE - 1,
        slot.filled ? 'var(--well-fill)' : 'var(--well-empty)',
      )}
      <g clip-path="url(#{slot.clipId})">
        {@render shapeEl(
          slot.cx,
          slot.cy + 2.4,
          CELL_SIZE + 1.5,
          'none',
          'var(--well-recess)',
          4.2,
        )}
      </g>
      {@render shapeEl(slot.cx, slot.cy, CELL_SIZE - 1, 'none', 'var(--well-border)', 1.25)}
      {#if !slot.filled}
        {@render shapeEl(slot.cx, slot.cy, 7.5, 'var(--well-socket)', undefined, undefined, 0.72)}
      {/if}
    </g>
  {/each}

  {#each cellSlots as slot (slot.index)}
    {#if slot.filled && slot.group !== null}
      {@const isB = slot.group === 'B'}
      {@const gx = Number((slot.cx - TOKEN_RADIUS * 0.2).toFixed(1))}
      {@const gy = Number((slot.tokenY - TOKEN_RADIUS * 0.48).toFixed(1))}
      {@const smilePath = isB ? buildSmilePath(slot.cx, slot.tokenY, TOKEN_RADIUS) : ''}
      <g
        class={cheerTokens ? 'token-hop' : ''}
        style:animation-delay={cheerTokens ? `${slot.hopIndex * 32}ms` : undefined}
      >
        {@render shapeEl(
          slot.cx,
          slot.tokenY + 5.5 * TOKEN_SCALE,
          TOKEN_SIZE * 0.94,
          'var(--manip-shadow)',
        )}
        {@render shapeEl(
          slot.cx,
          slot.tokenY + 3.9 * TOKEN_SCALE,
          TOKEN_SIZE,
          isB ? 'var(--manip-b-lip)' : 'var(--manip-a-lip)',
        )}
        {@render shapeEl(
          slot.cx,
          slot.tokenY,
          TOKEN_SIZE,
          `url(#${safePrefix}-grad-${isB ? 'b' : 'a'})`,
          isB ? 'var(--manip-b-rim)' : 'var(--manip-a-rim)',
          1.35,
        )}
        <ellipse
          cx={gx}
          cy={gy}
          rx={(TOKEN_RADIUS * 0.42).toFixed(1)}
          ry={(TOKEN_RADIUS * 0.16).toFixed(1)}
          fill="var(--manip-gloss)"
          transform="rotate(-12 {gx} {gy})"
        />
        {#if isB}
          <path
            d={smilePath}
            fill="none"
            stroke="rgba(10, 25, 60, 0.28)"
            stroke-width={(3.1 * TOKEN_SCALE).toFixed(1)}
            stroke-linecap="round"
            transform="translate(0 {(0.9 * TOKEN_SCALE).toFixed(1)})"
          />
          <path
            d={smilePath}
            fill="none"
            stroke="rgba(255, 255, 255, 0.92)"
            stroke-width={(2.4 * TOKEN_SCALE).toFixed(1)}
            stroke-linecap="round"
          />
        {/if}
      </g>
    {/if}
  {/each}

  {#each revealBars as bar (bar.id)}
    <rect
      x={bar.x}
      y={bar.y}
      width={bar.width}
      height="4"
      rx="2"
      fill={bar.group === 'B' ? 'var(--manip-b-bot)' : 'var(--manip-a-bot)'}
    />
  {/each}
</svg>

<style>
  .ten-frame-svg {
    width: 100%;
    max-width: 430px;
    height: auto;
    max-height: 100%;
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

  @media (prefers-reduced-motion: reduce) {
    .token-hop {
      animation: none;
    }
  }
</style>
