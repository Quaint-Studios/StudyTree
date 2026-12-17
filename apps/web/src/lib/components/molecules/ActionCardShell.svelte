<script lang="ts">
  import type { Snippet } from 'svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import type { BadgeTone } from '#lib/components/atoms/badge.ts';

  type Props = {
    headingId: string;
    title: string;
    body: string;
    badgeTone?: BadgeTone;
    badgeLabel?: string;
    maxWidth?: 'sm' | 'md';
    as?: 'div' | 'article';
    children?: Snippet;
  };

  let {
    headingId,
    title,
    body,
    badgeTone = 'neutral',
    badgeLabel,
    maxWidth = 'sm',
    as = 'div',
    children,
  }: Props = $props();
</script>

<section class="action-page" class:action-page--md={maxWidth === 'md'} aria-labelledby={headingId}>
  <svelte:element this={as} class="action-card">
    {#if badgeLabel}
      <div class="action-card__badge">
        <Badge tone={badgeTone} size="sm" label={badgeLabel} />
      </div>
    {/if}

    <h1 id={headingId} class="action-card__title">{title}</h1>
    <p class="action-card__body">{body}</p>

    {#if children}
      {@render children()}
    {/if}
  </svelte:element>
</section>

<style>
  .action-page {
    width: 100%;
    max-width: 520px;
    margin: 24px auto 40px;
  }

  .action-page--md {
    max-width: 540px;
  }

  .action-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 28px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .action-card__badge {
    display: flex;
  }

  .action-card__title {
    font-family: var(--font-display);
    font-size: 24px;
    font-weight: 700;
    line-height: 1.22;
    letter-spacing: -0.02em;
    color: var(--color-text);
  }

  .action-card__body {
    font-size: 14.5px;
    line-height: 1.58;
    color: var(--color-text-secondary);
  }

  .action-page--md .action-card__body {
    line-height: 1.6;
  }

  .action-card :global(.action-card__form) {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .action-card :global(.action-card__actions) {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 4px;
  }

  @media (max-width: 640px) {
    .action-card {
      padding: 22px;
    }

    .action-card :global(.action-card__actions .btn) {
      width: 100%;
    }
  }
</style>
