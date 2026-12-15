<script lang="ts">
  import { resolve } from '$app/paths';
  import { Check, Lock, Play, RotateCcw } from '@lucide/svelte';
  import {
    getExternalLinkRel,
    getSafeReviewUrl,
    type CurriculumLesson,
  } from '#lib/domain/curriculum/catalog.ts';
  import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import { analytics } from '#lib/client/analytics.ts';

  type Props = {
    steps: readonly CurriculumLesson[];
    progressByLessonId?: Readonly<Record<string, LessonProgressSummary>>;
    onStart?: (lesson: CurriculumLesson) => void;
    class?: string;
  };

  let { steps, progressByLessonId = {}, onStart, class: className = '' }: Props = $props();

  const learnPath = resolve('/learn');

  function resolveStepHref(step: CurriculumLesson): string {
    if (step.href && step.href !== '/learn') {
      return step.href;
    }
    return `${learnPath}#lesson-${step.id}`;
  }

  function trackLessonLaunch(step: CurriculumLesson) {
    if (step.slug === 'subitizing') {
      analytics.track('Lesson Launched', { lesson: 'subitizing', source: 'learn_track' });
    }
  }
</script>

<div class="track-card {className}">
  <ol class="track-ol">
    {#each steps as step (step.id)}
      {@const isReady = step.status === 'ready'}
      {@const safeReviewUrl = getSafeReviewUrl(step)}
      {@const progress =
        isReady && Object.hasOwn(progressByLessonId, step.id)
          ? (progressByLessonId[step.id] ?? null)
          : null}
      {@const isMastered = progress?.status === 'mastered'}
      {@const progressBadgeLabel = progress ? (isMastered ? 'Completed' : 'Practiced') : null}
      {@const actionLabel = progress ? 'Practice Again' : 'Start Lesson'}
      <li
        id="lesson-{step.id}"
        class="track-item"
        class:track-item--ready={isReady}
        class:track-item--completed={isMastered}
      >
        <div class="track-node-wrap">
          <span class="track-node" aria-hidden="true">
            {#if isMastered}
              <Check size={16} strokeWidth={2.25} />
            {:else}
              {step.num}
            {/if}
          </span>
        </div>
        <div class="track-content">
          <div class="track-copy">
            <span class="track-kicker">{step.kicker}</span>
            <span class="track-name">{step.title}</span>
          </div>
          <div class="track-right">
            {#if progressBadgeLabel || safeReviewUrl}
              <div class="track-pills">
                {#if progressBadgeLabel}
                  <Badge tone="brand-soft" size="sm" label={progressBadgeLabel} />
                {/if}
                {#if safeReviewUrl}
                  <!-- eslint-disable svelte/no-navigation-without-resolve -->
                  <a
                    href={safeReviewUrl}
                    target="_blank"
                    rel={getExternalLinkRel(safeReviewUrl)}
                    class="review-pill"
                    aria-label="Lesson curriculum note is in review on GitHub"
                    onclick={() =>
                      analytics.track('Outbound Link Click', { target: 'curriculum_review' })}
                  >
                    <!-- eslint-enable svelte/no-navigation-without-resolve -->
                    <span class="review-pill__dot" aria-hidden="true"></span>
                    <span>In Review</span>
                  </a>
                {/if}
              </div>
            {/if}
            {#if isReady}
              {#if onStart}
                <Button
                  variant="primary"
                  size="sm"
                  onclick={() => {
                    trackLessonLaunch(step);
                    onStart(step);
                  }}
                >
                  {#if progress}
                    <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                  {:else}
                    <Play size={14} strokeWidth={1.75} aria-hidden="true" />
                  {/if}
                  <span>{actionLabel}</span>
                </Button>
              {:else}
                <Button
                  variant="primary"
                  size="sm"
                  href={resolveStepHref(step)}
                  onclick={() => trackLessonLaunch(step)}
                >
                  {#if progress}
                    <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                  {:else}
                    <Play size={14} strokeWidth={1.75} aria-hidden="true" />
                  {/if}
                  <span>{actionLabel}</span>
                </Button>
              {/if}
            {:else}
              <Badge tone="neutral" size="sm" label={step.statusLabel} />
              <span class="track-lock" aria-label="Locked">
                <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
              </span>
            {/if}
          </div>
        </div>
      </li>
    {/each}
  </ol>
</div>

<style>
  .track-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  .track-ol {
    list-style: none;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-auto-rows: 1fr;
  }

  .track-item {
    position: relative;
    padding: 18px 22px;
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr);
    gap: 14px;
    align-items: center;
    scroll-margin-top: 84px;
  }

  .track-item + .track-item {
    border-top: 1px solid var(--color-border-subtle);
  }

  /* Stretches full row height so vertical connectors never break when mobile actions wrap. */
  .track-node-wrap {
    position: relative;
    width: 34px;
    align-self: stretch;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .track-node-wrap::before,
  .track-node-wrap::after {
    content: '';
    position: absolute;
    left: 50%;
    width: 2px;
    transform: translateX(-50%);
    background-color: var(--color-border);
    z-index: 0;
  }

  .track-node-wrap::before {
    top: -18px;
    bottom: calc(50% + 18px);
  }

  .track-node-wrap::after {
    top: calc(50% + 18px);
    bottom: -18px;
  }

  .track-item:first-child .track-node-wrap::before {
    display: none;
  }

  .track-item:last-child .track-node-wrap::after {
    display: none;
  }

  .track-item--ready .track-node-wrap::after {
    background-color: var(--color-brand-subtle-border);
  }

  .track-item--completed .track-node-wrap::after {
    background-color: var(--color-brand-focus-border);
  }

  .track-node {
    position: relative;
    z-index: 1;
    width: 34px;
    height: 34px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1.5px solid var(--color-border);
    color: var(--color-text-muted);
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    font-variant-numeric: tabular-nums;
  }

  .track-item--ready .track-node {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .track-item--completed .track-node {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-focus-border);
    color: var(--color-brand-subtle-fg);
  }

  .track-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    min-width: 0;
  }

  .track-copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .track-kicker {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .track-item--ready .track-kicker {
    color: var(--color-brand-subtle-fg);
  }

  .track-name {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.25;
    color: var(--color-text-secondary);
  }

  .track-item--ready .track-name {
    color: var(--color-text);
  }

  .track-right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 8px 10px;
    flex-shrink: 0;
  }

  .track-pills {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .review-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 24px;
    padding: 0 9px;
    border-radius: var(--radius-full);
    font-family: var(--font-sans);
    font-size: 11px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    text-decoration: none;
    background-color: var(--color-warning-subtle);
    border: 1px solid var(--color-warning-border);
    color: var(--color-warning-fg);
    transition: filter 140ms ease;
  }

  .review-pill:hover {
    filter: brightness(0.95);
  }

  .review-pill:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .review-pill__dot {
    width: 6px;
    height: 6px;
    border-radius: var(--radius-full);
    background-color: var(--color-warning-dot);
    flex-shrink: 0;
  }

  .track-lock {
    color: var(--color-text-muted);
    display: inline-flex;
    align-items: center;
  }

  @media (max-width: 640px) {
    .track-item {
      padding: 16px;
      gap: 12px;
    }

    .track-node-wrap::before {
      top: -16px;
    }

    .track-node-wrap::after {
      bottom: -16px;
    }

    .track-content {
      flex-direction: column;
      align-items: stretch;
      gap: 10px;
    }

    .track-right {
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px 10px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .review-pill {
      transition: none;
    }
  }
</style>
