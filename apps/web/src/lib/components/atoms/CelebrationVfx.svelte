<script lang="ts">
  import {
    getEvenBurstPips,
    getSparkleStars,
    type CelebrationVfxKind,
    type StarSpreadMode,
  } from '#lib/domain/exercises/celebration-vfx.ts';

  type Props = {
    kind: CelebrationVfxKind | 'ring';
    spreadMode?: StarSpreadMode;
    poolIndex?: number;
    triggerKey?: number;
    ringOnly?: boolean;
    compact?: boolean;
    class?: string;
  };

  const STAR_PATH = 'M12 2 L14.8 9.2 L22 12 L14.8 14.8 L12 22 L9.2 14.8 L2 12 L9.2 9.2 Z';

  let {
    kind,
    spreadMode = 'random-precomputed',
    poolIndex = 0,
    triggerKey = 0,
    ringOnly = false,
    compact = false,
    class: className = '',
  }: Props = $props();

  const effectiveRingOnly = $derived(ringOnly || kind === 'ring');

  const burstPips = $derived(!effectiveRingOnly && kind === 'burst' ? getEvenBurstPips() : []);

  const sparkleStars = $derived.by(() => {
    if (effectiveRingOnly || kind !== 'stars') return [];
    // Track triggerKey so random-live produces a fresh spread on every replay.
    void triggerKey;
    return getSparkleStars(spreadMode, { poolIndex });
  });

  const renderKey = $derived(
    `${kind}-${spreadMode}-${poolIndex}-${triggerKey}-${effectiveRingOnly ? 1 : 0}`,
  );
</script>

<span class="vfx-anchor {compact ? 'vfx-anchor--compact' : ''} {className}" aria-hidden="true">
  {#key renderKey}
    <span class="vfx-ring"></span>
    {#each burstPips as pip, i (i)}
      <span
        class="vfx-pip"
        style:--tx="{pip.txPx}px"
        style:--ty="{pip.tyPx}px"
        style:--rot="{pip.rotDeg}deg"
        style:background-color={pip.color}
      ></span>
    {/each}
    {#each sparkleStars as star, i (i)}
      <svg
        class="vfx-star"
        viewBox="0 0 24 24"
        style:--tx="{star.txPx}px"
        style:--ty="{star.tyPx}px"
        style:--rot="{star.rotDeg}deg"
        style:--sc={star.scale}
        style:--dur="{star.durationMs}ms"
        style:animation-delay="{star.delayMs}ms"
      >
        <path d={STAR_PATH} fill={star.color} />
      </svg>
    {/each}
  {/key}
</span>

<style>
  .vfx-anchor {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 0;
    height: 0;
    pointer-events: none;
    overflow: visible;
    z-index: 12;
  }

  .vfx-ring {
    position: absolute;
    left: 0;
    top: 0;
    width: 48px;
    height: 48px;
    margin-left: -24px;
    margin-top: -24px;
    border-radius: 16px;
    border: 2.5px solid var(--color-brand);
    will-change: transform, opacity;
    animation: vfx-ring-out 560ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  @keyframes vfx-ring-out {
    0% {
      transform: scale(0.85);
      opacity: 0.9;
    }
    100% {
      transform: scale(2.15);
      opacity: 0;
    }
  }

  .vfx-pip {
    position: absolute;
    left: -4px;
    top: -4px;
    width: 8px;
    height: 8px;
    border-radius: 3px;
    will-change: transform, opacity;
    animation: vfx-pip-fly 640ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  @keyframes vfx-pip-fly {
    0% {
      transform: translate(0, 0) scale(0.28) rotate(0deg);
      opacity: 1;
    }
    62% {
      opacity: 1;
    }
    100% {
      transform: translate(var(--tx), var(--ty)) scale(0.85) rotate(var(--rot));
      opacity: 0;
    }
  }

  .vfx-star {
    position: absolute;
    left: -9px;
    top: -9px;
    width: 18px;
    height: 18px;
    overflow: visible;
    will-change: transform, opacity;
    animation: vfx-star-fly var(--dur, 680ms) cubic-bezier(0.175, 0.885, 0.32, 1.25) forwards;
  }

  @keyframes vfx-star-fly {
    0% {
      transform: translate(0, 0) scale(0) rotate(0deg);
      opacity: 0;
    }
    34% {
      opacity: 1;
    }
    100% {
      transform: translate(var(--tx), var(--ty)) scale(var(--sc, 1.05)) rotate(var(--rot, 95deg));
      opacity: 0;
    }
  }

  .vfx-anchor--compact .vfx-ring {
    width: 30px;
    height: 30px;
    margin-left: -15px;
    margin-top: -15px;
    border-radius: 50%;
    animation: vfx-ring-out-compact 440ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  @keyframes vfx-ring-out-compact {
    0% {
      transform: scale(0.85);
      opacity: 0.9;
    }
    100% {
      transform: scale(1.4);
      opacity: 0;
    }
  }

  .vfx-anchor--compact .vfx-pip {
    left: -3px;
    top: -3px;
    width: 6px;
    height: 6px;
    border-radius: 2.5px;
    animation: vfx-pip-fly-compact 480ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }

  @keyframes vfx-pip-fly-compact {
    0% {
      transform: translate(0, 0) scale(0.35) rotate(0deg);
      opacity: 1;
    }
    65% {
      transform: translate(calc(var(--tx) * 0.45), calc(var(--ty) * 0.45)) scale(0.95)
        rotate(var(--rot));
      opacity: 0.95;
    }
    100% {
      transform: translate(calc(var(--tx) * 0.5), calc(var(--ty) * 0.5)) scale(0.4)
        rotate(calc(var(--rot) + 35deg));
      opacity: 0;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .vfx-anchor {
      display: none;
    }

    .vfx-ring,
    .vfx-pip,
    .vfx-star {
      animation: none;
    }
  }
</style>
