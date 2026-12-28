<script lang="ts">
  import TenFrameSvg from '#lib/components/molecules/TenFrameSvg.svelte';
  import type { TwinFrameStimulus } from '#lib/domain/exercises/subitizing/types.ts';

  type VfxMode = 'none' | 'entry-snap' | 'reveal-sweep';

  type Props = {
    stimulus: TwinFrameStimulus;
    showTokens: boolean;
    showRevealBars: boolean;
    partBrackets?: boolean;
    buildLayout?: boolean;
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

  let {
    stimulus,
    showTokens,
    showRevealBars,
    partBrackets = false,
    buildLayout = false,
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
  const isTenFrame = $derived(stimulus.referenceFrame.kind === 'ten-frame');
  const effectiveRevealBars = $derived(showRevealBars && !interactiveWells && !buildLayout);
  const effectivePartBrackets = $derived(partBrackets && effectiveRevealBars);
  const equalsAriaLabel = $derived(stimulus.equalsLit ? `Equals ${stimulus.wholeCount}` : 'Equals');
</script>

{#if !stimulus.showTargetTray}
  <div
    class="twin-stage twin-stage--single {className}"
    data-reduced-motion={reducedMotion ? 'true' : undefined}
  >
    <div class="twin-single-wrap" class:twin-single-wrap--ten={isTenFrame}>
      <TenFrameSvg
        stimulus={stimulus.referenceFrame}
        {showTokens}
        showRevealBars={effectiveRevealBars}
        partBrackets={effectivePartBrackets}
        {vfxMode}
        {reducedMotion}
        {cheerTokens}
        idPrefix="{safePrefix}-ref"
        class="twin-single-svg"
      />
    </div>
  </div>
{:else if interactiveWells || buildLayout}
  <div
    class="build-other-stage {className}"
    data-reduced-motion={reducedMotion ? 'true' : undefined}
  >
    <div class="build-ref-strip">
      <div class="build-ref-left">
        <TenFrameSvg
          stimulus={stimulus.referenceFrame}
          {showTokens}
          showRevealBars={false}
          partBrackets={false}
          {vfxMode}
          {reducedMotion}
          idPrefix="{safePrefix}-ref"
          class={isTenFrame ? 'build-ref-svg build-ref-svg--ten' : 'build-ref-svg'}
        />
        <div class="build-ref-meta">
          <span class="build-ref-eq">
            {stimulus.referenceParts[0]} and {stimulus.referenceParts[1]} = {stimulus.wholeCount}
          </span>
        </div>
      </div>
      <div class="build-ref-right">
        <span
          class="twin-equals-bridge"
          class:is-matched={stimulus.equalsLit}
          data-equals-lit={stimulus.equalsLit ? 'true' : 'false'}
          role="img"
          aria-label={equalsAriaLabel}
        >
          =
        </span>
      </div>
    </div>

    <div class="build-interactive-wrap" class:build-interactive-wrap--ten={isTenFrame}>
      <TenFrameSvg
        stimulus={stimulus.targetFrame}
        {showTokens}
        showRevealBars={false}
        partBrackets={false}
        {vfxMode}
        {reducedMotion}
        {cheerTokens}
        {interactiveWells}
        {lockedWellCount}
        {placedWellIndices}
        {idlePulse}
        {onToggleWell}
        idPrefix="{safePrefix}-build"
        class={isTenFrame ? 'build-main-svg build-main-svg--ten' : 'build-main-svg'}
      />
    </div>
  </div>
{:else}
  <div class="twin-stage {className}" data-reduced-motion={reducedMotion ? 'true' : undefined}>
    <div class="twin-row" class:twin-row--ten={isTenFrame}>
      <div class="twin-tray-wrap">
        <span class="twin-tray-label">
          {stimulus.referenceParts[0]} and {stimulus.referenceParts[1]}
        </span>
        <TenFrameSvg
          stimulus={stimulus.referenceFrame}
          {showTokens}
          showRevealBars={effectiveRevealBars}
          partBrackets={effectivePartBrackets}
          {vfxMode}
          {reducedMotion}
          {cheerTokens}
          idPrefix="{safePrefix}-ref"
          class="twin-tray-svg"
        />
      </div>

      <span
        class="twin-equals-bridge"
        class:is-matched={stimulus.equalsLit}
        data-equals-lit={stimulus.equalsLit ? 'true' : 'false'}
        role="img"
        aria-label={equalsAriaLabel}
      >
        =
      </span>

      <div class="twin-tray-wrap">
        <span class="twin-tray-label">
          {stimulus.targetParts[0]} and {stimulus.targetParts[1]}
        </span>
        <TenFrameSvg
          stimulus={stimulus.targetFrame}
          {showTokens}
          showRevealBars={effectiveRevealBars}
          partBrackets={effectivePartBrackets}
          {vfxMode}
          {reducedMotion}
          {cheerTokens}
          idPrefix="{safePrefix}-target"
          class="twin-tray-svg"
        />
      </div>
    </div>

    <div class="twin-total-pill" class:is-matched={stimulus.equalsLit}>
      Same total: {stimulus.wholeCount}
    </div>
  </div>
{/if}

<style>
  .twin-stage {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
  }

  .twin-single-wrap {
    width: 100%;
    max-width: 380px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .twin-single-wrap--ten {
    max-width: 340px;
  }

  .twin-single-wrap :global(.twin-single-svg) {
    width: 100%;
    max-width: 100%;
    height: auto;
  }

  .twin-row {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }

  .twin-tray-wrap {
    flex: 1 1 0;
    min-width: 0;
    max-width: 245px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  .twin-tray-wrap :global(.twin-tray-svg) {
    width: 100%;
    max-width: 100%;
    height: auto;
  }

  .twin-tray-label {
    font-family: var(--font-display);
    font-size: 12.5px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--color-text-secondary);
    font-variant-numeric: tabular-nums;
  }

  .twin-equals-bridge {
    flex-shrink: 0;
    width: 34px;
    height: 34px;
    border-radius: var(--radius-full);
    border: 1.5px solid var(--color-border);
    background-color: var(--color-surface);
    color: var(--color-text-secondary);
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition:
      background-color 220ms ease,
      border-color 220ms ease,
      color 220ms ease,
      box-shadow 220ms ease,
      transform 220ms ease;
  }

  .twin-equals-bridge.is-matched {
    background-color: var(--color-brand);
    border-color: var(--color-btn-primary-border);
    color: var(--color-brand-fg);
    box-shadow: 0 0 0 4px var(--color-focus-ring);
    transform: scale(1.06);
  }

  .twin-total-pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 4px 12px;
    border-radius: var(--radius-full);
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    line-height: 1.3;
    color: var(--color-text-secondary);
    font-variant-numeric: tabular-nums;
  }

  .twin-total-pill.is-matched {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .build-other-stage {
    width: 100%;
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }

  .build-ref-strip {
    width: 100%;
    max-width: 440px;
    padding: 6px 12px;
    border-radius: 14px;
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-shrink: 0;
  }

  .build-ref-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .build-ref-strip :global(.build-ref-svg) {
    width: 116px;
    max-width: 116px;
    height: auto;
    flex-shrink: 0;
  }

  .build-ref-strip :global(.build-ref-svg--ten) {
    width: 90px;
    max-width: 90px;
  }

  .build-ref-meta {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .build-ref-eq {
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--color-text);
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  .build-ref-right {
    display: flex;
    align-items: center;
    flex-shrink: 0;
  }

  .build-interactive-wrap {
    width: 100%;
    max-width: 400px;
    min-height: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex: 0 1 auto;
  }

  .build-interactive-wrap--ten {
    max-width: 376px;
  }

  .build-interactive-wrap :global(.build-main-svg) {
    width: 100%;
    max-width: 100%;
    height: auto;
  }

  [data-reduced-motion='true'] .twin-equals-bridge {
    transition: none;
  }

  [data-reduced-motion='true'] .twin-equals-bridge.is-matched {
    transform: none;
  }

  @media (max-width: 640px) {
    .twin-stage {
      gap: 8px;
    }

    .twin-row {
      gap: 6px;
    }

    .twin-tray-wrap {
      gap: 4px;
    }

    .twin-tray-label {
      font-size: 11.5px;
    }

    .twin-equals-bridge {
      width: 28px;
      height: 28px;
      font-size: 15px;
    }

    .twin-total-pill {
      font-size: 12px;
      padding: 3px 10px;
    }

    .build-other-stage {
      gap: 8px;
    }

    .build-ref-strip {
      padding: 4px 10px;
      gap: 8px;
    }

    .build-ref-strip :global(.build-ref-svg) {
      width: 96px;
      max-width: 96px;
    }

    .build-ref-strip :global(.build-ref-svg--ten) {
      width: 78px;
      max-width: 78px;
    }

    .build-ref-eq {
      font-size: 13px;
    }

    .build-interactive-wrap {
      max-width: 342px;
    }

    .build-interactive-wrap--ten {
      max-width: 320px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .twin-stage {
      gap: 6px;
    }

    .twin-row {
      gap: 8px;
    }

    .twin-row--ten .twin-tray-wrap {
      max-width: 174px;
    }

    .twin-tray-wrap {
      gap: 3px;
    }

    .twin-tray-label {
      font-size: 11.5px;
    }

    .twin-equals-bridge {
      width: 28px;
      height: 28px;
      font-size: 15px;
    }

    .twin-total-pill {
      font-size: 12px;
      padding: 2px 10px;
    }

    .build-other-stage {
      gap: 5px;
    }

    .build-ref-strip {
      padding: 3px 10px;
      gap: 8px;
    }

    .build-ref-strip :global(.build-ref-svg) {
      width: 84px;
      max-width: 84px;
    }

    .build-ref-strip :global(.build-ref-svg--ten) {
      width: 64px;
      max-width: 64px;
    }

    .build-ref-eq {
      font-size: 12.5px;
    }

    .build-interactive-wrap {
      max-width: 336px;
    }

    .build-interactive-wrap--ten {
      max-width: 296px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .twin-equals-bridge {
      transition: none;
    }

    .twin-equals-bridge.is-matched {
      transform: none;
    }
  }
</style>
