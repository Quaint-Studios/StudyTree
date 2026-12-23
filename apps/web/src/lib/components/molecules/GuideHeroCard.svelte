<script lang="ts">
  import type { Snippet } from 'svelte';

  export interface GuideHeroFact {
    readonly label: string;
    readonly value: string;
  }

  type Props = {
    titleId: string;
    title: string;
    meta: Snippet;
    excerpt: string;
    excerptHtml?: string;
    facts?: readonly GuideHeroFact[];
    badges?: Snippet;
    actions?: Snippet;
    class?: string;
  };

  let {
    titleId,
    title,
    meta,
    excerpt,
    excerptHtml,
    facts = [],
    badges,
    actions,
    class: className = '',
  }: Props = $props();
</script>

<header class={className ? `guide-hero ${className}` : 'guide-hero'}>
  <div class="guide-hero__top">
    <span class="guide-hero__meta">
      {@render meta()}
    </span>
    {#if badges}
      <div class="guide-hero__badges">
        {@render badges()}
      </div>
    {/if}
  </div>

  <h1 id={titleId} class="guide-hero__title">{title}</h1>
  <p class="guide-hero__excerpt">
    {#if excerptHtml !== undefined}
      <!-- Pre-rendered server-escaped KaTeX HTML produced by the hardened math renderer. -->
      <!-- eslint-disable-next-line svelte/no-at-html-tags -->
      {@html excerptHtml}
    {:else}
      {excerpt}
    {/if}
  </p>

  {#if facts.length > 0}
    <div class="guide-hero__facts">
      {#each facts as fact (fact.label)}
        <span><strong>{fact.label}:</strong> {fact.value}</span>
      {/each}
    </div>
  {/if}

  {#if actions}
    <div class="guide-hero__actions">
      {@render actions()}
    </div>
  {/if}
</header>

<style>
  .guide-hero {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 28px 30px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 15px;
  }

  .guide-hero__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .guide-hero__meta {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
  }

  .guide-hero__badges {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .guide-hero__title {
    font-family: var(--font-display);
    font-size: 36px;
    font-weight: 700;
    line-height: 1.12;
    letter-spacing: -0.03em;
    color: var(--color-text);
  }

  .guide-hero__excerpt {
    font-size: 16px;
    line-height: 1.65;
    color: var(--color-text-secondary);
  }

  .guide-hero__facts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    padding-top: 2px;
    font-size: 13.5px;
    color: var(--color-text-muted);
  }

  .guide-hero__facts strong {
    color: var(--color-text);
    font-weight: 600;
  }

  .guide-hero__actions {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    padding-top: 6px;
  }

  @media (max-width: 640px) {
    .guide-hero {
      padding: 22px 18px;
    }

    .guide-hero__title {
      font-size: 30px;
    }

    .guide-hero__actions :global(.btn) {
      width: 100%;
    }
  }
</style>
