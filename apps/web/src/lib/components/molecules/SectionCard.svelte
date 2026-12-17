<script lang="ts">
  import type { Snippet } from 'svelte';

  type Props = {
    headingId?: string;
    ariaLabel?: string;
    title?: string;
    description?: string | Snippet;
    headerNote?: string;
    headerAction?: Snippet;
    elevated?: boolean;
    danger?: boolean;
    class?: string;
    children?: Snippet;
  };

  let {
    headingId,
    ariaLabel,
    title,
    description,
    headerNote,
    headerAction,
    elevated = false,
    danger = false,
    class: className = '',
    children,
  }: Props = $props();
</script>

<section
  class={className ? `section-card ${className}` : 'section-card'}
  class:section-card--elevated={elevated}
  class:section-card--danger={danger}
  aria-labelledby={title ? headingId : undefined}
  aria-label={!title ? ariaLabel : undefined}
>
  {#if title}
    {#if headerAction}
      <div class="section-card__head-row">
        <div class="section-card__head">
          <h2 id={headingId} class="section-card__title">{title}</h2>
          {#if description}
            <p class="section-card__desc">
              {#if typeof description === 'string'}
                {description}
              {:else}
                {@render description()}
              {/if}
            </p>
          {/if}
          {#if headerNote}
            <p class="section-card__note">{headerNote}</p>
          {/if}
        </div>
        {@render headerAction()}
      </div>
    {:else}
      <div class="section-card__head">
        <h2 id={headingId} class="section-card__title">{title}</h2>
        {#if description}
          <p class="section-card__desc">
            {#if typeof description === 'string'}
              {description}
            {:else}
              {@render description()}
            {/if}
          </p>
        {/if}
        {#if headerNote}
          <p class="section-card__note">{headerNote}</p>
        {/if}
      </div>
    {/if}
  {/if}

  {@render children?.()}
</section>

<style>
  .section-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .section-card--elevated {
    box-shadow: var(--shadow-sm);
  }

  .section-card--danger {
    border-color: var(--color-error-border);
  }

  .section-card__head-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }

  .section-card__head {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .section-card__head-row .section-card__head {
    flex: 1 1 280px;
  }

  .section-card__title {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 600;
    color: var(--color-text);
  }

  .section-card--elevated .section-card__title {
    font-size: 19px;
    font-weight: 700;
    line-height: 1.25;
  }

  .section-card__desc {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .section-card__desc :global(code) {
    font-family: var(--font-mono);
    font-size: 0.9em;
  }

  .section-card__note {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-muted);
    margin-top: 2px;
  }

  .section-card :global(.section-card__divider) {
    height: 1px;
    background-color: var(--color-border-subtle);
  }

  .section-card :global(.section-card__link) {
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .section-card :global(.section-card__link:hover) {
    opacity: 0.85;
  }

  .section-card :global(.section-card__link:focus-visible) {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  .section-card :global(.section-card__callout) {
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border-subtle);
    font-size: 13px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .section-card :global(.section-card__callout strong) {
    color: var(--color-text);
  }

  .section-card :global(.section-card__form) {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .section-card :global(.section-card__actions) {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .section-card :global(.section-card__hint) {
    font-size: 12.5px;
    color: var(--color-text-muted);
  }

  .section-card :global(.section-card__check) {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border);
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text);
    cursor: pointer;
  }

  .section-card :global(.section-card__check input) {
    margin-top: 3px;
    width: 16px;
    height: 16px;
    flex-shrink: 0;
    accent-color: var(--color-brand-border);
  }

  @media (max-width: 640px) {
    .section-card {
      padding: 18px;
      gap: 16px;
    }
  }
</style>
