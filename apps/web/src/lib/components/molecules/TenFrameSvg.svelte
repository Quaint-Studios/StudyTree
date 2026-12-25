<script lang="ts">
  import type {
    FiveFrameStimulus,
    FrameCell,
    ManipulativeShape,
    TenFrameStimulus,
    TokenGroup,
  } from '#lib/domain/exercises/subitizing/types.ts';

  type VfxMode = 'none' | 'entry-snap' | 'reveal-sweep';

  type Props = {
    stimulus: FiveFrameStimulus | TenFrameStimulus;
    showTokens: boolean;
    showRevealBars: boolean;
    partBrackets?: boolean;
    highlightEmptyWells?: boolean;
    vfxMode?: VfxMode;
    reducedMotion?: boolean;
    cheerTokens?: boolean;
    interactiveWells?: boolean;
    lockedWellCount?: number;
    placedWellIndices?: readonly number[];
    idlePulse?: boolean;
    onToggleWell?: (wellIndex: number) => void;
    idPrefix?: string;
    class?: string;
  };

  interface RevealBar {
    readonly id: string;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly group: TokenGroup;
    readonly count: number;
    readonly position: 'top' | 'bottom';
    readonly orderIndex: number;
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
    partBrackets = false,
    highlightEmptyWells = false,
    vfxMode = 'none',
    reducedMotion = false,
    cheerTokens = false,
    interactiveWells = false,
    lockedWellCount = 0,
    placedWellIndices,
    idlePulse = false,
    onToggleWell,
    idPrefix,
    class: className = '',
  }: Props = $props();

  const fallbackId = $props.id();
  const safePrefix = $derived((idPrefix ?? fallbackId).replace(/[^a-zA-Z0-9_-]/g, ''));
  const isTenFrame = $derived(stimulus.kind === 'ten-frame');
  const showPartBrackets = $derived(partBrackets && showRevealBars && showTokens);
  const effectiveVfxMode = $derived<VfxMode>(reducedMotion ? 'none' : vfxMode);
  const padTop = $derived(partBrackets && isTenFrame ? 16 : 0);
  const padBot = $derived(partBrackets ? 18 : 0);
  const viewBox = $derived(`0 ${-padTop} 320 ${(isTenFrame ? 164 : 100) + padTop + padBot}`);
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

  function buildRowBars(
    rowCells: readonly FrameCell[],
    y: number,
    rowKey: string,
    position: 'top' | 'bottom',
    startOrder: number,
  ): RevealBar[] {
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
        count: len,
        position,
        orderIndex: startOrder + bars.length,
      });
    }
    return bars;
  }

  function buildBracketGeometry(bar: RevealBar) {
    const isB = bar.group === 'B';
    const x1 = bar.x + 1.5;
    const x2 = bar.x + bar.width - 1.5;
    const midX = (x1 + x2) / 2;
    const isTop = bar.position === 'top';
    const yEdge = isTop ? bar.y + 5 : bar.y - 3;
    const yTip = isTop ? bar.y - 2.5 : bar.y + 4.5;
    const pathD = `M ${x1.toFixed(1)} ${yEdge.toFixed(1)} L ${x1.toFixed(1)} ${yTip.toFixed(1)} L ${x2.toFixed(1)} ${yTip.toFixed(1)} L ${x2.toFixed(1)} ${yEdge.toFixed(1)}`;
    const pillW = isB ? 34 : 26;
    const pillH = 20;
    const pillY = isTop ? yTip - pillH / 2 - 1 : yTip - pillH / 2 + 1;
    const textX = isB ? midX - 4 : midX;
    const miniSmileD = isB
      ? `M ${(midX + 4.5).toFixed(1)} ${(pillY + 10.2).toFixed(1)} Q ${(midX + 7.5).toFixed(1)} ${(pillY + 13.4).toFixed(1)} ${(midX + 10.5).toFixed(1)} ${(pillY + 10.2).toFixed(1)}`
      : '';
    return {
      isB,
      pathD,
      pillX: (midX - pillW / 2).toFixed(1),
      pillY: pillY.toFixed(1),
      pillW,
      pillH,
      textX: textX.toFixed(1),
      textY: (pillY + 14).toFixed(1),
      miniSmileD,
      strokeColor: isB ? 'var(--manip-b-bot)' : 'var(--manip-a-bot)',
      pillBg: isB ? 'var(--av-sky-bg)' : 'var(--color-brand-subtle)',
      pillFg: isB ? 'var(--av-sky-fg)' : 'var(--color-brand-subtle-fg)',
      pillBd: isB ? 'var(--manip-b-rim)' : 'var(--manip-a-rim)',
    };
  }

  const placedSet = $derived(placedWellIndices !== undefined ? new Set(placedWellIndices) : null);

  function handleWellActivate(wellIndex: number) {
    if (!interactiveWells || wellIndex < lockedWellCount) return;
    onToggleWell?.(wellIndex);
  }

  function handleWellKeydown(event: KeyboardEvent, wellIndex: number) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      handleWellActivate(wellIndex);
    }
  }

  const cellSlots = $derived.by(() => {
    let hopOrder = 0;
    let groupAOrder = 0;
    let groupBOrder = 0;
    return stimulus.cells.map((cell) => {
      const col = cell.index % 5;
      const row = Math.floor(cell.index / 5);
      const wx = CELL_X0 + col * (CELL_SIZE + CELL_GAP);
      const wy = cellY0 + row * (CELL_SIZE + CELL_GAP);
      const cx = wx + CELL_SIZE / 2;
      const cy = wy + CELL_SIZE / 2;
      const isLocked = interactiveWells && cell.index < lockedWellCount;
      const isInteractive = interactiveWells && !isLocked;
      let effectiveGroup: TokenGroup | null = cell.group;
      let isPlaced = false;
      if (isInteractive) {
        if (placedSet !== null) {
          isPlaced = placedSet.has(cell.index);
          effectiveGroup = isPlaced ? 'B' : null;
        } else {
          isPlaced = cell.group === 'B';
          effectiveGroup = cell.group;
        }
      } else if (isLocked) {
        effectiveGroup = cell.group ?? 'A';
      }
      const filled = showTokens && effectiveGroup !== null;
      const currentHopIndex = filled ? hopOrder : -1;
      let sweepGroupIndex = -1;
      if (filled) {
        hopOrder += 1;
        sweepGroupIndex = effectiveGroup === 'B' ? groupBOrder++ : groupAOrder++;
      }
      return {
        index: cell.index,
        group: effectiveGroup,
        cx,
        cy,
        tokenY: cy - 1,
        filled,
        isLocked,
        isInteractive,
        isPlaced,
        hopIndex: currentHopIndex,
        sweepGroupIndex,
        clipId: `${safePrefix}-well-${cell.index}`,
      };
    });
  });

  const revealBars = $derived.by<RevealBar[]>(() => {
    if (!showRevealBars || !showTokens) return [];
    if (!isTenFrame) {
      return buildRowBars(
        stimulus.cells.slice(0, 5),
        showPartBrackets ? 88 : 85,
        'f5',
        'bottom',
        0,
      );
    }
    const topBars = buildRowBars(
      stimulus.cells.slice(0, 5),
      showPartBrackets ? 9.5 : 11.5,
      'top',
      'top',
      0,
    );
    const botBars = buildRowBars(
      stimulus.cells.slice(5, 10),
      showPartBrackets ? 147 : 145,
      'bot',
      'bottom',
      topBars.length,
    );
    return [...topBars, ...botBars];
  });

  const shape: ManipulativeShape = $derived(stimulus.shape);
  const renderEmptyWellOutlines = $derived(highlightEmptyWells && isTenFrame && showTokens);
</script>

{#snippet shapeEl(
  cx: number,
  cy: number,
  size: number,
  fill: string,
  stroke?: string,
  strokeWidth?: number,
  opacity?: number,
  strokeDasharray?: string,
  elClass?: string,
)}
  {#if shape === 'hex'}
    <path
      class={elClass}
      d={buildHexPath(cx, cy, size * 0.54)}
      {fill}
      {stroke}
      stroke-width={strokeWidth}
      stroke-dasharray={strokeDasharray}
      {opacity}
    />
  {:else}
    <rect
      class={elClass}
      x={(cx - size / 2).toFixed(1)}
      y={(cy - size / 2).toFixed(1)}
      width={size.toFixed(1)}
      height={size.toFixed(1)}
      rx={(size * 0.36).toFixed(1)}
      {fill}
      {stroke}
      stroke-width={strokeWidth}
      stroke-dasharray={strokeDasharray}
      {opacity}
    />
  {/if}
{/snippet}

{#snippet wellBody(slot: (typeof cellSlots)[number], wellStroke: string, wellStrokeWidth: number)}
  {@render shapeEl(
    slot.cx,
    slot.cy,
    CELL_SIZE - 1,
    slot.filled ? 'var(--well-fill)' : 'var(--well-empty)',
  )}
  <g clip-path="url(#{slot.clipId})">
    {@render shapeEl(slot.cx, slot.cy + 2.4, CELL_SIZE + 1.5, 'none', 'var(--well-recess)', 4.2)}
  </g>
  {@render shapeEl(slot.cx, slot.cy, CELL_SIZE - 1, 'none', wellStroke, wellStrokeWidth)}
  {#if !slot.filled}
    {@render shapeEl(slot.cx, slot.cy, 7.5, 'var(--well-socket)', undefined, undefined, 0.72)}
  {:else if slot.group !== null && (effectiveVfxMode === 'entry-snap' || (slot.isInteractive && !reducedMotion))}
    <g
      class="well-snap-ripple"
      style:animation-delay="{slot.isInteractive ? 70 : slot.hopIndex * 30 + 70}ms"
    >
      {@render shapeEl(
        slot.cx,
        slot.cy,
        CELL_SIZE - 5,
        'none',
        slot.group === 'B' ? 'var(--manip-b-bot)' : 'var(--manip-a-bot)',
        2,
      )}
    </g>
  {/if}
{/snippet}

<svg
  class="ten-frame-svg {className}"
  {viewBox}
  role={interactiveWells ? 'group' : 'img'}
  aria-label={titleText}
  data-reduced-motion={reducedMotion ? 'true' : undefined}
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
    {@const wellStroke =
      showPartBrackets && slot.filled && slot.group !== null
        ? slot.group === 'B'
          ? 'var(--manip-b-rim)'
          : 'var(--manip-a-rim)'
        : 'var(--well-border)'}
    {@const wellStrokeWidth = showPartBrackets && slot.filled ? 1.9 : 1.25}
    {#if slot.isInteractive}
      {@const wellAriaLabel = slot.isPlaced
        ? `Spot ${slot.index + 1}, blue counter placed`
        : `Spot ${slot.index + 1}, empty`}
      {@const isIdleNudged = idlePulse && !slot.filled}
      <g
        class="well-hit"
        class:is-idle-nudge={isIdleNudged}
        role="button"
        tabindex="0"
        aria-pressed={slot.isPlaced}
        aria-label={wellAriaLabel}
        data-well-index={slot.index}
        onclick={() => handleWellActivate(slot.index)}
        onkeydown={(event) => handleWellKeydown(event, slot.index)}
      >
        <rect
          x={(slot.cx - (CELL_SIZE + 4) / 2).toFixed(1)}
          y={(slot.cy - (CELL_SIZE + 4) / 2).toFixed(1)}
          width={(CELL_SIZE + 4).toFixed(1)}
          height={(CELL_SIZE + 4).toFixed(1)}
          rx="14"
          fill="transparent"
        />
        {@render wellBody(slot, wellStroke, wellStrokeWidth)}
        {#if !slot.filled}
          {@render shapeEl(
            slot.cx,
            slot.cy,
            CELL_SIZE - 8,
            'none',
            'var(--manip-b-rim)',
            1.35,
            0.85,
            '4 3.5',
          )}
          {#if !reducedMotion}
            {@render shapeEl(
              slot.cx,
              slot.cy,
              CELL_SIZE - 2,
              'var(--manip-b-glow)',
              'var(--manip-b-top)',
              2.4,
              undefined,
              undefined,
              'well-idle-halo',
            )}
          {/if}
          {@render shapeEl(
            slot.cx,
            slot.cy,
            CELL_SIZE - 5,
            'none',
            'var(--manip-b-rim)',
            2.2,
            undefined,
            '4 3.5',
            'well-idle-static-ring',
          )}
        {/if}
        {@render shapeEl(
          slot.cx,
          slot.cy,
          CELL_SIZE - 2,
          'none',
          'var(--manip-b-rim)',
          2,
          undefined,
          undefined,
          'well-hover-ring',
        )}
      </g>
    {:else}
      <g>
        {@render wellBody(slot, wellStroke, wellStrokeWidth)}
        {#if renderEmptyWellOutlines && !slot.filled && slot.index >= 5}
          {@render shapeEl(
            slot.cx,
            slot.cy,
            CELL_SIZE - 8,
            'none',
            'var(--av-sky-fg)',
            1.6,
            0.82,
            '4 3.5',
            'well-empty-outline',
          )}
        {/if}
      </g>
    {/if}
  {/each}

  {#each cellSlots as slot (slot.index)}
    {#if slot.filled && slot.group !== null}
      {@const isB = slot.group === 'B'}
      {@const gx = Number((slot.cx - TOKEN_RADIUS * 0.2).toFixed(1))}
      {@const gy = Number((slot.tokenY - TOKEN_RADIUS * 0.48).toFixed(1))}
      {@const smilePath = isB ? buildSmilePath(slot.cx, slot.tokenY, TOKEN_RADIUS) : ''}
      {@const tokenAnimClass =
        effectiveVfxMode === 'reveal-sweep'
          ? 'token-sweep-wave'
          : effectiveVfxMode === 'entry-snap' || (slot.isInteractive && !reducedMotion)
            ? 'token-snap-settle'
            : !reducedMotion && cheerTokens
              ? 'token-hop'
              : ''}
      {@const tokenAnimDelay =
        effectiveVfxMode === 'reveal-sweep'
          ? `${isB ? 240 + slot.sweepGroupIndex * 45 : slot.sweepGroupIndex * 38}ms`
          : slot.isInteractive && !reducedMotion
            ? '0ms'
            : effectiveVfxMode === 'entry-snap'
              ? `${slot.hopIndex * 30}ms`
              : !reducedMotion && cheerTokens
                ? `${slot.hopIndex * 32}ms`
                : undefined}
      <g
        class={tokenAnimClass}
        class:token-noninteractive={slot.isInteractive}
        style:animation-delay={tokenAnimDelay}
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
    {@const doSweep = effectiveVfxMode === 'reveal-sweep'}
    {@const sweepDelay = bar.orderIndex * 220}
    {#if showPartBrackets}
      {@const geo = buildBracketGeometry(bar)}
      <g class="part-bracket" data-part-group={bar.group}>
        <path
          class={doSweep ? 'bracket-sweep' : ''}
          style:animation-delay={doSweep ? `${sweepDelay}ms` : undefined}
          d={geo.pathD}
          fill="none"
          stroke={geo.strokeColor}
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <g
          class={doSweep ? 'bracket-pill-fade' : ''}
          style:animation-delay={doSweep ? `${sweepDelay + 170}ms` : undefined}
        >
          <rect
            x={geo.pillX}
            y={geo.pillY}
            width={geo.pillW}
            height={geo.pillH}
            rx="10"
            fill={geo.pillBg}
            stroke={geo.pillBd}
            stroke-width="1.4"
          />
          <text
            x={geo.textX}
            y={geo.textY}
            text-anchor="middle"
            fill={geo.pillFg}
            class="part-bracket__count"
          >
            {bar.count}
          </text>
          {#if geo.isB}
            <path
              class="part-bracket__smile"
              d={geo.miniSmileD}
              fill="none"
              stroke={geo.pillFg}
              stroke-width="1.5"
              stroke-linecap="round"
            />
          {/if}
        </g>
      </g>
    {:else}
      <rect
        class={doSweep ? 'bracket-sweep' : ''}
        style:animation-delay={doSweep ? `${sweepDelay}ms` : undefined}
        x={bar.x}
        y={bar.y}
        width={bar.width}
        height="4"
        rx="2"
        fill={bar.group === 'B' ? 'var(--manip-b-bot)' : 'var(--manip-a-bot)'}
      />
    {/if}
  {/each}
</svg>

<style>
  .ten-frame-svg {
    width: 100%;
    max-width: 430px;
    height: auto;
    max-height: 100%;
    display: block;
    overflow: visible;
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

  .part-bracket__count {
    font-family: var(--font-display);
    font-size: 12px;
    font-weight: 700;
  }

  .well-empty-outline {
    pointer-events: none;
  }

  .well-hit {
    cursor: pointer;
    outline: none;
  }

  .well-hover-ring {
    opacity: 0;
    transition: opacity 120ms ease;
    pointer-events: none;
  }

  .well-hit:hover .well-hover-ring {
    opacity: 0.9;
  }

  .well-hit:focus-visible .well-hover-ring {
    opacity: 1;
    stroke: var(--color-brand);
    stroke-width: 2.5;
  }

  .well-idle-halo {
    opacity: 0;
    pointer-events: none;
    transform-box: fill-box;
    transform-origin: center;
  }

  .well-idle-static-ring {
    opacity: 0;
    pointer-events: none;
  }

  .well-hit.is-idle-nudge .well-idle-halo {
    animation: well-idle-nudge 1.6s ease-in-out infinite;
  }

  .ten-frame-svg[data-reduced-motion='true'] .well-hit.is-idle-nudge .well-idle-halo {
    animation: none;
    opacity: 0;
  }

  .ten-frame-svg[data-reduced-motion='true'] .well-hit.is-idle-nudge .well-idle-static-ring {
    opacity: 1;
  }

  @keyframes well-idle-nudge {
    0%,
    100% {
      opacity: 0.22;
      transform: scale(0.95);
    }
    50% {
      opacity: 0.9;
      transform: scale(1.04);
    }
  }

  .token-noninteractive {
    pointer-events: none;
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

  .well-snap-ripple {
    transform-box: fill-box;
    transform-origin: center;
    animation: well-seat-ripple 280ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  @keyframes well-seat-ripple {
    0% {
      transform: scale(0.76);
      opacity: 0.85;
    }
    100% {
      transform: scale(1.06);
      opacity: 0;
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

  .bracket-sweep {
    transform-box: fill-box;
    transform-origin: left center;
    animation: sweep-x 280ms cubic-bezier(0.2, 0, 0, 1) both;
  }

  @keyframes sweep-x {
    0% {
      transform: scaleX(0);
      opacity: 0.2;
    }
    100% {
      transform: scaleX(1);
      opacity: 1;
    }
  }

  .bracket-pill-fade {
    animation: pill-fade-in 180ms ease both;
  }

  @keyframes pill-fade-in {
    0% {
      opacity: 0;
      transform: translateY(3px) scale(0.92);
    }
    100% {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .token-hop,
    .token-snap-settle,
    .token-sweep-wave,
    .bracket-sweep,
    .bracket-pill-fade {
      animation: none;
    }

    .well-snap-ripple {
      animation: none;
      opacity: 0;
    }

    .well-hit.is-idle-nudge .well-idle-halo {
      animation: none;
      opacity: 0;
    }

    .well-hit.is-idle-nudge .well-idle-static-ring {
      opacity: 1;
    }

    .well-hover-ring {
      transition: none;
    }
  }
</style>
