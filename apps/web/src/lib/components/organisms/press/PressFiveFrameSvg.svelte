<script lang="ts">
  type TokenGroup = 'A' | 'B';

  interface FiveFrameSlot {
    readonly index: number;
    readonly wx: number;
    readonly cx: number;
    readonly cy: number;
    readonly group: TokenGroup;
  }

  const CELL_X0 = 21;
  const CELL_Y0 = 20;
  const CELL_SIZE = 50;
  const CELL_GAP = 7;
  const TOKEN_SIZE = 30;

  const FIVE_FRAME_SLOTS: readonly FiveFrameSlot[] = (['A', 'A', 'A', 'B', 'B'] as const).map(
    (group, index) => {
      const wx = CELL_X0 + index * (CELL_SIZE + CELL_GAP);
      return {
        index,
        wx,
        cx: wx + CELL_SIZE / 2,
        cy: CELL_Y0 + CELL_SIZE / 2 - 1,
        group,
      };
    },
  );

  type Props = {
    prefix: string;
    showBars: boolean;
  };

  let { prefix, showBars }: Props = $props();
</script>

<svg
  class="vector-svg"
  viewBox="0 0 320 98"
  role="img"
  aria-label="Five-frame tray holding three green counters and two blue counters"
  xmlns="http://www.w3.org/2000/svg"
>
  <title>Five-frame tray holding three green counters and two blue counters</title>
  <defs>
    <clipPath id="{prefix}-tray">
      <rect x="12" y="10" width="296" height="70" rx="20" />
    </clipPath>
    {#each FIVE_FRAME_SLOTS as slot (slot.index)}
      <clipPath id="{prefix}-well-{slot.index}">
        <rect
          x={slot.wx + 0.5}
          y={CELL_Y0 + 0.5}
          width={CELL_SIZE - 1}
          height={CELL_SIZE - 1}
          rx="14"
        />
      </clipPath>
    {/each}
  </defs>

  <rect x="12" y="13.5" width="296" height="70" rx="20" fill="var(--tray-lip)" />
  <rect x="12" y="10" width="296" height="70" rx="20" fill="var(--tray-bg)" />
  <g clip-path="url(#{prefix}-tray)">
    <rect
      x="12"
      y="11.5"
      width="296"
      height="70"
      rx="20"
      fill="none"
      stroke="var(--tray-inner-top)"
      stroke-width="2"
    />
  </g>
  <rect
    x="12"
    y="10"
    width="296"
    height="70"
    rx="20"
    fill="none"
    stroke="var(--tray-border)"
    stroke-width="1.35"
  />

  {#each FIVE_FRAME_SLOTS as slot (slot.index)}
    <g>
      <rect
        x={slot.wx + 0.5}
        y={CELL_Y0 + 0.5}
        width={CELL_SIZE - 1}
        height={CELL_SIZE - 1}
        rx="14"
        fill="var(--well-fill)"
      />
      <g clip-path="url(#{prefix}-well-{slot.index})">
        <rect
          x={slot.wx - 0.5}
          y={CELL_Y0 + 2.4}
          width={CELL_SIZE + 1}
          height={CELL_SIZE + 1}
          rx="14"
          fill="none"
          stroke="var(--well-recess)"
          stroke-width="4"
        />
      </g>
      <rect
        x={slot.wx + 0.5}
        y={CELL_Y0 + 0.5}
        width={CELL_SIZE - 1}
        height={CELL_SIZE - 1}
        rx="14"
        fill="none"
        stroke="var(--well-border)"
        stroke-width="1.25"
      />
    </g>
  {/each}

  {#each FIVE_FRAME_SLOTS as slot (slot.index)}
    {@const isB = slot.group === 'B'}
    <g>
      <rect
        x={slot.cx - TOKEN_SIZE / 2}
        y={slot.cy - TOKEN_SIZE / 2 + 3.4}
        width={TOKEN_SIZE}
        height={TOKEN_SIZE}
        rx="11"
        fill={isB ? 'var(--manip-b-lip)' : 'var(--manip-a-lip)'}
      />
      <rect
        x={slot.cx - TOKEN_SIZE / 2}
        y={slot.cy - TOKEN_SIZE / 2}
        width={TOKEN_SIZE}
        height={TOKEN_SIZE}
        rx="11"
        fill={isB ? 'var(--manip-b-top)' : 'var(--manip-a-top)'}
        stroke={isB ? 'var(--manip-b-rim)' : 'var(--manip-a-rim)'}
        stroke-width="1.3"
      />
      <ellipse
        cx={slot.cx - 3}
        cy={slot.cy - 7}
        rx="6.2"
        ry="2.2"
        fill="rgba(255, 255, 255, 0.44)"
        transform="rotate(-12 {slot.cx - 3} {slot.cy - 7})"
      />
      {#if isB}
        <path
          d="M {slot.cx - 6} {slot.cy + 2.5} Q {slot.cx} {slot.cy + 8.5} {slot.cx + 6} {slot.cy +
            2.5}"
          fill="none"
          stroke="rgba(255, 255, 255, 0.92)"
          stroke-width="2.2"
          stroke-linecap="round"
        />
      {/if}
    </g>
  {/each}

  {#if showBars}
    <rect x="21" y="86" width="164" height="4" rx="2" fill="var(--manip-a-bot)" opacity="0.88" />
    <rect x="192" y="86" width="107" height="4" rx="2" fill="var(--manip-b-bot)" opacity="0.88" />
  {/if}
</svg>

<style>
  .vector-svg {
    width: 100%;
    height: auto;
    display: block;
  }
</style>
