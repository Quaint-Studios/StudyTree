<script lang="ts">
  import { resolve } from '$app/paths';
  import { ArrowLeft, ArrowRight } from '@lucide/svelte';
  import type { SequencePagerItem } from '#lib/domain/curriculum/sequence.ts';

  type Props = {
    prev: SequencePagerItem | null;
    next: SequencePagerItem | null;
    prevLabel: string;
    nextLabel: string;
    ariaLabel: string;
    compact?: boolean;
  };

  let { prev, next, prevLabel, nextLabel, ariaLabel, compact = false }: Props = $props();

  const hasAny = $derived(prev !== null || next !== null);
  const isSingle = $derived((prev !== null) !== (next !== null));
</script>

{#if hasAny}
  <nav
    class="seq-pager"
    class:seq-pager--single={isSingle}
    class:seq-pager--compact={compact}
    aria-label={ariaLabel}
  >
    {#if prev}
      <a href={resolve(prev.href as '/')} class="seq-pager__link seq-pager__link--prev">
        <span class="seq-pager__dir">
          <ArrowLeft class="seq-pager__arrow" size={15} strokeWidth={2} aria-hidden="true" />
          <span>{prevLabel}</span>
        </span>
        <span class="seq-pager__title">{prev.title}</span>
        <span class="seq-pager__meta">
          {#if prev.badge}
            <span class="seq-pager__badge">{prev.badge}</span>
          {/if}
          {#if prev.meta || prev.statusLabel}
            <span>
              {#if prev.meta && prev.statusLabel}
                {prev.meta} &middot; {prev.statusLabel}
              {:else if prev.meta}
                {prev.meta}
              {:else}
                {prev.statusLabel}
              {/if}
            </span>
          {/if}
        </span>
      </a>
    {/if}

    {#if next}
      <a href={resolve(next.href as '/')} class="seq-pager__link seq-pager__link--next">
        <span class="seq-pager__dir">
          <span>{nextLabel}</span>
          <ArrowRight class="seq-pager__arrow" size={15} strokeWidth={2} aria-hidden="true" />
        </span>
        <span class="seq-pager__title">{next.title}</span>
        <span class="seq-pager__meta">
          {#if next.meta || next.statusLabel}
            <span>
              {#if next.meta && next.statusLabel}
                {next.meta} &middot; {next.statusLabel}
              {:else if next.meta}
                {next.meta}
              {:else}
                {next.statusLabel}
              {/if}
            </span>
          {/if}
          {#if next.badge}
            <span class="seq-pager__badge">{next.badge}</span>
          {/if}
        </span>
      </a>
    {/if}
  </nav>
{/if}

<style>
  .seq-pager {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .seq-pager--single {
    grid-template-columns: minmax(0, 1fr);
  }

  .seq-pager__link {
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding: 18px 24px;
    text-decoration: none;
    color: var(--color-text);
    min-width: 0;
    transition: background-color 0.14s ease;
  }

  .seq-pager--compact .seq-pager__link {
    padding: 13px 20px;
    gap: 3px;
  }

  .seq-pager__link:hover {
    background-color: var(--color-surface-subtle);
  }

  .seq-pager__link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
  }

  .seq-pager__link--next {
    border-left: 1px solid var(--color-border-subtle);
    align-items: flex-end;
    text-align: right;
  }

  .seq-pager--single .seq-pager__link--next {
    border-left: none;
  }

  .seq-pager__dir {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .seq-pager__link:hover .seq-pager__dir {
    color: var(--color-brand-text);
  }

  .seq-pager__dir :global(.seq-pager__arrow) {
    flex-shrink: 0;
    transition: transform 0.14s ease;
  }

  .seq-pager__link--prev:hover :global(.seq-pager__arrow) {
    transform: translateX(-2px);
  }

  .seq-pager__link--next:hover :global(.seq-pager__arrow) {
    transform: translateX(2px);
  }

  .seq-pager__title {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    letter-spacing: -0.01em;
    line-height: 1.3;
    color: var(--color-text);
    overflow-wrap: break-word;
  }

  .seq-pager--compact .seq-pager__title {
    font-size: 15px;
  }

  .seq-pager__meta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    font-size: 12.5px;
    color: var(--color-text-muted);
  }

  .seq-pager__link--next .seq-pager__meta {
    justify-content: flex-end;
  }

  .seq-pager__badge {
    display: inline-flex;
    align-items: center;
    font-size: 11.5px;
    font-weight: 600;
    color: var(--color-brand-text);
    background-color: var(--color-brand-subtle);
    padding: 1px 8px;
    border-radius: var(--radius-pill);
    white-space: nowrap;
  }

  @media (max-width: 640px) {
    .seq-pager {
      grid-template-columns: minmax(0, 1fr);
    }

    .seq-pager__link {
      padding: 15px 18px;
    }

    .seq-pager--compact .seq-pager__link {
      padding: 12px 16px;
    }

    .seq-pager__link--next {
      border-left: none;
      border-top: 1px solid var(--color-border-subtle);
      align-items: flex-start;
      text-align: left;
    }

    .seq-pager--single .seq-pager__link--next {
      border-top: none;
    }

    .seq-pager__link--next .seq-pager__meta {
      justify-content: flex-start;
    }
  }
</style>
