<script lang="ts">
  import { ChevronDown } from '@lucide/svelte';
  import { LANDING_FAQS, type LandingFaq } from '#lib/domain/curriculum/catalog.ts';

  type Props = {
    items?: readonly LandingFaq[];
    defaultOpenId?: string | null;
    class?: string;
  };

  let { items = LANDING_FAQS, defaultOpenId = 'faq-free', class: className = '' }: Props = $props();

  let selectedId = $state<string | null | undefined>(undefined);
  const openId = $derived(selectedId === undefined ? defaultOpenId : selectedId);

  function toggle(id: string) {
    selectedId = openId === id ? null : id;
  }
</script>

<div class="faq-card {className}">
  {#each items as item (item.id)}
    {@const isOpen = openId === item.id}
    {@const buttonId = `faq-btn-${item.id}`}
    {@const panelId = `faq-panel-${item.id}`}
    <div class="faq-row">
      <h3 class="faq-heading">
        <button
          id={buttonId}
          type="button"
          class="faq-btn"
          aria-expanded={isOpen}
          aria-controls={panelId}
          onclick={() => toggle(item.id)}
        >
          <span class="faq-q">{item.question}</span>
          <span class="faq-chev" aria-hidden="true">
            <ChevronDown size={18} strokeWidth={1.75} />
          </span>
        </button>
      </h3>
      {#if isOpen}
        <div id={panelId} class="faq-panel" role="region" aria-labelledby={buttonId}>
          {item.answer}
        </div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .faq-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  .faq-row + .faq-row {
    border-top: 1px solid var(--color-border-subtle);
  }

  .faq-heading {
    margin: 0;
    font: inherit;
  }

  .faq-btn {
    width: 100%;
    padding: 18px 22px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-md);
    text-align: left;
    transition: background-color 140ms ease;
  }

  .faq-btn:hover {
    background-color: var(--color-surface-hover);
  }

  .faq-btn:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
  }

  .faq-q {
    font-family: var(--font-display);
    font-size: var(--font-size-base);
    font-weight: 600;
    line-height: 1.35;
    color: var(--color-text);
  }

  .faq-chev {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    color: var(--color-text-muted);
    transition:
      transform 180ms ease,
      color 180ms ease;
  }

  .faq-btn[aria-expanded='true'] .faq-chev {
    transform: rotate(180deg);
    color: var(--color-brand-subtle-fg);
  }

  .faq-panel {
    padding: 0 22px 18px;
    font-size: var(--font-size-sm);
    line-height: 1.65;
    color: var(--color-text-secondary);
    max-width: 68ch;
  }

  @media (max-width: 640px) {
    .faq-btn {
      padding: var(--space-md) 18px;
    }

    .faq-panel {
      padding: 0 18px var(--space-md);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .faq-btn,
    .faq-chev {
      transition: none;
    }
  }
</style>
