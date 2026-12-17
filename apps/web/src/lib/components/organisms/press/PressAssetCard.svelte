<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = {
    code?: string;
    title?: string;
    titleBadge?: string;
    note?: string;
    headRight?: Snippet;
    stageVariant?: 'default' | 'stack' | 'wrap';
    stage: Snippet;
    foot: Snippet;
  };

  let {
    code,
    title,
    titleBadge,
    note,
    headRight,
    stageVariant = 'default',
    stage,
    foot,
  }: Props = $props();
</script>

<article class="asset-card">
  <div class="asset-card__head">
    {#if code}
      <span class="asset-card__code">{code}</span>
    {:else if title && titleBadge}
      <div class="asset-card__head-left">
        <h3 class="asset-card__title">{title}</h3>
        <span class="pill pill--mono">{titleBadge}</span>
      </div>
    {:else if title}
      <h3 class="asset-card__title">{title}</h3>
    {/if}

    {#if note}
      <span class="asset-card__note">{note}</span>
    {:else if headRight}
      {@render headRight()}
    {/if}
  </div>

  <div
    class="asset-card__stage"
    class:asset-card__stage--stack={stageVariant === 'stack'}
    class:asset-card__stage--wrap={stageVariant === 'wrap'}
  >
    {@render stage()}
  </div>

  <div class="asset-card__foot">
    {@render foot()}
  </div>
</article>

<style>
  .asset-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: 16px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .asset-card__head {
    padding: 12px 16px;
    background-color: var(--color-surface-subtle);
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .asset-card__head-left {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .asset-card__code {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 700;
    color: var(--color-text);
  }

  .asset-card__title {
    font-family: var(--font-display);
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text);
  }

  .asset-card__note {
    font-size: 12px;
    color: var(--color-text-muted);
  }

  .asset-card__stage {
    flex: 1 1 auto;
    padding: 16px;
    background-color: var(--color-surface-subtle);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .asset-card__stage--stack {
    flex-direction: column;
    gap: 10px;
  }

  .asset-card__stage--wrap {
    gap: 16px;
    flex-wrap: wrap;
  }

  .asset-card__foot {
    padding: 10px 16px;
    background-color: var(--color-surface);
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }

  @media (max-width: 640px) {
    .asset-card__stage {
      padding: 12px;
    }

    .asset-card__head,
    .asset-card__foot {
      padding: 10px 12px;
    }
  }
</style>
