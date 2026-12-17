<script lang="ts">
  import { getExternalLinkRel } from '#lib/domain/curriculum/catalog.ts';

  type Props = {
    href: string;
    label?: string;
    ariaLabel?: string;
    onclick?: () => void;
    class?: string;
  };

  let {
    href,
    label = 'In Review',
    ariaLabel = 'Lesson curriculum note is in review on GitHub',
    onclick,
    class: className = '',
  }: Props = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->
<a
  {href}
  target="_blank"
  rel={getExternalLinkRel(href)}
  class={className ? `review-pill ${className}` : 'review-pill'}
  aria-label={ariaLabel}
  {onclick}
>
  <!-- eslint-enable svelte/no-navigation-without-resolve -->
  <span class="review-pill__dot" aria-hidden="true"></span>
  <span>{label}</span>
</a>

<style>
  .review-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 24px;
    padding: 0 9px;
    border-radius: var(--radius-full);
    font-family: var(--font-sans);
    font-size: 11px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    text-decoration: none;
    background-color: var(--color-warning-subtle);
    border: 1px solid var(--color-warning-border);
    color: var(--color-warning-fg);
    transition: filter 140ms ease;
  }

  .review-pill:hover {
    filter: brightness(0.95);
  }

  .review-pill:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .review-pill__dot {
    width: 6px;
    height: 6px;
    border-radius: var(--radius-full);
    background-color: var(--color-warning-dot);
    flex-shrink: 0;
  }

  @media (prefers-reduced-motion: reduce) {
    .review-pill {
      transition: none;
    }
  }
</style>
