<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = {
    id: string;
    title: string;
    description?: string;
    inlineDescription?: boolean;
    headerRight?: Snippet;
    children: Snippet;
  };

  let {
    id,
    title,
    description,
    inlineDescription = false,
    headerRight,
    children,
  }: Props = $props();
</script>

<section class="press-sec" aria-labelledby={id}>
  <div class="press-sec__head">
    {#if description && !inlineDescription}
      <div class="press-sec__intro">
        <h2 {id} class="press-sec__title">{title}</h2>
        <p class="press-sec__desc">{description}</p>
      </div>
    {:else}
      <h2 {id} class="press-sec__title">{title}</h2>
      {#if description}
        <p class="press-sec__desc">{description}</p>
      {/if}
    {/if}

    {#if headerRight}
      {@render headerRight()}
    {/if}
  </div>

  {@render children()}
</section>

<style>
  .press-sec {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .press-sec__head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px 18px;
    flex-wrap: wrap;
  }

  .press-sec__intro {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .press-sec__title {
    font-family: var(--font-display);
    font-size: 1.625rem;
    font-weight: 700;
    letter-spacing: -0.025em;
    line-height: 1.2;
    color: var(--color-text);
  }

  .press-sec__desc {
    font-size: 0.875rem;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 64ch;
  }

  @media (max-width: 640px) {
    .press-sec__title {
      font-size: 1.3125rem;
    }
  }
</style>
