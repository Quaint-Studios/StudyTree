<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { BadgeTone } from './badge.ts';

  type Props = {
    tone?: BadgeTone;
    size?: 'sm' | 'md';
    label?: string;
    class?: string;
    children?: Snippet;
  };

  let { tone = 'neutral', size = 'sm', label, class: className = '', children }: Props = $props();

  const showDot = $derived(tone !== 'brand-solid');
</script>

<span class="badge badge--{tone} badge--{size} {className}">
  {#if showDot}
    <span class="badge__dot" aria-hidden="true"></span>
  {/if}
  <span>
    {#if children}
      {@render children()}
    {:else if label}
      {label}
    {/if}
  </span>
</span>

<style>
  .badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border-radius: var(--radius-full);
    font-family: var(--font-sans);
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    border: 1px solid transparent;
  }

  .badge--sm {
    height: 22px;
    padding: 0 8px;
    font-size: 11px;
  }

  .badge--md {
    height: 26px;
    padding: 0 10px;
    font-size: 12px;
  }

  .badge__dot {
    width: 6px;
    height: 6px;
    border-radius: var(--radius-full);
    flex-shrink: 0;
  }

  .badge--brand-solid {
    background-color: var(--color-brand);
    border-color: var(--color-brand-border);
    color: var(--color-brand-fg);
  }

  .badge--brand-soft {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }
  .badge--brand-soft .badge__dot {
    background-color: var(--color-brand-dot);
  }

  .badge--neutral {
    background-color: var(--color-neutral-subtle);
    border-color: var(--color-neutral-border);
    color: var(--color-neutral-fg);
  }
  .badge--neutral .badge__dot {
    background-color: var(--color-neutral-dot);
  }

  .badge--info {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }
  .badge--info .badge__dot {
    background-color: var(--color-info-dot);
  }

  .badge--warning {
    background-color: var(--color-warning-subtle);
    border-color: var(--color-warning-border);
    color: var(--color-warning-fg);
  }
  .badge--warning .badge__dot {
    background-color: var(--color-warning-dot);
  }

  .badge--error {
    background-color: var(--color-error-subtle);
    border-color: var(--color-error-border);
    color: var(--color-error-fg);
  }
  .badge--error .badge__dot {
    background-color: var(--color-error-dot);
  }

  .badge--success {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }
  .badge--success .badge__dot {
    background-color: var(--color-success-dot);
  }
</style>
