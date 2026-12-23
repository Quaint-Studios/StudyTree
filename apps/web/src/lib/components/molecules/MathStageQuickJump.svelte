<script lang="ts">
  import { resolve } from '$app/paths';
  import { ArrowRight } from '@lucide/svelte';
  import { analytics } from '#lib/client/analytics.ts';
  import type {
    MathCatalogClickSource,
    MathCatalogClickStage,
  } from '#lib/domain/analytics/events.ts';
  import {
    MATH_STAGE_QUICK_JUMP_ITEMS,
    type MathStageQuickJumpItem,
  } from '#lib/domain/curriculum/math-courses.ts';
  import Button from '#lib/components/atoms/Button.svelte';

  type Props = {
    items?: readonly MathStageQuickJumpItem[];
    class?: string;
  };

  let { items = MATH_STAGE_QUICK_JUMP_ITEMS, class: className = '' }: Props = $props();

  const totalCourseCount = $derived(items.reduce((sum, item) => sum + item.courseCount, 0));

  function trackCatalogClick(source: MathCatalogClickSource, stage: MathCatalogClickStage) {
    analytics.track('Math Catalog Clicked', { source, stage });
  }
</script>

<div class={className ? `quickjump-card ${className}` : 'quickjump-card'}>
  <div class="quickjump-card__top">
    <div class="quickjump-card__copy">
      <h3 class="quickjump-card__title">Find your grade or level</h3>
      <p class="quickjump-card__sub">
        Pick a level below to view courses, unit outlines, and prerequisites.
      </p>
    </div>

    <Button
      variant="selected"
      size="md"
      href={resolve('/learn/math')}
      onclick={() => trackCatalogClick('catalog_cta', 'all')}
    >
      <span>Browse all {totalCourseCount} Math courses</span>
      <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
    </Button>
  </div>

  <div class="stage-grid">
    {#each items as item (item.stageNumber)}
      <!-- eslint-disable svelte/no-navigation-without-resolve -->
      <a
        href={`${resolve('/learn/math')}?stage=${item.stageNumber}`}
        class="stage-tile"
        onclick={() =>
          trackCatalogClick('stage_tile', String(item.stageNumber) as MathCatalogClickStage)}
      >
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
        <div class="stage-tile__top">
          <span class="stage-tile__num">Stage {item.stageNumber}</span>
          <span class="stage-tile__count">
            {#if item.liveCount > 0}
              <span class="stage-tile__live">{item.liveCount} live</span> &middot; {item.courseCount}
              courses
            {:else}
              {item.courseCount} courses
            {/if}
          </span>
        </div>
        <div class="stage-tile__name">{item.shortTitle}</div>
        <div class="stage-tile__topics">
          {#if item.ageLabel}
            {item.ageLabel} &middot; {item.topicSummary}
          {:else}
            {item.topicSummary}
          {/if}
        </div>
      </a>
    {/each}
  </div>
</div>

<style>
  .quickjump-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-brand-subtle-border);
    border-radius: var(--radius-lg);
    padding: 20px 22px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }

  .quickjump-card__top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .quickjump-card__copy {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    flex: 1 1 280px;
  }

  .quickjump-card__title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .quickjump-card__sub {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
    max-width: 56ch;
  }

  .stage-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
    min-width: 0;
  }

  .stage-tile {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 13px 14px;
    border-radius: var(--radius-md);
    border: 1px solid var(--color-border);
    background-color: var(--color-surface-subtle);
    text-decoration: none;
    color: var(--color-text);
    min-width: 0;
    transition:
      background-color 120ms ease,
      border-color 120ms ease,
      transform 120ms ease;
  }

  .stage-tile:hover {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    transform: translateY(-1px);
  }

  .stage-tile:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .stage-tile__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
  }

  .stage-tile__num {
    font-size: 11.5px;
    font-weight: 700;
    color: var(--color-brand-subtle-fg);
    white-space: nowrap;
  }

  .stage-tile__count {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .stage-tile__live {
    color: var(--color-brand-subtle-fg);
    font-weight: 700;
  }

  .stage-tile__name {
    font-family: var(--font-display);
    font-size: 15.5px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .stage-tile__topics {
    font-size: 12px;
    line-height: 1.4;
    color: var(--color-text-secondary);
    overflow-wrap: break-word;
  }

  @media (max-width: 640px) {
    .quickjump-card {
      padding: 16px;
      gap: 14px;
    }

    .quickjump-card__top :global(.btn) {
      width: 100%;
    }

    .stage-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .stage-tile {
      padding: 11px 12px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .stage-tile {
      transition: none;
    }

    .stage-tile:hover {
      transform: none;
    }
  }
</style>
