<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = {
    title: string;
    subtitle?: string;
    titleId?: string;
    wrapActions?: boolean;
    actions?: Snippet;
    class?: string;
  };

  let {
    title,
    subtitle,
    titleId,
    wrapActions = true,
    actions,
    class: className = '',
  }: Props = $props();
</script>

{#if actions}
  <header
    class={className ? `ws-head-row ${className}` : 'ws-head-row'}
    class:ws-head-row--wrap={wrapActions}
  >
    <div class="ws-head">
      <h1 id={titleId} class="ws-title">{title}</h1>
      {#if subtitle}
        <p class="ws-sub">{subtitle}</p>
      {/if}
    </div>
    {@render actions()}
  </header>
{:else}
  <header class={className ? `ws-head ${className}` : 'ws-head'}>
    <h1 id={titleId} class="ws-title">{title}</h1>
    {#if subtitle}
      <p class="ws-sub">{subtitle}</p>
    {/if}
  </header>
{/if}

<style>
  .ws-head-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }

  .ws-head-row--wrap {
    flex-wrap: wrap;
  }

  .ws-head {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .ws-title {
    font-family: var(--font-display);
    font-size: 32px;
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .ws-sub {
    font-size: 15.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 60ch;
  }

  @media (max-width: 640px) {
    .ws-title {
      font-size: 26px;
    }

    .ws-sub {
      font-size: 14.5px;
    }
  }
</style>
