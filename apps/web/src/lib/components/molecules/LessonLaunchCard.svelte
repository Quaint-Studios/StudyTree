<script lang="ts">
  import { resolve } from '$app/paths';
  import {
    BookOpen,
    Brush,
    Compass,
    FlaskConical,
    Lock,
    Pi,
    Play,
    RotateCcw,
  } from '@lucide/svelte';
  import {
    getSafeReviewUrl,
    type CurriculumLesson,
    type SubjectIconKey,
    type SubjectId,
  } from '#lib/domain/curriculum/catalog.ts';
  import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ReviewStatusPill from '#lib/components/atoms/ReviewStatusPill.svelte';
  import { analytics } from '#lib/client/analytics.ts';

  type Props = {
    lesson: CurriculumLesson;
    variant?: 'banner' | 'split' | 'centered';
    icon?: SubjectIconKey;
    href?: string;
    progress?: LessonProgressSummary | null;
    onStart?: (lesson: CurriculumLesson) => void;
    class?: string;
  };

  let {
    lesson,
    variant = 'banner',
    icon,
    href,
    progress = null,
    onStart,
    class: className = '',
  }: Props = $props();

  const SUBJECT_ICONS: Readonly<Record<SubjectId, SubjectIconKey>> = {
    math: 'pi',
    science: 'flask',
    reading: 'book-open',
    languages: 'compass',
    arts: 'brush',
  };

  const isReady = $derived(lesson.status === 'ready');
  const hasProgress = $derived(isReady && progress !== null);
  const progressBadgeLabel = $derived(
    hasProgress && progress ? (progress.status === 'mastered' ? 'Completed' : 'Practiced') : null,
  );
  const actionLabel = $derived(hasProgress ? 'Practice Again' : 'Start Lesson');
  const safeReviewUrl = $derived(getSafeReviewUrl(lesson));
  const resolvedIcon = $derived<SubjectIconKey>(icon ?? SUBJECT_ICONS[lesson.subjectId] ?? 'pi');
  const learnPath = resolve('/learn');
  const courseHref = $derived(lesson.courseHref ?? (isReady ? lesson.overviewHref : null));
  const nextLessonHref = $derived(
    isReady && lesson.overviewHref && lesson.overviewHref !== courseHref
      ? lesson.overviewHref
      : null,
  );
  const nextLessonTitle = $derived(lesson.featuredLessonTitle ?? null);
  const actionHref = $derived(
    href ??
      lesson.practiceHref ??
      (lesson.href && lesson.href !== '/learn' ? lesson.href : `${learnPath}#lesson-${lesson.id}`),
  );
  const iconSize = $derived(variant === 'split' ? 20 : 24);
  const ctaSize = $derived(variant === 'split' ? 'sm' : 'lg');
  const playSize = $derived(variant === 'split' ? 14 : 16);

  function trackLessonLaunch() {
    if (lesson.slug === 'subitizing') {
      analytics.track('Lesson Launched', { lesson: 'subitizing', source: 'learn_banner' });
    }
  }
</script>

{#snippet subjectGlyph()}
  {#if resolvedIcon === 'pi'}
    <Pi size={iconSize} strokeWidth={1.75} aria-hidden="true" />
  {:else if resolvedIcon === 'flask'}
    <FlaskConical size={iconSize} strokeWidth={1.75} aria-hidden="true" />
  {:else if resolvedIcon === 'book-open'}
    <BookOpen size={iconSize} strokeWidth={1.75} aria-hidden="true" />
  {:else if resolvedIcon === 'compass'}
    <Compass size={iconSize} strokeWidth={1.75} aria-hidden="true" />
  {:else}
    <Brush size={iconSize} strokeWidth={1.75} aria-hidden="true" />
  {/if}
{/snippet}

{#snippet lessonTitle()}
  {#if courseHref}
    <a href={resolve(courseHref as '/')} class="launch-title-link">{lesson.title}</a>
  {:else}
    {lesson.title}
  {/if}
{/snippet}

{#snippet actionControl()}
  {#if isReady}
    {#if onStart}
      <Button
        variant="primary"
        size={ctaSize}
        onclick={() => {
          trackLessonLaunch();
          onStart(lesson);
        }}
      >
        {#if hasProgress}
          <RotateCcw size={playSize} strokeWidth={1.75} aria-hidden="true" />
        {:else}
          <Play size={playSize} strokeWidth={1.75} aria-hidden="true" />
        {/if}
        <span>{actionLabel}</span>
      </Button>
    {:else}
      <Button variant="primary" size={ctaSize} href={actionHref} onclick={trackLessonLaunch}>
        {#if hasProgress}
          <RotateCcw size={playSize} strokeWidth={1.75} aria-hidden="true" />
        {:else}
          <Play size={playSize} strokeWidth={1.75} aria-hidden="true" />
        {/if}
        <span>{actionLabel}</span>
      </Button>
    {/if}
  {:else}
    <span class="launch-soon">
      <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
      <span>{lesson.statusLabel}</span>
    </span>
  {/if}
{/snippet}

{#snippet reviewPill()}
  {#if safeReviewUrl}
    <ReviewStatusPill
      href={safeReviewUrl}
      onclick={() => analytics.track('Outbound Link Click', { target: 'curriculum_review' })}
    />
  {/if}
{/snippet}

{#if variant === 'split'}
  <article
    class="launch-split {className}"
    class:launch-split--ready={isReady}
    class:launch-split--upcoming={!isReady}
  >
    <div class="launch-split__head">
      <span
        class="launch-icon launch-icon--split"
        class:launch-icon--muted={!isReady}
        aria-hidden="true"
      >
        {@render subjectGlyph()}
      </span>
      {#if !isReady || safeReviewUrl || progressBadgeLabel}
        <div class="launch-split__badges">
          {#if progressBadgeLabel}
            <Badge tone="brand-soft" size="sm" label={progressBadgeLabel} />
          {/if}
          {#if safeReviewUrl}
            {@render reviewPill()}
          {/if}
          {#if !isReady}
            <Badge tone="neutral" size="sm" label={lesson.statusLabel} />
          {/if}
        </div>
      {/if}
    </div>

    <div class="launch-split__body">
      <h3 class="launch-split__title">{@render lessonTitle()}</h3>
      <p class="launch-split__desc">{lesson.description}</p>
    </div>

    <div class="launch-split__foot">
      <span class="launch-split__meta">{lesson.kicker}</span>
      <div class="launch-split__act">
        {@render actionControl()}
      </div>
    </div>
  </article>
{:else if variant === 'centered'}
  <article
    class="launch-centered {className}"
    class:launch-centered--ready={isReady}
    class:launch-centered--upcoming={!isReady}
  >
    <span class="launch-icon" class:launch-icon--muted={!isReady} aria-hidden="true">
      {@render subjectGlyph()}
    </span>
    <div class="launch-meta">{lesson.meta}</div>
    <div class="launch-head launch-head--centered">
      <h3 class="launch-title">{@render lessonTitle()}</h3>
      {#if progressBadgeLabel}
        <Badge tone="brand-soft" size="sm" label={progressBadgeLabel} />
      {/if}
      {#if !isReady}
        <Badge tone="neutral" size="sm" label={lesson.statusLabel} />
      {/if}
      {#if safeReviewUrl}
        {@render reviewPill()}
      {/if}
    </div>
    <p class="launch-desc launch-desc--centered">{lesson.description}</p>
    <div class="launch-centered__cta">
      {@render actionControl()}
    </div>
  </article>
{:else}
  <article
    class="launch-banner {className}"
    class:launch-banner--ready={isReady}
    class:launch-banner--upcoming={!isReady}
  >
    <div class="launch-banner__left">
      <span class="launch-icon" class:launch-icon--muted={!isReady} aria-hidden="true">
        {@render subjectGlyph()}
      </span>
      <div class="launch-body">
        <div class="launch-meta">{lesson.meta}</div>
        <div class="launch-head">
          <h3 class="launch-title">{@render lessonTitle()}</h3>
          {#if progressBadgeLabel}
            <Badge tone="brand-soft" size="sm" label={progressBadgeLabel} />
          {/if}
          {#if !isReady}
            <Badge tone="neutral" size="sm" label={lesson.statusLabel} />
          {/if}
          {#if safeReviewUrl}
            {@render reviewPill()}
          {/if}
        </div>
        <p class="launch-desc">{lesson.description}</p>
        {#if nextLessonHref && nextLessonTitle}
          <p class="launch-next">
            <span>Next lesson:</span>
            <a href={resolve(nextLessonHref as '/')} class="launch-next__link">
              {nextLessonTitle}
            </a>
          </p>
        {/if}
      </div>
    </div>
    <div class="launch-cta">
      {#if courseHref}
        <Button variant="outline" size="md" href={resolve(courseHref as '/')}>
          <BookOpen size={15} strokeWidth={1.9} aria-hidden="true" />
          <span>View Course</span>
        </Button>
      {/if}
      {@render actionControl()}
    </div>
  </article>
{/if}

<style>
  .launch-banner {
    background-color: var(--color-surface);
    border: 1px solid var(--color-brand-focus-border);
    border-radius: var(--radius-lg);
    padding: 24px 26px;
    box-shadow: var(--shadow-sm);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 22px;
    flex-wrap: wrap;
  }

  .launch-banner--upcoming {
    background-color: var(--color-surface-subtle);
    border-color: var(--color-border);
    box-shadow: none;
  }

  .launch-banner__left {
    display: flex;
    align-items: flex-start;
    gap: 16px;
    flex: 1 1 340px;
    min-width: 0;
  }

  .launch-icon {
    width: 48px;
    height: 48px;
    border-radius: var(--radius-md);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .launch-icon--split {
    width: 40px;
    height: 40px;
    border-radius: var(--radius-sm);
  }

  .launch-icon--muted {
    background-color: var(--color-surface);
    border-color: var(--color-border);
    color: var(--color-text-muted);
  }

  .launch-body {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .launch-meta {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .launch-head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .launch-head--centered {
    justify-content: center;
  }

  .launch-title {
    font-family: var(--font-display);
    font-size: 23px;
    font-weight: 700;
    line-height: 1.2;
    letter-spacing: -0.02em;
    color: var(--color-text);
  }

  .launch-title-link {
    color: inherit;
    text-decoration: none;
    transition: color var(--transition-fast);
  }

  .launch-title-link:hover {
    color: var(--color-brand-subtle-fg);
  }

  .launch-title-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .launch-desc {
    font-size: 14.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 54ch;
  }

  .launch-next {
    margin-top: 2px;
    font-size: 13px;
    line-height: 1.45;
    color: var(--color-text-muted);
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .launch-next__link {
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
    transition: color var(--transition-fast);
  }

  .launch-next__link:hover {
    color: var(--color-text);
  }

  .launch-next__link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .launch-desc--centered {
    max-width: 50ch;
  }

  .launch-cta {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    flex-shrink: 0;
  }

  .launch-soon {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-text-muted);
    white-space: nowrap;
  }

  /* Split catalog card variant with CSS subgrid alignment across rows */
  .launch-split {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
    display: grid;
    grid-row: span 3;
    grid-template-rows: subgrid;
    min-width: 0;
  }

  .launch-split--ready {
    border-color: var(--color-brand-focus-border);
    box-shadow: var(--shadow-sm);
  }

  .launch-split--upcoming {
    background-color: var(--color-surface-subtle);
    border-color: var(--color-border-subtle);
  }

  .launch-split__head {
    padding: 20px 20px 0;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .launch-split__badges {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    gap: 6px;
    flex-wrap: wrap;
  }

  .launch-split__body {
    padding: 14px 20px 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .launch-split__title {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .launch-split--upcoming .launch-split__title {
    color: var(--color-text-secondary);
  }

  .launch-split__desc {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .launch-split--upcoming .launch-split__desc {
    color: var(--color-text-muted);
  }

  .launch-split__foot {
    min-height: 58px;
    padding: 10px 20px;
    border-top: 1px solid var(--color-border-subtle);
    background-color: var(--color-surface-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .launch-split__meta {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
    white-space: nowrap;
  }

  .launch-split__act {
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
  }

  /* Centered focus variant */
  .launch-centered {
    width: 100%;
    max-width: 640px;
    margin: 0 auto;
    background-color: var(--color-surface);
    border: 1px solid var(--color-brand-focus-border);
    border-radius: var(--radius-lg);
    padding: 32px 28px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 12px;
  }

  .launch-centered--upcoming {
    background-color: var(--color-surface-subtle);
    border-color: var(--color-border);
    box-shadow: none;
  }

  .launch-centered__cta {
    margin-top: 4px;
    display: inline-flex;
    justify-content: center;
  }

  @media (max-width: 640px) {
    .launch-banner {
      flex-direction: column;
      align-items: stretch;
      padding: 20px;
      gap: 16px;
    }

    .launch-banner__left {
      flex: 1 1 auto;
      flex-direction: column;
      gap: 12px;
    }

    .launch-cta {
      width: 100%;
    }

    .launch-cta :global(.btn) {
      width: 100%;
    }

    .launch-centered {
      padding: 24px 20px;
    }

    .launch-centered__cta {
      width: 100%;
    }

    .launch-centered__cta :global(.btn) {
      width: 100%;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .launch-title-link,
    .launch-next__link {
      transition: none;
    }
  }
</style>
