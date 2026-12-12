<script lang="ts">
  import CelebrationVfx from '#lib/components/atoms/CelebrationVfx.svelte';

  type Props = {
    max: 5 | 10;
    disabled?: boolean;
    pickedAnswer?: number | null;
    expectedAnswer?: number | null;
    outcome?: 'idle' | 'correct' | 'miss';
    burstTriggerKey?: number;
    onSelect?: (value: number) => void;
    class?: string;
  };

  let {
    max,
    disabled = false,
    pickedAnswer = null,
    expectedAnswer = null,
    outcome = 'idle',
    burstTriggerKey = 0,
    onSelect,
    class: className = '',
  }: Props = $props();

  const keys = $derived(Array.from({ length: max }, (_, idx) => idx + 1));
  const isLocked = $derived(disabled || outcome !== 'idle');

  function handleKeyClick(value: number) {
    if (isLocked) return;
    onSelect?.(value);
  }
</script>

<div class="answer-zone {className}">
  <div class="keypad-grid" role="group" aria-label="Number choices">
    {#each keys as num (num)}
      {@const isCorrect = outcome === 'correct' && num === (expectedAnswer ?? pickedAnswer)}
      {@const isMiss = outcome === 'miss' && num === pickedAnswer}
      {@const isReveal = outcome === 'miss' && num === expectedAnswer && num !== pickedAnswer}
      {@const isDimmed = outcome !== 'idle' && !isCorrect && !isMiss && !isReveal}
      {@const isDisabledIdle = disabled && outcome === 'idle'}
      <button
        type="button"
        class="key-tile"
        class:key-tile--disabled={isDisabledIdle}
        class:key-tile--dimmed={isDimmed}
        class:key-tile--correct={isCorrect}
        class:key-tile--pop={isCorrect}
        class:key-tile--miss={isMiss}
        class:key-tile--reveal={isReveal}
        disabled={isLocked}
        aria-label="Choose {num}"
        aria-pressed={pickedAnswer === num}
        onclick={() => handleKeyClick(num)}
      >
        <span>{num}</span>
        {#if isCorrect}
          <CelebrationVfx kind="burst" spreadMode="even" triggerKey={burstTriggerKey} />
        {/if}
      </button>
    {/each}
  </div>
</div>

<style>
  /* Permanently reserved 2-row container prevents layout shift between 1-5 and 1-10 rounds. */
  .answer-zone {
    width: 100%;
    height: 126px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
  }

  .keypad-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10px;
    width: 100%;
  }

  .key-tile {
    position: relative;
    height: 58px;
    border-radius: var(--radius-md);
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 700;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    user-select: none;
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border: 1px solid var(--color-btn-outline-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2.5px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
    transition:
      transform 80ms cubic-bezier(0.2, 0, 0, 1),
      box-shadow 80ms ease,
      background-color 120ms ease,
      border-color var(--transition-fast),
      color var(--transition-fast),
      opacity 160ms ease;
  }

  .key-tile:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .key-tile:active:not(:disabled) {
    transform: translateY(1px);
    box-shadow: inset 0 1.5px 2px rgba(0, 0, 0, 0.22);
  }

  .key-tile:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .key-tile:disabled {
    cursor: default;
  }

  .key-tile--disabled,
  .key-tile--dimmed {
    opacity: 0.4;
    cursor: not-allowed;
  }

  .key-tile--correct {
    background-color: var(--color-brand);
    color: var(--color-brand-fg);
    border-color: var(--color-btn-primary-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-primary-sheen),
      inset 0 -2.5px 0 var(--color-btn-primary-lip),
      0 0 0 3px rgba(126, 207, 88, 0.24);
    z-index: 5;
  }

  .key-tile--pop {
    animation: key-spring-pop 420ms cubic-bezier(0.175, 0.885, 0.32, 1.35) 1;
  }

  @keyframes key-spring-pop {
    0% {
      transform: scale(1);
    }
    35% {
      transform: scale(1.11);
    }
    68% {
      transform: scale(0.97);
    }
    100% {
      transform: scale(1);
    }
  }

  .key-tile--reveal {
    background-color: var(--color-btn-selected-bg);
    color: var(--color-btn-selected-fg);
    border-color: var(--color-btn-selected-border);
    box-shadow:
      inset 0 1px 0 var(--color-btn-selected-sheen),
      inset 0 -2.5px 0 var(--color-btn-selected-lip);
  }

  .key-tile--miss {
    background-color: var(--color-miss-bg);
    color: var(--color-miss-fg);
    border-color: var(--color-miss-border);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.4),
      inset 0 -2.5px 0 var(--color-miss-lip);
    animation: gentle-wiggle 240ms ease-in-out 1;
  }

  @keyframes gentle-wiggle {
    0%,
    100% {
      transform: translateX(0);
    }
    25% {
      transform: translateX(-3px);
    }
    75% {
      transform: translateX(3px);
    }
  }

  @media (max-width: 640px) {
    .answer-zone {
      height: 120px;
    }

    .keypad-grid {
      gap: 8px;
    }

    .key-tile {
      height: 56px;
      font-size: 21px;
    }
  }

  @media (max-height: 480px) and (min-width: 560px) {
    .answer-zone {
      height: 100%;
      justify-content: center;
    }

    .key-tile {
      height: 52px;
      font-size: 19px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .key-tile {
      transition: none;
    }

    .key-tile:active:not(:disabled) {
      transform: none;
    }

    .key-tile--pop,
    .key-tile--miss {
      animation: none;
    }
  }
</style>
