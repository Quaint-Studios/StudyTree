<script lang="ts">
  import {
    ARM_RADIUS,
    ONE_TILE_SVG_DIMS,
    PAN_FLOOR_OFFSET_Y,
    PAN_HEIGHT,
    PAN_SADDLE_OFFSET_Y,
    PAN_WIDTH,
    PIVOT_LOWER,
    PIVOT_UPPER,
    ROBERVAL_MIN_SVG_FONT_UNITS,
    ROBERVAL_VIEWBOX,
    X_BAR_SVG_DIMS,
    computePanTokenLayout,
    computeRobervalKinematics,
  } from '#lib/domain/exercises/prealgebra/geometry.ts';
  import type {
    PanLayoutInput,
    PanTokenLayout,
    PanTokenRect,
    RobervalKinematics,
    ScaleGhostSpec,
  } from '#lib/domain/exercises/prealgebra/types.ts';

  export type PanBalanceSideSpec =
    | {
        readonly kind: 'terms';
        readonly x: number;
        readonly ones: number;
        readonly alignGroups?: number;
      }
    | {
        readonly kind: 'blocks';
        readonly items: readonly (number | '?')[];
      }
    | {
        readonly kind: 'crates';
        readonly rows: number;
        readonly xPerRow: number;
        readonly onesPerRow: number;
        readonly keepRows?: number;
      }
    | {
        readonly kind: 'equal-groups';
        readonly rows: number;
        readonly xPerRow: number;
        readonly onesPerRow: number;
        readonly keepRows?: number;
      };

  type Props = {
    kinematics?: RobervalKinematics;
    leftPanLayout?: PanTokenLayout;
    rightPanLayout?: PanTokenLayout;
    angleDeg?: number;
    clamped?: boolean;
    leftSpec?: PanBalanceSideSpec;
    rightSpec?: PanBalanceSideSpec;
    ghost?: ScaleGhostSpec | null;
    animKey?: number;
    previewLeftRemoveOnes?: boolean;
    compact?: boolean;
    instant?: boolean;
    ariaLabel?: string;
    class?: string;
  };

  let {
    kinematics,
    leftPanLayout,
    rightPanLayout,
    angleDeg = 0,
    clamped = false,
    leftSpec,
    rightSpec,
    ghost = null,
    animKey = 0,
    previewLeftRemoveOnes = false,
    compact = false,
    instant = false,
    ariaLabel,
    class: className = '',
  }: Props = $props();

  const rawId = $props.id();
  const safeId = $derived(rawId.replace(/[^a-zA-Z0-9_-]/g, ''));
  const skyPatId = $derived(`${safeId}-sky-hatch`);
  const leafGradId = $derived(`${safeId}-leaf-grad`);
  const skyGradId = $derived(`${safeId}-sky-grad`);
  const pedestalGradId = $derived(`${safeId}-pedestal-grad`);

  const resolvedKinematics = $derived.by<RobervalKinematics>(
    () => kinematics ?? computeRobervalKinematics(angleDeg, { clamped }),
  );

  function toPanLayoutInput(
    spec: PanBalanceSideSpec | undefined,
    panCenter: { readonly x: number; readonly y: number },
  ): PanLayoutInput {
    if (!spec) {
      return { kind: 'terms', x: 0, ones: 0, panCenter };
    }
    return { ...spec, panCenter };
  }

  const resolvedLeftLayout = $derived.by<PanTokenLayout>(
    () =>
      leftPanLayout ??
      computePanTokenLayout(toPanLayoutInput(leftSpec, resolvedKinematics.leftPanCenter)),
  );

  const resolvedRightLayout = $derived.by<PanTokenLayout>(
    () =>
      rightPanLayout ??
      computePanTokenLayout(toPanLayoutInput(rightSpec, resolvedKinematics.rightPanCenter)),
  );

  const leftAnchorX = PIVOT_UPPER.x - ARM_RADIUS;
  const rightAnchorX = PIVOT_UPPER.x + ARM_RADIUS;
  const halfPan = PAN_WIDTH / 2;
  const panTop = PAN_FLOOR_OFFSET_Y;
  const panBottom = PAN_SADDLE_OFFSET_Y;
  const lowerPinOffsetY = PIVOT_LOWER.y - PIVOT_UPPER.y;
  const ghostBaseY = PAN_FLOOR_OFFSET_Y - 58;

  const isClamped = $derived(resolvedKinematics.clamped);
  const isLevel = $derived(resolvedKinematics.isLevel);
  const targetDeg = $derived(resolvedKinematics.angleDeg);
  const fulcrumGlyph = $derived(resolvedKinematics.fulcrumGlyph);

  const hubFill = $derived(
    isClamped
      ? 'var(--color-surface)'
      : isLevel
        ? 'var(--color-success-subtle)'
        : 'var(--color-miss-bg)',
  );

  const hubStroke = $derived(
    isClamped
      ? 'var(--scale-clamp-accent)'
      : isLevel
        ? 'var(--scale-level-accent)'
        : 'var(--scale-clamp-accent)',
  );

  const hubInk = $derived(
    isClamped
      ? 'var(--color-text-secondary)'
      : isLevel
        ? 'var(--scale-level-ink)'
        : 'var(--scale-clamp-ink)',
  );

  const needleFill = $derived(
    !isClamped && isLevel ? 'var(--scale-level-accent)' : 'var(--scale-clamp-accent)',
  );

  const shouldRebound = $derived(
    animKey > 0 &&
      ghost !== null &&
      (ghost.type === 'split-groups' ||
        ((ghost.type === 'remove-ones' || ghost.type === 'remove-x') &&
          ghost.side !== 'left-only')),
  );

  const animateSplit = $derived(animKey > 0 && ghost?.type === 'split-groups');

  function showGhostOnSide(side: 'left' | 'right'): boolean {
    if (animKey <= 0 || ghost === null) {
      return false;
    }
    if (ghost.type !== 'remove-ones' && ghost.type !== 'remove-x') {
      return false;
    }
    if (ghost.side === 'left-only') {
      return side === 'left';
    }
    return true;
  }

  function buildGhostItems(
    spec: Extract<ScaleGhostSpec, { readonly type: 'remove-ones' | 'remove-x' }>,
  ): readonly { readonly x: number; readonly width: number; readonly height: number }[] {
    if (spec.type === 'remove-x') {
      const count = Math.max(1, Math.min(2, Math.trunc(spec.count)));
      const gap = 6;
      const w = X_BAR_SVG_DIMS.width;
      const h = X_BAR_SVG_DIMS.height;
      const totalW = count * w + (count - 1) * gap;
      const startX = -totalW / 2;
      return Array.from({ length: count }, (_, idx) => ({
        x: startX + idx * (w + gap),
        width: w,
        height: h,
      }));
    }
    const count = Math.max(1, Math.min(4, Math.trunc(spec.count)));
    const gap = 4;
    const size = ONE_TILE_SVG_DIMS.width;
    const totalW = count * size + (count - 1) * gap;
    const startX = -totalW / 2;
    return Array.from({ length: count }, (_, idx) => ({
      x: startX + idx * (size + gap),
      width: size,
      height: size,
    }));
  }

  function describePanLayout(layout: PanTokenLayout): string {
    if (layout.kind === 'blocks') {
      const labels = layout.tokens.map((tok) => (tok.label === '?' ? 'unknown' : tok.label));
      return labels.length > 0 ? labels.join(' and ') : 'empty';
    }

    const activeTokens = layout.tokens.filter((tok) => !tok.dimmed);
    const tokensToCount = activeTokens.length > 0 ? activeTokens : layout.tokens;
    let xCount = 0;
    let onesTotal = 0;

    for (const tok of tokensToCount) {
      if (tok.shape === 'x-bar') {
        xCount += 1;
      } else if (tok.shape === 'five-bar') {
        onesTotal += 5;
      } else if (tok.shape === 'one-tile') {
        onesTotal += 1;
      }
    }

    const parts: string[] = [];
    if (xCount > 0) {
      parts.push(`${xCount} ${xCount === 1 ? 'x-bar' : 'x-bars'}`);
    }
    if (onesTotal > 0) {
      parts.push(`${onesTotal} ${onesTotal === 1 ? 'one' : 'ones'}`);
    }
    return parts.length > 0 ? parts.join(' and ') : 'empty';
  }

  const resolvedAriaLabel = $derived.by(() => {
    const trimmed = ariaLabel?.trim();
    if (trimmed && trimmed.length > 0) {
      return trimmed;
    }
    const stateDesc = isClamped
      ? 'clamped level'
      : isLevel
        ? 'balanced level'
        : targetDeg > 0
          ? 'tilted right'
          : 'tilted left';
    const leftDesc = describePanLayout(resolvedLeftLayout);
    const rightDesc = describePanLayout(resolvedRightLayout);
    return `Balance scale ${stateDesc}: left pan holds ${leftDesc}, right pan holds ${rightDesc}`;
  });

  function isDashedPreviewToken(side: 'left' | 'right', tok: PanTokenRect): boolean {
    return side === 'left' && previewLeftRemoveOnes && tok.shape === 'one-tile';
  }
</script>

{#snippet renderPanToken(tok: PanTokenRect, dashedHighlight: boolean)}
  {@const bx = tok.localRect.x}
  {@const by = PAN_FLOOR_OFFSET_Y + tok.localRect.y}
  {@const bw = tok.localRect.width}
  {@const bh = tok.localRect.height}
  <g
    class:pan-group--dimmed={tok.dimmed && !animateSplit}
    class:pan-split-dim={tok.dimmed && animateSplit}
    data-pan-token={tok.shape}
    data-token-dimmed={tok.dimmed ? 'true' : 'false'}
  >
    {#if tok.shape === 'x-bar'}
      {#if tok.grounded}
        <rect
          x={bx + 2}
          y={by + bh - 1}
          width={Math.max(6, bw - 4)}
          height="2.4"
          rx="1.2"
          fill="var(--scale-seat-shadow)"
        />
      {/if}
      <rect
        x={bx}
        y={by}
        width={bw}
        height={bh}
        rx="5"
        fill="url(#{leafGradId})"
        stroke="var(--manip-a-rim)"
        stroke-width="1.5"
      />
      <rect
        x={bx + 1}
        y={by + bh - 3}
        width={bw - 2}
        height="2.5"
        rx="1.5"
        fill="var(--manip-a-lip)"
      />
      <line
        x1={bx + 4}
        y1={by + 1.5}
        x2={bx + bw - 4}
        y2={by + 1.5}
        stroke="rgba(255, 255, 255, 0.28)"
        stroke-width="1.1"
        stroke-linecap="round"
      />
      <text
        x={bx + bw / 2}
        y={by + bh / 2 + 5.8}
        text-anchor="middle"
        font-family="var(--scale-font-math)"
        font-style="italic"
        font-size="20"
        font-weight="700"
        fill="var(--scale-manip-a-ink)"
      >
        x
      </text>
    {:else if tok.shape === 'five-bar'}
      {#if tok.grounded}
        <rect
          x={bx + 2}
          y={by + bh - 1}
          width={Math.max(6, bw - 4)}
          height="2.4"
          rx="1.2"
          fill="var(--scale-seat-shadow)"
        />
      {/if}
      <rect
        x={bx}
        y={by}
        width={bw}
        height={bh}
        rx="5"
        fill="url(#{skyGradId})"
        stroke="var(--manip-b-rim)"
        stroke-width="1.5"
      />
      <rect x={bx + 1} y={by + 1} width={bw - 2} height={bh - 3} rx="4" fill="url(#{skyPatId})" />
      {#each [1, 2, 3, 4] as seg (seg)}
        <line
          x1={(bx + (bw / 5) * seg).toFixed(1)}
          y1={by + 2}
          x2={(bx + (bw / 5) * seg).toFixed(1)}
          y2={by + bh - 3}
          stroke="var(--manip-b-lip)"
          stroke-width="1"
          opacity="0.42"
        />
      {/each}
      <rect
        x={bx + 1}
        y={by + bh - 3}
        width={bw - 2}
        height="2.5"
        rx="1.5"
        fill="var(--manip-b-lip)"
      />
      <line
        x1={bx + 4}
        y1={by + 1.5}
        x2={bx + bw - 4}
        y2={by + 1.5}
        stroke="rgba(255, 255, 255, 0.28)"
        stroke-width="1.1"
        stroke-linecap="round"
      />
      <rect
        x={bx + bw / 2 - 10}
        y={by + 2.5}
        width="20"
        height="15.5"
        rx="4"
        fill="var(--manip-b-top)"
        opacity="0.88"
      />
      <text
        x={bx + bw / 2}
        y={by + bh / 2 + 5.6}
        text-anchor="middle"
        font-family="var(--font-sans)"
        font-size={ROBERVAL_MIN_SVG_FONT_UNITS}
        font-weight="700"
        fill="var(--scale-manip-b-ink)"
      >
        5
      </text>
    {:else if tok.shape === 'one-tile'}
      {#if tok.grounded}
        <rect
          x={bx + 1.5}
          y={by + bh - 1}
          width={Math.max(6, bw - 3)}
          height="2.4"
          rx="1.2"
          fill="var(--scale-seat-shadow)"
        />
      {/if}
      <rect
        x={bx}
        y={by}
        width={bw}
        height={bh}
        rx="4.5"
        fill="url(#{skyGradId})"
        stroke={dashedHighlight ? 'var(--scale-clamp-accent)' : 'var(--manip-b-rim)'}
        stroke-width={dashedHighlight ? '2' : '1.5'}
        stroke-dasharray={dashedHighlight ? '3 2' : undefined}
      />
      <rect x={bx + 1} y={by + 1} width={bw - 2} height={bh - 3} rx="3.5" fill="url(#{skyPatId})" />
      <rect
        x={bx + 1}
        y={by + bh - 3}
        width={bw - 2}
        height="2.5"
        rx="1.2"
        fill="var(--manip-b-lip)"
      />
      <line
        x1={bx + 3}
        y1={by + 1.5}
        x2={bx + bw - 3}
        y2={by + 1.5}
        stroke="rgba(255, 255, 255, 0.28)"
        stroke-width="1"
        stroke-linecap="round"
      />
      <text
        x={bx + bw / 2}
        y={by + bh / 2 + 5.8}
        text-anchor="middle"
        font-family="var(--font-sans)"
        font-size={ROBERVAL_MIN_SVG_FONT_UNITS}
        font-weight="700"
        fill="var(--scale-manip-b-ink)"
      >
        1
      </text>
    {:else}
      {@const isMystery = tok.label === '?'}
      <rect
        x={bx + 2}
        y={by + bh - 1}
        width={Math.max(6, bw - 4)}
        height="2.6"
        rx="1.3"
        fill="var(--scale-seat-shadow)"
      />
      <rect
        x={bx}
        y={by}
        width={bw}
        height={bh}
        rx="8"
        fill={isMystery ? 'var(--color-surface)' : `url(#${skyGradId})`}
        stroke={isMystery ? 'var(--scale-clamp-accent)' : 'var(--manip-b-rim)'}
        stroke-width="2"
        stroke-dasharray={isMystery ? '5 3' : undefined}
      />
      {#if !isMystery}
        <rect x={bx + 1} y={by + 1} width={bw - 2} height={bh - 4} rx="7" fill="url(#{skyPatId})" />
        <rect
          x={bx + 1.5}
          y={by + bh - 4}
          width={bw - 3}
          height="3"
          rx="1.5"
          fill="var(--manip-b-lip)"
        />
        <line
          x1={bx + 5}
          y1={by + 2}
          x2={bx + bw - 5}
          y2={by + 2}
          stroke="rgba(255, 255, 255, 0.3)"
          stroke-width="1.2"
          stroke-linecap="round"
        />
      {/if}
      <text
        x={bx + bw / 2}
        y={by + bh / 2 + 7.5}
        text-anchor="middle"
        font-family="var(--font-display)"
        font-size="23"
        font-weight="700"
        fill={isMystery ? 'var(--color-text)' : 'var(--scale-manip-b-ink)'}
      >
        {tok.label}
      </text>
    {/if}
  </g>
{/snippet}

{#snippet renderPanAssembly(side: 'left' | 'right', anchorX: number, layout: PanTokenLayout)}
  <g transform="translate({anchorX} {PIVOT_UPPER.y})" data-pan-side={side}>
    <g class={side === 'left' ? 'roberval-pan-left-kin' : 'roberval-pan-right-kin'}>
      {#key shouldRebound ? animKey : 0}
        <g class:pan-assembly--rebound={shouldRebound}>
          <!-- Vertical rocker stem spanning lower tie-bar pin through upper pin to platter saddle -->
          <rect
            x="-3"
            y={panBottom}
            width="6"
            height={lowerPinOffsetY - panBottom}
            rx="2.5"
            fill="var(--scale-linkage)"
          />
          <path
            d="M-28 {panBottom} L-3 -4 H3 L28 {panBottom} Z"
            fill="var(--scale-pedestal-fill)"
            stroke="var(--scale-pedestal-border)"
            stroke-width="1.4"
            stroke-linejoin="round"
          />
          <circle
            data-pin="pan-{side}"
            cx="0"
            cy="0"
            r="4"
            fill="var(--scale-pan-fill)"
            stroke="var(--scale-beam)"
            stroke-width="1.8"
          />
          <circle
            cx="0"
            cy={lowerPinOffsetY}
            r="3"
            fill="var(--scale-pan-fill)"
            stroke="var(--scale-linkage)"
            stroke-width="1.6"
          />

          <!-- Beveled overhead platter dish seated above the beam linkage -->
          <path
            d="M{-halfPan + 4} {panBottom - 4} H{halfPan - 4} L{halfPan -
              14} {panBottom} H{-halfPan + 14} Z"
            fill="var(--scale-pan-lip)"
            stroke="var(--scale-pan-rim)"
            stroke-width="1.6"
            stroke-linejoin="round"
          />
          <path
            d="M{-halfPan} {panTop} H{halfPan} L{halfPan - 4} {panBottom - 3} H{-halfPan + 4} Z"
            fill="var(--scale-pan-fill)"
            stroke="var(--scale-pan-rim)"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
          <line
            x1={-halfPan + 8}
            y1={panTop + 2.5}
            x2={halfPan - 8}
            y2={panTop + 2.5}
            stroke="var(--scale-pan-lip)"
            stroke-width="1.4"
            stroke-linecap="round"
          />

          <!-- Equal-group or crate container frames -->
          {#each layout.frames as frame (frame.rowIndex)}
            <rect
              x={frame.localRect.x}
              y={PAN_FLOOR_OFFSET_Y + frame.localRect.y}
              width={frame.localRect.width}
              height={frame.localRect.height}
              rx="7"
              fill={frame.highlighted
                ? 'var(--color-success-subtle)'
                : 'var(--color-surface-subtle)'}
              stroke={frame.highlighted
                ? 'var(--scale-level-accent)'
                : 'var(--scale-pedestal-border)'}
              stroke-width={frame.highlighted ? '1.8' : '1.4'}
              stroke-dasharray={frame.highlighted ? undefined : '4 2.5'}
              class:pan-group--dimmed={frame.dimmed && !animateSplit}
              class:pan-split-dim={frame.dimmed && animateSplit}
              data-pan-frame-row={frame.rowIndex}
              data-frame-highlighted={frame.highlighted ? 'true' : 'false'}
              data-frame-dimmed={frame.dimmed ? 'true' : 'false'}
            />
          {/each}

          <!-- Grounded pan tokens -->
          {#each layout.tokens as tok (tok.id)}
            {@render renderPanToken(tok, isDashedPreviewToken(side, tok))}
          {/each}

          <!-- Paired or one-sided lift-off ghost tokens -->
          {#if showGhostOnSide(side) && ghost && (ghost.type === 'remove-ones' || ghost.type === 'remove-x')}
            {@const ghostItems = buildGhostItems(ghost)}
            {#key animKey}
              <g
                class="pan-token--removing"
                data-scale-ghost-side={side}
                data-scale-ghost-type={ghost.type}
              >
                {#each ghostItems as gItem, idx (idx)}
                  {#if ghost.type === 'remove-x'}
                    <rect
                      x={gItem.x}
                      y={ghostBaseY}
                      width={gItem.width}
                      height={gItem.height}
                      rx="5"
                      fill="url(#{leafGradId})"
                      stroke="var(--scale-clamp-accent)"
                      stroke-width="2"
                      stroke-dasharray="4 2"
                    />
                    <text
                      x={gItem.x + gItem.width / 2}
                      y={ghostBaseY + gItem.height / 2 + 5.8}
                      text-anchor="middle"
                      font-family="var(--scale-font-math)"
                      font-style="italic"
                      font-size="20"
                      font-weight="700"
                      fill="var(--scale-manip-a-ink)"
                    >
                      x
                    </text>
                  {:else}
                    <rect
                      x={gItem.x}
                      y={ghostBaseY}
                      width={gItem.width}
                      height={gItem.height}
                      rx="4.5"
                      fill="url(#{skyGradId})"
                      stroke="var(--scale-clamp-accent)"
                      stroke-width="2"
                      stroke-dasharray="3 2"
                    />
                    <rect
                      x={gItem.x + 1}
                      y={ghostBaseY + 1}
                      width={gItem.width - 2}
                      height={gItem.height - 3}
                      rx="3.5"
                      fill="url(#{skyPatId})"
                    />
                    <text
                      x={gItem.x + gItem.width / 2}
                      y={ghostBaseY + gItem.height / 2 + 5.8}
                      text-anchor="middle"
                      font-family="var(--font-sans)"
                      font-size={ROBERVAL_MIN_SVG_FONT_UNITS}
                      font-weight="700"
                      fill="var(--scale-manip-b-ink)"
                    >
                      1
                    </text>
                  {/if}
                {/each}
              </g>
            {/key}
          {/if}
        </g>
      {/key}
    </g>
  </g>
{/snippet}

<div
  class="pan-balance-host {className}"
  class:pan-balance-host--compact={compact}
  data-pan-balance="true"
  data-scale-clamped={isClamped ? 'true' : 'false'}
  data-scale-angle={String(targetDeg)}
  data-scale-level={isLevel ? 'true' : 'false'}
  data-fulcrum-glyph={fulcrumGlyph}
>
  <svg
    class="roberval-svg"
    class:roberval-svg--instant={instant}
    viewBox="0 0 {ROBERVAL_VIEWBOX.width} {ROBERVAL_VIEWBOX.height}"
    role="img"
    aria-label={resolvedAriaLabel}
    style:--tilt-deg="{targetDeg}deg"
  >
    <defs>
      <pattern
        id={skyPatId}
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
          stroke="var(--scale-sky-hatch-stroke)"
          stroke-width="1.8"
        />
      </pattern>
      <linearGradient id={leafGradId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--manip-a-top)" />
        <stop offset="100%" stop-color="var(--manip-a-bot)" />
      </linearGradient>
      <linearGradient id={skyGradId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--manip-b-top)" />
        <stop offset="100%" stop-color="var(--manip-b-bot)" />
      </linearGradient>
      <linearGradient id={pedestalGradId} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="var(--scale-pedestal-hi)" />
        <stop offset="100%" stop-color="var(--scale-pedestal-fill)" />
      </linearGradient>
    </defs>

    <!-- Chamfered pedestal base and twin-flange center column -->
    <g>
      <rect x="144" y="201" width="152" height="3" rx="1.5" fill="var(--scale-seat-shadow)" />
      <path
        d="M152 202 L158 192 H282 L288 202 Z"
        fill="url(#{pedestalGradId})"
        stroke="var(--scale-pedestal-border)"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
      <line
        x1="162"
        y1="194.5"
        x2="278"
        y2="194.5"
        stroke="var(--scale-beam-hi)"
        stroke-width="1"
        opacity="0.45"
      />
      <path
        d="M205 192 L211 134 H229 L235 192 Z"
        fill="url(#{pedestalGradId})"
        stroke="var(--scale-pedestal-border)"
        stroke-width="1.8"
        stroke-linejoin="round"
      />
      <line
        x1="216"
        y1="156"
        x2="214"
        y2="188"
        stroke="var(--scale-pedestal-border)"
        stroke-width="1.2"
        opacity="0.5"
      />
      <line
        x1="224"
        y1="156"
        x2="226"
        y2="188"
        stroke="var(--scale-pedestal-border)"
        stroke-width="1.2"
        opacity="0.5"
      />
    </g>

    <!-- Stationary 3-tick zero crown above the fulcrum -->
    <g>
      <path
        d="M208 104 A36 36 0 0 1 232 104"
        fill="none"
        stroke="var(--scale-pedestal-border)"
        stroke-width="1.6"
        stroke-linecap="round"
      />
      <line
        x1="211.3"
        y1="103.1"
        x2="209.8"
        y2="97.5"
        stroke="var(--scale-pedestal-border)"
        stroke-width="1.6"
        stroke-linecap="round"
      />
      <line
        x1="228.7"
        y1="103.1"
        x2="230.2"
        y2="97.5"
        stroke="var(--scale-pedestal-border)"
        stroke-width="1.6"
        stroke-linecap="round"
      />
      <polygon
        points="220,96 223.2,100.5 220,104.5 216.8,100.5"
        fill={!isClamped && isLevel ? 'var(--scale-level-accent)' : 'var(--scale-pedestal-fill)'}
        stroke={!isClamped && isLevel
          ? 'var(--scale-level-accent)'
          : 'var(--scale-pedestal-border)'}
        stroke-width="1.4"
      />
    </g>

    <!-- Lower parallel Roberval tie-bar -->
    <g class="roberval-tiebar-rot">
      <rect
        x={PIVOT_LOWER.x - ARM_RADIUS - 4}
        y={PIVOT_LOWER.y - 2.5}
        width={(ARM_RADIUS + 4) * 2}
        height="5"
        rx="2.5"
        fill="var(--scale-linkage)"
      />
      <circle
        cx={PIVOT_LOWER.x}
        cy={PIVOT_LOWER.y}
        r="3.4"
        fill="var(--scale-pan-fill)"
        stroke="var(--scale-beam)"
        stroke-width="1.6"
      />
    </g>

    <!-- Upper tapered crossbeam and sweeping equilibrium pointer needle -->
    <g class="roberval-beam-rot">
      <path
        d="M96 134.5 L206 132.5 H234 L344 134.5 L346 138 L344 141.5 L234 143.5 H206 L96 141.5 L94 138 Z"
        fill="var(--scale-beam)"
      />
      <line
        x1="104"
        y1="135.4"
        x2="336"
        y2="135.4"
        stroke="var(--scale-beam-hi)"
        stroke-width="1.2"
        stroke-linecap="round"
      />
      <circle
        data-pin="beam-left"
        cx={leftAnchorX}
        cy={PIVOT_UPPER.y}
        r="2"
        fill="var(--scale-beam)"
      />
      <circle
        data-pin="beam-right"
        cx={rightAnchorX}
        cy={PIVOT_UPPER.y}
        r="2"
        fill="var(--scale-beam)"
      />
      <path
        d="M217.5 122 L220 104 L222.5 122 Z"
        fill={needleFill}
        stroke="var(--scale-beam)"
        stroke-width="0.9"
        stroke-linejoin="round"
      />
    </g>

    <!-- Left and right overhead pan assemblies -->
    {@render renderPanAssembly('left', leftAnchorX, resolvedLeftLayout)}
    {@render renderPanAssembly('right', rightAnchorX, resolvedRightLayout)}

    <!-- Mechanical pre-commit clamp collar -->
    {#if isClamped}
      <g data-scale-clamp="true">
        <rect
          x="197"
          y="126"
          width="46"
          height={PAN_HEIGHT * 3.8}
          rx="9"
          fill="var(--scale-pedestal-fill)"
          stroke="var(--scale-clamp-accent)"
          stroke-width="2"
        />
        <rect x="193" y="133" width="6" height="10" rx="2" fill="var(--scale-clamp-accent)" />
        <rect x="241" y="133" width="6" height="10" rx="2" fill="var(--scale-clamp-accent)" />
      </g>
    {/if}

    <!-- Center fulcrum equilibrium dial hub -->
    <g>
      <circle
        cx={PIVOT_UPPER.x}
        cy={PIVOT_UPPER.y}
        r="19"
        fill={hubFill}
        stroke={hubStroke}
        stroke-width="2.4"
      />
      <circle
        cx={PIVOT_UPPER.x}
        cy={PIVOT_UPPER.y}
        r="15.2"
        fill="none"
        stroke={hubStroke}
        stroke-width="0.9"
        opacity="0.42"
      />
      <text
        class="roberval-hub-glyph"
        data-fulcrum-glyph-text={fulcrumGlyph}
        x={PIVOT_UPPER.x}
        y={PIVOT_UPPER.y + 7.5}
        text-anchor="middle"
        font-family="var(--font-display)"
        font-size="22"
        font-weight="700"
        fill={hubInk}
      >
        {fulcrumGlyph}
      </text>
    </g>
  </svg>
</div>

<style>
  @property --tilt-deg {
    syntax: '<angle>';
    inherits: true;
    initial-value: 0deg;
  }

  .pan-balance-host {
    --scale-beam: #2c3240;
    --scale-beam-hi: #566073;
    --scale-linkage: #566073;
    --scale-pedestal-fill: #dce1ea;
    --scale-pedestal-hi: #eef1f6;
    --scale-pedestal-border: #596275;
    --scale-pan-fill: #ffffff;
    --scale-pan-lip: #cfd6e3;
    --scale-pan-rim: #4b5466;
    --scale-seat-shadow: rgba(23, 24, 28, 0.14);
    --scale-level-accent: #3f8f29;
    --scale-level-ink: #1d500e;
    --scale-clamp-accent: #b45309;
    --scale-clamp-ink: #854d0e;
    --scale-manip-a-ink: #0d2806;
    --scale-manip-b-ink: #072438;
    --scale-sky-hatch-stroke: rgba(255, 255, 255, 0.44);
    --scale-font-math: 'Cambria Math', 'STIX Two Math', Georgia, 'Times New Roman', serif;

    width: 100%;
    max-width: 492px;
    position: relative;
  }

  .pan-balance-host--compact {
    max-width: 344px;
  }

  :global([data-theme='dark']) .pan-balance-host {
    --scale-beam: #b8c2d6;
    --scale-beam-hi: #e2e8f5;
    --scale-linkage: #8b96ad;
    --scale-pedestal-fill: #272d3b;
    --scale-pedestal-hi: #343c4f;
    --scale-pedestal-border: #7c879e;
    --scale-pan-fill: #272d3b;
    --scale-pan-lip: #1c212c;
    --scale-pan-rim: #95a0b8;
    --scale-seat-shadow: rgba(0, 0, 0, 0.42);
    --scale-level-accent: #7ecf58;
    --scale-level-ink: #9ce67a;
    --scale-clamp-accent: #f59e0b;
    --scale-clamp-ink: #fde68a;
    --scale-manip-a-ink: #0d2806;
    --scale-manip-b-ink: #061c2c;
    --scale-sky-hatch-stroke: rgba(15, 17, 21, 0.3);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .pan-balance-host {
      --scale-beam: #b8c2d6;
      --scale-beam-hi: #e2e8f5;
      --scale-linkage: #8b96ad;
      --scale-pedestal-fill: #272d3b;
      --scale-pedestal-hi: #343c4f;
      --scale-pedestal-border: #7c879e;
      --scale-pan-fill: #272d3b;
      --scale-pan-lip: #1c212c;
      --scale-pan-rim: #95a0b8;
      --scale-seat-shadow: rgba(0, 0, 0, 0.42);
      --scale-level-accent: #7ecf58;
      --scale-level-ink: #9ce67a;
      --scale-clamp-accent: #f59e0b;
      --scale-clamp-ink: #fde68a;
      --scale-manip-a-ink: #0d2806;
      --scale-manip-b-ink: #061c2c;
      --scale-sky-hatch-stroke: rgba(15, 17, 21, 0.3);
    }
  }

  .roberval-svg {
    width: 100%;
    height: auto;
    display: block;
    overflow: visible;
    --tilt-deg: 0deg;
    transition: --tilt-deg 520ms
      linear(
        0,
        0.28 8%,
        0.72 18%,
        1.09 29%,
        1.18 35%,
        1.14 41%,
        0.99 51%,
        0.92 58%,
        0.96 67%,
        1.03 75%,
        1.01 84%,
        0.99 91%,
        1 100%
      );
  }

  .roberval-svg--instant {
    transition: none;
  }

  /* Double-parallel Roberval linkage driven by the shared --tilt-deg angle. */
  .roberval-beam-rot {
    transform-box: view-box;
    transform-origin: 220px 138px;
    transform: rotate(var(--tilt-deg));
  }

  .roberval-tiebar-rot {
    transform-box: view-box;
    transform-origin: 220px 154px;
    transform: rotate(var(--tilt-deg));
  }

  .roberval-pan-left-kin {
    transform: translate(
      calc(120px * (1 - cos(var(--tilt-deg)))),
      calc(-120px * sin(var(--tilt-deg)))
    );
  }

  .roberval-pan-right-kin {
    transform: translate(
      calc(-120px * (1 - cos(var(--tilt-deg)))),
      calc(120px * sin(var(--tilt-deg)))
    );
  }

  .pan-token--removing {
    animation: pan-token-liftoff 420ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
    pointer-events: none;
  }

  @keyframes pan-token-liftoff {
    0% {
      transform: translateY(0px);
      opacity: 0.96;
    }
    24% {
      transform: translateY(-2px);
      opacity: 1;
    }
    100% {
      transform: translateY(-24px);
      opacity: 0;
    }
  }

  .pan-assembly--rebound {
    animation: pan-symmetric-rebound 220ms cubic-bezier(0.22, 1, 0.36, 1) 120ms 1;
  }

  @keyframes pan-symmetric-rebound {
    0% {
      transform: translateY(0px);
    }
    45% {
      transform: translateY(-2.5px);
    }
    100% {
      transform: translateY(0px);
    }
  }

  .pan-group--dimmed {
    opacity: 0.24;
  }

  .pan-split-dim {
    animation: pan-group-dim 380ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  @keyframes pan-group-dim {
    0% {
      transform: translateY(0px);
      opacity: 1;
    }
    100% {
      transform: translateY(-4px);
      opacity: 0.24;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .roberval-svg {
      transition: none;
    }

    .pan-token--removing {
      animation: none;
      opacity: 0;
    }

    .pan-assembly--rebound {
      animation: none;
    }

    .pan-split-dim {
      animation: none;
      opacity: 0.24;
    }
  }
</style>
