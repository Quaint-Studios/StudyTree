<script lang="ts">
  import { BookCheck, GraduationCap, Layers, Wrench } from '@lucide/svelte';
  import type { PillarIconKey } from '#lib/domain/curriculum/catalog.ts';
  import Badge from '#lib/components/atoms/Badge.svelte';

  type Props = {
    icon: PillarIconKey;
    tag: string;
    title: string;
    description: string;
    highlight: string;
    class?: string;
  };

  let { icon, tag, title, description, highlight, class: className = '' }: Props = $props();
</script>

<article class="pillar-card {className}">
  <div class="pillar-card__top">
    <span class="pillar-card__icon" aria-hidden="true">
      {#if icon === 'layers'}
        <Layers size={20} strokeWidth={1.75} />
      {:else if icon === 'wrench'}
        <Wrench size={20} strokeWidth={1.75} />
      {:else if icon === 'graduation-cap'}
        <GraduationCap size={20} strokeWidth={1.75} />
      {:else}
        <BookCheck size={20} strokeWidth={1.75} />
      {/if}
    </span>
    <Badge tone="neutral" size="sm" label={tag} />
  </div>

  <h3 class="pillar-card__title">{title}</h3>
  <p class="pillar-card__desc">{description}</p>

  <div class="pillar-card__foot">
    <span class="pillar-card__dot" aria-hidden="true"></span>
    <span>{highlight}</span>
  </div>
</article>

<style>
  .pillar-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: var(--space-lg);
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .pillar-card__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-sm);
  }

  .pillar-card__icon {
    width: 40px;
    height: 40px;
    border-radius: var(--radius-sm);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .pillar-card__title {
    font-family: var(--font-display);
    font-size: var(--font-size-xl);
    font-weight: 600;
    line-height: 1.28;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .pillar-card__desc {
    font-size: var(--font-size-sm);
    line-height: 1.6;
    color: var(--color-text-secondary);
    max-width: 56ch;
  }

  .pillar-card__foot {
    margin-top: auto;
    padding-top: 14px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    font-size: 0.78125rem;
    font-weight: 600;
    color: var(--color-text-secondary);
  }

  .pillar-card__dot {
    width: 6px;
    height: 6px;
    border-radius: var(--radius-full);
    background-color: var(--color-brand-dot);
    flex-shrink: 0;
  }

  @media (max-width: 640px) {
    .pillar-card {
      padding: 20px;
    }
  }
</style>
