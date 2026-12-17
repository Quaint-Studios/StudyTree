<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = {
    headingId: string;
    title: string;
    meta?: string | Snippet;
    trailingMeta?: string;
    action?: Snippet;
    children?: Snippet;
    class?: string;
  };

  let {
    headingId,
    title,
    meta,
    trailingMeta,
    action,
    children,
    class: className = '',
  }: Props = $props();
</script>

<section class={className ? `ws-sec ${className}` : 'ws-sec'} aria-labelledby={headingId}>
  <div class="ws-sec__head">
    <div class="ws-sec__head-copy">
      <h2 class="ws-sec__title" id={headingId}>{title}</h2>
      {#if meta}
        <span class="ws-sec__meta">
          {#if typeof meta === 'string'}
            {meta}
          {:else}
            {@render meta()}
          {/if}
        </span>
      {/if}
    </div>
    {#if action}
      {@render action()}
    {:else if trailingMeta}
      <span class="ws-sec__meta">{trailingMeta}</span>
    {/if}
  </div>

  {@render children?.()}
</section>

<style>
  .ws-sec {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }

  .ws-sec__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px 16px;
    flex-wrap: wrap;
  }

  .ws-sec__head-copy {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
  }

  .ws-sec__title {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .ws-sec__meta {
    font-size: 12.5px;
    color: var(--color-text-muted);
  }
</style>
