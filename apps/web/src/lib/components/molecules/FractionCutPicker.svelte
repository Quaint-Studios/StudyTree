<script lang="ts">
  type Props = {
    cutOptions: readonly number[];
    lockedCuts?: readonly number[];
    selectedCuts: number;
    disabled?: boolean;
    canReset?: boolean;
    pulse?: boolean;
    onSelectCut: (cuts: number) => void;
    onStartOver: () => void;
    class?: string;
  };

  let {
    cutOptions,
    lockedCuts = [],
    selectedCuts,
    disabled = false,
    canReset = false,
    pulse = false,
    onSelectCut,
    onStartOver,
    class: className = '',
  }: Props = $props();

  const rawId = $props.id();
  const safeId = $derived(rawId.replace(/[^a-zA-Z0-9_-]/g, ''));
  const lockedSet = $derived(new Set(lockedCuts));
  const unlockedCuts = $derived(cutOptions.filter((cut) => !lockedSet.has(cut)));
  const countVariantClass = $derived(
    cutOptions.length === 6
      ? 'cut-picker-keys--6'
      : cutOptions.length === 5
        ? 'cut-picker-keys--5'
        : '',
  );

  function focusCutButton(cut: number) {
    if (typeof document === 'undefined') {
      return;
    }
    const target = document.getElementById(`${safeId}-cut-${cut}`);
    if (target instanceof HTMLElement) {
      target.focus({ preventScroll: true });
    }
  }

  function handleKeyClick(cuts: number) {
    if (disabled || lockedSet.has(cuts)) {
      return;
    }
    onSelectCut(cuts);
  }

  function handleKeyKeydown(event: KeyboardEvent, currentCut: number) {
    if (disabled || unlockedCuts.length === 0) {
      return;
    }
    const pos = unlockedCuts.indexOf(currentCut);
    if (pos === -1) {
      return;
    }

    let nextCut: number | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextCut = unlockedCuts[(pos + 1) % unlockedCuts.length] ?? null;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextCut = unlockedCuts[(pos - 1 + unlockedCuts.length) % unlockedCuts.length] ?? null;
    } else if (event.key === 'Home') {
      nextCut = unlockedCuts[0] ?? null;
    } else if (event.key === 'End') {
      nextCut = unlockedCuts[unlockedCuts.length - 1] ?? null;
    }

    if (nextCut !== null) {
      event.preventDefault();
      event.stopPropagation();
      onSelectCut(nextCut);
      focusCutButton(nextCut);
    }
  }
</script>

<div class="cut-picker-wrap {className}">
  <div class="cut-picker-header">
    <span class="cut-picker-label">Equal pieces</span>
    <button
      type="button"
      class="kc-btn kc-btn--outline kc-btn--quiet"
      disabled={disabled || !canReset}
      onclick={onStartOver}
    >
      Start Over
    </button>
  </div>

  <div
    class="cut-picker-keys {countVariantClass} {pulse ? 'cut-picker-keys--pulse' : ''}"
    role="group"
    aria-label="Equal pieces"
  >
    {#each cutOptions as cut (cut)}
      {@const isLocked = lockedSet.has(cut)}
      {@const isSelected = !isLocked && selectedCuts === cut}
      <button
        type="button"
        id="{safeId}-cut-{cut}"
        class="kc-btn cut-key {isLocked
          ? 'cut-key--locked'
          : isSelected
            ? 'kc-btn--selected'
            : 'kc-btn--outline'}"
        disabled={isLocked || disabled}
        aria-disabled={isLocked ? 'true' : undefined}
        aria-pressed={!isLocked ? isSelected : undefined}
        aria-label={isLocked ? `${cut} pieces locked` : `${cut} equal pieces`}
        data-cut-value={cut}
        data-cut-locked={isLocked ? 'true' : 'false'}
        onclick={() => handleKeyClick(cut)}
        onkeydown={(event) => handleKeyKeydown(event, cut)}
      >
        <span class="cut-key__num">{cut}</span>
        {#if isLocked}
          <svg
            class="cut-key-slash"
            viewBox="0 0 48 48"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <line
              x1="10"
              y1="10"
              x2="38"
              y2="38"
              stroke="var(--frac-locked-slash)"
              stroke-width="2.5"
              stroke-opacity="0.98"
              stroke-linecap="round"
            />
          </svg>
          <svg
            class="cut-key-lock"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <rect x="3" y="7" width="10" height="7" rx="2" />
            <path d="M5.5 7 V5 a2.5 2.5 0 0 1 5 0 v2" />
          </svg>
        {/if}
      </button>
    {/each}
  </div>
</div>

<style>
  .cut-picker-wrap {
    --frac-locked-bg: #eef0f4;
    --frac-locked-fg: #525764;
    --frac-locked-slash: #c04b40;

    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
  }

  :global([data-theme='dark']) .cut-picker-wrap {
    --frac-locked-bg: #181b22;
    --frac-locked-fg: #9ba2b3;
    --frac-locked-slash: #e07e74;
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .cut-picker-wrap {
      --frac-locked-bg: #181b22;
      --frac-locked-fg: #9ba2b3;
      --frac-locked-slash: #e07e74;
    }
  }

  .cut-picker-header {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }

  .cut-picker-label {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text-secondary);
  }

  .cut-picker-keys {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
  }

  .cut-picker-keys--pulse {
    animation: cut-picker-nudge 320ms ease-in-out 1;
  }

  @keyframes cut-picker-nudge {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.03);
    }
  }

  .kc-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-family: var(--font-display);
    font-weight: 700;
    font-size: 17px;
    line-height: 1.15;
    border: 1px solid transparent;
    border-radius: 12px;
    padding: 0 20px 2px;
    min-height: 48px;
    white-space: nowrap;
    cursor: pointer;
    transition:
      transform 80ms cubic-bezier(0.2, 0, 0, 1),
      box-shadow 80ms ease,
      background-color 120ms ease,
      border-color 120ms ease,
      opacity 120ms ease;
  }

  .kc-btn:focus-visible {
    outline: 2.5px solid var(--color-brand);
    outline-offset: 2px;
  }

  .kc-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  .kc-btn--outline {
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border-color: var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2.5px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
  }

  .kc-btn--outline:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .kc-btn--selected {
    background-color: var(--color-btn-selected-bg);
    color: var(--color-btn-selected-fg);
    border-color: var(--color-btn-selected-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-selected-sheen),
      inset 0 -2.5px 0 var(--color-btn-selected-lip),
      var(--color-btn-selected-shadow);
  }

  .kc-btn--selected:hover:not(:disabled) {
    background-color: var(--color-btn-selected-hover);
  }

  .kc-btn:active:not(:disabled) {
    transform: translateY(1.5px);
    box-shadow: inset 0 1.5px 2px rgba(0, 0, 0, 0.22);
  }

  .kc-btn--quiet {
    min-height: 44px;
    padding: 0 14px 2px;
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    border-radius: 10px;
  }

  .cut-key {
    position: relative;
    min-width: 52px;
    min-height: 48px;
    padding: 0 12px 2px;
    font-size: 17px;
    border-radius: 11px;
  }

  .cut-key__num {
    position: relative;
    z-index: 1;
  }

  .kc-btn.cut-key--locked,
  .kc-btn.cut-key--locked:disabled {
    background-color: var(--frac-locked-bg);
    color: var(--frac-locked-fg);
    border: 1.5px dashed var(--color-btn-outline-border);
    box-shadow: none;
    opacity: 0.98;
    cursor: not-allowed;
    overflow: hidden;
    transition: none;
  }

  .cut-key-slash {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }

  .cut-key-lock {
    position: absolute;
    top: 4px;
    right: 4px;
    width: 13px;
    height: 13px;
    color: var(--frac-locked-slash);
    pointer-events: none;
  }

  @media (max-width: 640px) {
    .cut-picker-keys {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 8px;
    }

    .cut-picker-keys--6 {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .cut-picker-keys--5 {
      grid-template-columns: repeat(5, minmax(0, 1fr));
    }

    .cut-key {
      min-width: 44px;
      min-height: 46px;
      font-size: 16px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .cut-picker-keys {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
    }

    .cut-picker-keys--6 {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .cut-picker-keys--5 {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .cut-key {
      min-width: 44px;
      min-height: 44px;
      padding: 0 6px 2px;
      font-size: 16px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .kc-btn {
      transition: none;
    }

    .kc-btn:active:not(:disabled) {
      transform: none;
    }

    .cut-picker-keys--pulse {
      animation: none;
    }
  }
</style>
