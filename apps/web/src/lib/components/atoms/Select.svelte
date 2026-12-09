<script lang="ts">
  import { Check, ChevronDown } from '@lucide/svelte';

  export interface SelectOption {
    readonly value: string;
    readonly label: string;
  }

  type Props = {
    value: string;
    options: readonly SelectOption[];
    size?: 'md' | 'sm';
    placement?: 'bottom' | 'top';
    ariaLabel: string;
    disabled?: boolean;
    onchange?: (value: string) => void;
    class?: string;
  };

  let {
    value = $bindable(),
    options,
    size = 'md',
    placement = 'bottom',
    ariaLabel,
    disabled = false,
    onchange,
    class: className = '',
  }: Props = $props();

  let open = $state(false);
  let wrapEl: HTMLDivElement | undefined = $state();
  let triggerEl: HTMLButtonElement | undefined = $state();

  const currentOption = $derived(
    options.find((opt) => opt.value === value) ?? options[0] ?? { value: '', label: '' },
  );

  function closeMenu(returnFocus: boolean) {
    if (!open) return;
    open = false;
    if (returnFocus) {
      triggerEl?.focus();
    }
  }

  function pickOption(nextValue: string) {
    value = nextValue;
    open = false;
    onchange?.(nextValue);
    triggerEl?.focus();
  }

  function handleWindowClick(event: MouseEvent) {
    if (!open || !wrapEl) return;
    const target = event.target as Node | null;
    if (target && !wrapEl.contains(target)) {
      closeMenu(false);
    }
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      closeMenu(true);
    }
  }
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<div class="sel-wrap {className}" bind:this={wrapEl} data-open={open ? 'true' : 'false'}>
  <button
    type="button"
    bind:this={triggerEl}
    class="sel-trigger sel-trigger--{size}"
    aria-haspopup="listbox"
    aria-expanded={open}
    aria-label={ariaLabel}
    {disabled}
    onclick={() => {
      open = !open;
    }}
  >
    <span>{currentOption.label}</span>
    <span class="sel-chev" aria-hidden="true">
      <ChevronDown size={14} strokeWidth={2} />
    </span>
  </button>

  {#if open}
    <div
      class="sel-menu {placement === 'top' ? 'sel-menu--up' : ''}"
      role="listbox"
      aria-label={ariaLabel}
    >
      {#each options as opt (opt.value)}
        {@const selected = opt.value === value}
        <button
          type="button"
          class="sel-opt"
          role="option"
          aria-selected={selected}
          onclick={() => pickOption(opt.value)}
        >
          <span>{opt.label}</span>
          {#if selected}
            <Check size={13} strokeWidth={2.3} aria-hidden="true" />
          {/if}
        </button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .sel-wrap {
    position: relative;
    display: inline-flex;
  }

  .sel-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-weight: 600;
    color: var(--color-text);
    background-color: var(--color-btn-outline-bg);
    border: 1px solid var(--color-btn-outline-border);
    box-shadow:
      0 1.5px 0 0 var(--color-btn-outline-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
    white-space: nowrap;
    transition:
      background-color 120ms ease,
      border-color 120ms ease;
  }

  .sel-trigger--md {
    height: 36px;
    min-width: 118px;
    padding: 0 11px 0 12px;
    border-radius: 9px;
    font-size: 13px;
  }

  .sel-trigger--sm {
    height: 32px;
    min-width: 104px;
    padding: 0 9px 0 11px;
    border-radius: 8px;
    font-size: 12px;
    gap: 8px;
  }

  .sel-trigger:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .sel-trigger:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .sel-trigger[aria-expanded='true'] {
    border-color: var(--color-brand-border);
  }

  .sel-chev {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-muted);
    transition:
      transform 150ms ease,
      color 150ms ease;
    flex-shrink: 0;
  }

  .sel-trigger[aria-expanded='true'] .sel-chev {
    transform: rotate(180deg);
    color: var(--color-brand-subtle-fg);
  }

  .sel-menu {
    position: absolute;
    top: calc(100% + 6px);
    right: 0;
    min-width: 100%;
    width: max-content;
    max-width: 220px;
    background-color: var(--color-surface-elevated);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    box-shadow: var(--shadow-md);
    padding: 4px;
    z-index: var(--z-page-popover);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .sel-menu--up {
    top: auto;
    bottom: calc(100% + 6px);
  }

  .sel-opt {
    width: 100%;
    height: 34px;
    padding: 0 10px;
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text);
    text-align: left;
    transition: background-color 100ms ease;
  }

  .sel-opt:hover {
    background-color: var(--color-surface-hover);
  }

  .sel-opt[aria-selected='true'] {
    background-color: var(--color-brand-subtle);
    color: var(--color-brand-subtle-fg);
    font-weight: 600;
  }

  @media (prefers-reduced-motion: reduce) {
    .sel-chev,
    .sel-trigger,
    .sel-opt {
      transition: none;
    }
  }
</style>
