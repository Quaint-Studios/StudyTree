<script module lang="ts">
  export interface SegmentedOption<V extends string = string> {
    readonly value: V;
    readonly label: string;
    readonly disabled?: boolean;
  }
</script>

<script lang="ts" generics="T extends string = string">
  import type { Snippet } from 'svelte';

  type Props = {
    options: readonly SegmentedOption<T>[];
    value: T;
    ariaLabel: string;
    size?: 'standard' | 'compact';
    name?: string;
    submitOnSelect?: boolean;
    onchange?: (next: T) => void;
    icon?: Snippet<[SegmentedOption<T>]>;
    class?: string;
  };

  let {
    options,
    value = $bindable(),
    ariaLabel,
    size = 'standard',
    name,
    submitOnSelect = false,
    onchange,
    icon,
    class: className = '',
  }: Props = $props();

  let buttonEls: (HTMLButtonElement | undefined)[] = $state([]);

  const activeIndex = $derived(
    Math.max(
      0,
      options.findIndex((opt) => opt.value === value),
    ),
  );

  function selectOption(next: T) {
    if (value !== next) {
      value = next;
    }
    onchange?.(next);
  }

  function findNextEnabledIndex(startIndex: number, step: 1 | -1): number {
    const count = options.length;
    if (count === 0) return -1;
    for (let offset = 1; offset <= count; offset += 1) {
      const candidate = (startIndex + step * offset + count) % count;
      if (!options[candidate]?.disabled) {
        return candidate;
      }
    }
    return -1;
  }

  function handleKeydown(event: KeyboardEvent, currentIndex: number) {
    let targetIndex = -1;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      targetIndex = findNextEnabledIndex(currentIndex, 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      targetIndex = findNextEnabledIndex(currentIndex, -1);
    } else if (event.key === 'Home') {
      targetIndex = options.findIndex((opt) => !opt.disabled);
    } else if (event.key === 'End') {
      for (let i = options.length - 1; i >= 0; i -= 1) {
        if (!options[i]?.disabled) {
          targetIndex = i;
          break;
        }
      }
    } else {
      return;
    }

    if (targetIndex < 0) return;
    event.preventDefault();

    const targetOption = options[targetIndex];
    const targetButton = buttonEls[targetIndex];
    if (!targetOption) return;

    selectOption(targetOption.value);
    targetButton?.focus();

    if (submitOnSelect && targetButton?.form) {
      targetButton.form.requestSubmit(targetButton);
    }
  }
</script>

<div
  class="seg-track seg-track--{size} {className}"
  style:--seg-cols={options.length}
  role="radiogroup"
  aria-label={ariaLabel}
>
  {#each options as opt, idx (opt.value)}
    {@const checked = value === opt.value}
    <button
      bind:this={buttonEls[idx]}
      type={submitOnSelect ? 'submit' : 'button'}
      name={submitOnSelect ? name : undefined}
      value={submitOnSelect ? opt.value : undefined}
      role="radio"
      aria-checked={checked}
      tabindex={idx === activeIndex ? 0 : -1}
      disabled={opt.disabled}
      class="seg-opt {checked ? 'seg-opt--active' : ''}"
      onclick={() => selectOption(opt.value)}
      onkeydown={(event) => handleKeydown(event, idx)}
    >
      {#if icon}
        {@render icon(opt)}
      {/if}
      <span>{opt.label}</span>
    </button>
  {/each}
</div>

<style>
  .seg-track {
    display: grid;
    grid-template-columns: repeat(var(--seg-cols, 3), minmax(0, 1fr));
    width: 100%;
    gap: 3px;
    padding: 3px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
  }

  .seg-track--standard {
    height: 42px;
  }

  .seg-track--compact {
    height: 40px;
  }

  .seg-opt {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 100%;
    min-width: 0;
    padding: 0 10px;
    border-radius: 7px;
    border: 1px solid transparent;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-secondary);
    white-space: nowrap;
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast),
      border-color var(--transition-fast),
      box-shadow var(--transition-fast);
  }

  .seg-track--compact .seg-opt {
    gap: 4px;
    padding: 0 6px;
    font-size: 12px;
  }

  .seg-opt:hover:not(:disabled):not(.seg-opt--active) {
    color: var(--color-text);
  }

  .seg-opt:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .seg-opt:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .seg-opt--active {
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    font-weight: 600;
    border-color: var(--color-btn-outline-border);
    box-shadow:
      0 1.5px 0 0 var(--color-btn-outline-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  @media (prefers-reduced-motion: reduce) {
    .seg-opt {
      transition: none;
    }
  }
</style>
