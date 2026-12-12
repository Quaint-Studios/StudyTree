<script lang="ts">
  type Props = {
    current: number;
    total: number;
    animateSheen?: boolean;
    label?: string;
    class?: string;
  };

  let {
    current,
    total,
    animateSheen = true,
    label = 'Lesson progress',
    class: className = '',
  }: Props = $props();

  const safeTotal = $derived(Number.isFinite(total) ? Math.max(1, Math.trunc(total)) : 1);

  const safeCurrent = $derived(
    Number.isFinite(current) ? Math.min(safeTotal, Math.max(0, Math.trunc(current))) : 0,
  );

  const fillPercent = $derived.by(() => {
    if (safeCurrent <= 0) return 0;
    const rawPct = (safeCurrent / safeTotal) * 100;
    return Math.min(100, Math.max(12, Math.round(rawPct * 10) / 10));
  });

  const readoutText = $derived(`${safeCurrent} of ${safeTotal}`);

  let prevCurrent: number | undefined;
  let prevAnimateSheen = false;
  let nextSheenCounter = 0;
  let sheenRunId = $state(0);

  $effect(() => {
    const nextCurrent = safeCurrent;
    const nextSheen = animateSheen;

    if (prevCurrent !== undefined) {
      const advanced = nextCurrent > prevCurrent;
      const sheenActivated = nextSheen && !prevAnimateSheen;
      if ((advanced && nextSheen) || sheenActivated) {
        nextSheenCounter += 1;
        sheenRunId = nextSheenCounter;
      }
    }

    prevCurrent = nextCurrent;
    prevAnimateSheen = nextSheen;
  });
</script>

<div class="progress-wrap {className}">
  <div
    class="progress-track"
    role="progressbar"
    aria-label={label}
    aria-valuemin={0}
    aria-valuemax={safeTotal}
    aria-valuenow={safeCurrent}
    aria-valuetext={readoutText}
  >
    <div
      class="progress-fill {safeCurrent > 0 ? 'progress-fill--active' : ''}"
      style:width="{fillPercent}%"
    >
      {#if sheenRunId > 0}
        {#key sheenRunId}
          <div class="progress-sheen" aria-hidden="true"></div>
        {/key}
      {/if}
    </div>
  </div>
  <span class="progress-count">{readoutText}</span>
</div>

<style>
  .progress-wrap {
    width: 100%;
    display: flex;
    align-items: center;
    gap: var(--space-sm);
  }

  .progress-track {
    position: relative;
    flex: 1;
    min-width: 0;
    height: 15px;
    border-radius: var(--radius-full);
    padding: 2px;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
    overflow: hidden;
  }

  .progress-fill {
    position: relative;
    height: 100%;
    min-width: 0;
    border-radius: var(--radius-full);
    background-color: var(--color-brand);
    overflow: hidden;
    transition: width 460ms cubic-bezier(0.34, 1.38, 0.64, 1);
  }

  .progress-fill--active {
    min-width: 12px;
  }

  .progress-sheen {
    position: absolute;
    inset: 0;
    background: linear-gradient(
      90deg,
      transparent 0%,
      rgba(255, 255, 255, 0.48) 50%,
      transparent 100%
    );
    transform: translateX(-110%);
    pointer-events: none;
    animation: progress-sheen-sweep 600ms cubic-bezier(0.22, 1, 0.36, 1) 1 forwards;
  }

  @keyframes progress-sheen-sweep {
    0% {
      transform: translateX(-110%);
    }
    100% {
      transform: translateX(120%);
    }
  }

  .progress-count {
    font-family: var(--font-mono);
    font-size: var(--font-size-xs);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    color: var(--color-text-muted);
    white-space: nowrap;
    flex-shrink: 0;
  }

  @media (max-width: 640px) {
    .progress-track {
      height: 13px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .progress-track {
      height: 12px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .progress-fill {
      transition: width 120ms linear;
    }

    .progress-sheen {
      display: none;
      animation: none;
    }
  }
</style>
