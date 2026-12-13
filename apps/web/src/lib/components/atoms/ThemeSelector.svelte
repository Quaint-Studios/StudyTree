<script module lang="ts">
  export type { ThemePreference } from '#lib/client/theme.svelte.ts';
</script>

<script lang="ts">
  import { Monitor, Moon, Sun } from '@lucide/svelte';
  import { analytics } from '#lib/client/analytics.ts';
  import {
    setThemePreference,
    themeState,
    type ThemePreference,
  } from '#lib/client/theme.svelte.ts';
  import SegmentedControl, {
    type SegmentedOption,
  } from '#lib/components/atoms/SegmentedControl.svelte';

  type Props = {
    value?: ThemePreference;
    size?: 'standard' | 'compact';
    onchange?: (next: ThemePreference) => void;
    class?: string;
  };

  let { value, size = 'standard', onchange, class: className = '' }: Props = $props();

  const options: readonly SegmentedOption<ThemePreference>[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
  ];

  const currentValue = $derived(value ?? themeState.preference);
  const iconSize = $derived(size === 'compact' ? 13 : 14);

  function handleChange(next: ThemePreference) {
    if (next !== currentValue) {
      analytics.track('Theme Changed', { theme: next });
    }
    if (onchange) {
      onchange(next);
      return;
    }
    setThemePreference(next);
  }
</script>

<SegmentedControl
  {options}
  value={currentValue}
  ariaLabel="Theme preference"
  {size}
  onchange={handleChange}
  class={className}
>
  {#snippet icon(opt)}
    {#if opt.value === 'system'}
      <Monitor size={iconSize} strokeWidth={1.75} aria-hidden="true" />
    {:else if opt.value === 'light'}
      <Sun size={iconSize} strokeWidth={1.75} aria-hidden="true" />
    {:else}
      <Moon size={iconSize} strokeWidth={1.75} aria-hidden="true" />
    {/if}
  {/snippet}
</SegmentedControl>
