<script lang="ts" module>
  import type { LandingFaq } from '#lib/domain/curriculum/catalog.ts';

  export type FaqAccordionMode = 'single' | 'multiple';
  export type FaqCardVariant = 'card' | 'embedded';

  export interface FaqCardItem extends LandingFaq {
    readonly answerHtml?: string;
  }

  export function resolveInitialOpenFaqIds(
    mode: FaqAccordionMode,
    defaultOpenId: string | null,
    defaultOpenIds?: readonly string[],
  ): readonly string[] {
    if (defaultOpenIds !== undefined) {
      return mode === 'single' ? defaultOpenIds.slice(0, 1) : [...defaultOpenIds];
    }
    return defaultOpenId !== null ? [defaultOpenId] : [];
  }

  export function toggleOpenFaqIds(
    currentOpenIds: readonly string[],
    id: string,
    mode: FaqAccordionMode,
  ): readonly string[] {
    const isOpen = currentOpenIds.includes(id);
    if (mode === 'multiple') {
      return isOpen ? currentOpenIds.filter((openId) => openId !== id) : [...currentOpenIds, id];
    }
    return isOpen ? [] : [id];
  }

  export function getFaqItemsSignature(items: readonly { readonly id: string }[]): string {
    return items.map((item) => item.id).join('\0');
  }
</script>

<script lang="ts">
  import { ChevronDown } from '@lucide/svelte';
  import { LANDING_FAQS } from '#lib/domain/curriculum/catalog.ts';

  type Props = {
    items?: readonly FaqCardItem[];
    mode?: FaqAccordionMode;
    variant?: FaqCardVariant;
    defaultOpenId?: string | null;
    defaultOpenIds?: readonly string[];
    class?: string;
  };

  let {
    items = LANDING_FAQS,
    mode = 'single',
    variant = 'card',
    defaultOpenId = 'faq-free',
    defaultOpenIds,
    class: className = '',
  }: Props = $props();

  const uid = $props.id();
  const initialOpenIds = $derived(resolveInitialOpenFaqIds(mode, defaultOpenId, defaultOpenIds));
  const itemsSignature = $derived(getFaqItemsSignature(items));

  let userOpenIds = $state<readonly string[] | undefined>(undefined);
  let lastItemsSignature: string | undefined;

  // Reset user open-state when navigating to a different FAQ item set without clobbering toggles on the same list.
  $effect(() => {
    const signature = itemsSignature;
    if (lastItemsSignature !== undefined && lastItemsSignature !== signature) {
      userOpenIds = undefined;
    }
    lastItemsSignature = signature;
  });

  const openIds = $derived(userOpenIds === undefined ? initialOpenIds : userOpenIds);

  function toggle(id: string) {
    userOpenIds = toggleOpenFaqIds(openIds, id, mode);
  }
</script>

<div
  class={className ? `faq-card ${className}` : 'faq-card'}
  class:faq-card--embedded={variant === 'embedded'}
>
  {#each items as item (item.id)}
    {@const isOpen = openIds.includes(item.id)}
    {@const buttonId = `${uid}-btn-${item.id}`}
    {@const panelId = `${uid}-panel-${item.id}`}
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
            <ChevronDown
              size={variant === 'embedded' ? 15 : 18}
              strokeWidth={variant === 'embedded' ? 2.1 : 1.75}
            />
          </span>
        </button>
      </h3>
      {#if isOpen}
        <div id={panelId} class="faq-panel" role="region" aria-labelledby={buttonId}>
          {#if item.answerHtml !== undefined}
            <!-- Pre-rendered server-escaped KaTeX HTML produced by the hardened math renderer. -->
            <!-- eslint-disable-next-line svelte/no-at-html-tags -->
            {@html item.answerHtml}
          {:else}
            {item.answer}
          {/if}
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

  .faq-card--embedded {
    background-color: transparent;
    border: none;
    border-radius: 0;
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

  .faq-card--embedded .faq-btn {
    padding: 16px 24px;
    gap: 14px;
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

  .faq-card--embedded .faq-q {
    font-family: var(--font-sans);
    font-size: 15px;
    line-height: 1.4;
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

  .faq-card--embedded .faq-btn[aria-expanded='true'] .faq-chev {
    color: var(--color-text-muted);
  }

  .faq-panel {
    padding: 0 22px 18px;
    font-size: var(--font-size-sm);
    line-height: 1.65;
    color: var(--color-text-secondary);
    max-width: 68ch;
  }

  .faq-card--embedded .faq-panel {
    padding: 0 24px 18px;
    font-size: 14.5px;
    line-height: 1.62;
    max-width: none;
  }

  @media (max-width: 640px) {
    .faq-btn {
      padding: var(--space-md) 18px;
    }

    .faq-card--embedded .faq-btn {
      padding: 16px 18px;
    }

    .faq-panel {
      padding: 0 18px var(--space-md);
    }

    .faq-card--embedded .faq-panel {
      padding: 0 18px 18px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .faq-btn,
    .faq-chev {
      transition: none;
    }
  }
</style>
