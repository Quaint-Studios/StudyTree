<script lang="ts">
  import { Monitor, Moon, Sun } from '@lucide/svelte';

  export type ThemePreference = 'system' | 'light' | 'dark';

  type Props = {
    value?: ThemePreference;
    size?: 'standard' | 'compact';
    onchange?: (next: ThemePreference) => void;
    class?: string;
  };

  let {
    value = $bindable<ThemePreference>('system'),
    size = 'standard',
    onchange,
    class: className = '',
  }: Props = $props();

  const options: readonly { value: ThemePreference; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  function selectTheme(next: ThemePreference) {
    value = next;
    onchange?.(next);
  }
</script>

<div
  class="theme-selector theme-selector--{size} {className}"
  role="radiogroup"
  aria-label="Theme preference"
>
  {#each options as opt (opt.value)}
    {@const checked = value === opt.value}
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      class="theme-selector__opt {checked ? 'theme-selector__opt--active' : ''}"
      onclick={() => selectTheme(opt.value)}
    >
      {#if opt.value === 'system'}
        <Monitor size={14} strokeWidth={1.85} aria-hidden="true" />
      {:else if opt.value === 'light'}
        <Sun size={14} strokeWidth={1.85} aria-hidden="true" />
      {:else}
        <Moon size={14} strokeWidth={1.85} aria-hidden="true" />
      {/if}
      <span>{opt.label}</span>
    </button>
  {/each}
</div>

<style>
  .theme-selector {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    width: 100%;
    gap: 3px;
    padding: 3px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
  }

  .theme-selector--standard {
    height: 42px;
  }

  .theme-selector--compact {
    height: 40px;
    width: 100%;
  }

  .theme-selector__opt {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    padding: 0 12px;
    border-radius: 7px;
    border: 1px solid transparent;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-secondary);
    white-space: nowrap;
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast),
      border-color var(--transition-fast);
  }

  .theme-selector__opt:hover {
    color: var(--color-text);
  }

  .theme-selector__opt:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .theme-selector__opt--active {
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    font-weight: 600;
    border-color: var(--color-btn-outline-border);
    box-shadow:
      0 1.5px 0 0 var(--color-btn-outline-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }
</style>
