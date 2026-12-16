<script lang="ts">
  import type { Path } from '$app/types';
  import { resolve } from '$app/paths';
  import { ArrowLeft, ArrowRight, ChevronDown, Play, RotateCcw } from '@lucide/svelte';
  import {
    getExternalLinkRel,
    getPrerequisiteBridgeNote,
    getSafeReviewUrl,
    MATH_CURRICULUM_LESSONS,
    SUBITIZING_OVERVIEW_CONTENT,
  } from '#lib/domain/curriculum/catalog.ts';
  import { getDirectDependents } from '#lib/domain/curriculum/dag.ts';
  import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import { buildSubitizingJsonLd } from '#lib/domain/seo/structured-data.ts';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import type { PageData } from './$types';

  type Props = {
    data: PageData;
  };

  let { data }: Props = $props();

  const subitizingJsonLd = buildSubitizingJsonLd();
  const subitizingLesson =
    MATH_CURRICULUM_LESSONS.find((lesson) => lesson.id === SUBITIZING_DEFAULT_SPEC.id) ??
    MATH_CURRICULUM_LESSONS[0];
  const safeReviewUrl = getSafeReviewUrl(subitizingLesson);
  const directDependents = getDirectDependents(MATH_CURRICULUM_LESSONS, SUBITIZING_DEFAULT_SPEC.id);

  const lessonProgress = $derived(data.lessonProgress ?? null);
  const hasProgress = $derived(lessonProgress !== null);
  const progressBadgeLabel = $derived(
    lessonProgress ? (lessonProgress.status === 'mastered' ? 'Completed' : 'Practiced') : null,
  );
  const actionLabel = $derived(hasProgress ? 'Practice Again' : 'Start Lesson');
</script>

<SeoHead
  title={SUBITIZING_OVERVIEW_CONTENT.seoTitle}
  description={SUBITIZING_OVERVIEW_CONTENT.seoDescription}
  path="/learn/math/subitizing"
  robots="index, follow"
  image={OG_IMAGES.subitizing}
  jsonLd={subitizingJsonLd}
/>

<article class="guide-page" aria-labelledby="subitizing-overview-title">
  <nav class="crumbs" aria-label="Breadcrumb">
    <a href={resolve('/learn')}>Learn</a>
    <span aria-hidden="true">/</span>
    <a href={resolve('/learn/math')}>Mathematics</a>
    <span aria-hidden="true">/</span>
    <span class="crumbs__current" aria-current="page">{subitizingLesson.title}</span>
  </nav>

  <header class="guide-hero">
    <div class="guide-hero__top">
      <span class="guide-hero__meta">
        Stage {subitizingLesson.stageNumber} &middot; Lesson {subitizingLesson.num} &middot; Mathematics
      </span>
      <div class="guide-hero__badges">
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
          >
            <!-- eslint-enable svelte/no-navigation-without-resolve -->
            <span class="review-pill__dot" aria-hidden="true"></span>
            <span>In Review</span>
          </a>
        {/if}
      </div>
    </div>

    <h1 id="subitizing-overview-title" class="guide-hero__title">{subitizingLesson.title}</h1>
    <p class="guide-hero__excerpt">{SUBITIZING_OVERVIEW_CONTENT.excerpt}</p>

    <div class="guide-hero__facts">
      {#each SUBITIZING_OVERVIEW_CONTENT.facts as fact (fact.label)}
        <span><strong>{fact.label}:</strong> {fact.value}</span>
      {/each}
    </div>

    <div class="guide-hero__actions">
      <Button variant="primary" size="lg" href={resolve('/learn/math/subitizing/practice')}>
        {#if hasProgress}
          <RotateCcw size={16} strokeWidth={1.85} aria-hidden="true" />
        {:else}
          <Play size={16} strokeWidth={1.85} aria-hidden="true" />
        {/if}
        <span>{actionLabel}</span>
      </Button>
      <Button variant="outline" size="md" href={resolve('/learn/math')}>
        <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
        <span>Back to Mathematics</span>
      </Button>
    </div>
  </header>

  <section class="guide-card" aria-labelledby="expect-heading">
    <div class="guide-card__head">
      <h2 class="guide-card__title" id="expect-heading">
        {SUBITIZING_OVERVIEW_CONTENT.roundGroupsHeading}
      </h2>
    </div>
    <ol class="round-list">
      {#each SUBITIZING_OVERVIEW_CONTENT.roundGroups as group (group.tag)}
        <li class="round-row">
          <span class="round-row__tag">{group.tag}</span>
          <div>
            <div class="round-row__title">{group.title}</div>
            <p class="round-row__desc">{group.description}</p>
          </div>
        </li>
      {/each}
    </ol>
  </section>

  <section class="guide-card" aria-labelledby="parent-heading">
    <div class="guide-card__head">
      <h2 class="guide-card__title" id="parent-heading">
        {SUBITIZING_OVERVIEW_CONTENT.parentGuideHeading}
      </h2>
    </div>
    <div class="guide-card__body">
      {#each SUBITIZING_OVERVIEW_CONTENT.parentGuideParagraphs as paragraph (paragraph)}
        <p class="guide-prose">{paragraph}</p>
      {/each}
    </div>
  </section>

  <section class="guide-card" aria-labelledby="fits-heading">
    <div class="guide-card__head">
      <h2 class="guide-card__title" id="fits-heading">
        {SUBITIZING_OVERVIEW_CONTENT.curriculumFitHeading}
      </h2>
    </div>

    <ol class="fits-list">
      <li class="fits-row">
        <span class="fits-row__label">Before this</span>
        <div class="fits-row__content">
          <p class="fits-row__note">
            <strong>{SUBITIZING_OVERVIEW_CONTENT.curriculumFitNoPrereqsLead}</strong>
            {SUBITIZING_OVERVIEW_CONTENT.curriculumFitNoPrereqsBody}
          </p>
        </div>
      </li>

      <li class="fits-row">
        <span class="fits-row__label">Builds toward</span>
        <div class="fits-row__content">
          <ul class="fits-sublist">
            {#each directDependents as unit (unit.id)}
              {@const bridgeNote =
                getPrerequisiteBridgeNote(unit, SUBITIZING_DEFAULT_SPEC.id) ?? unit.description}
              <li class="fits-subitem">
                <div class="fits-subitem__left">
                  {#if unit.status === 'ready' && unit.overviewHref}
                    <a
                      href={resolve(unit.overviewHref as Path)}
                      class="fits-subitem__title fits-subitem__title--link"
                    >
                      {unit.num}. {unit.title}
                    </a>
                  {:else}
                    <span class="fits-subitem__title">{unit.num}. {unit.title}</span>
                  {/if}
                  <span class="fits-subitem__why">{bridgeNote}</span>
                </div>
                <span class="fits-subitem__meta">
                  Stage {unit.stageNumber} &middot; {unit.status === 'ready' ? 'Live' : 'Planned'}
                </span>
              </li>
            {/each}
          </ul>
        </div>
      </li>
    </ol>

    <div class="guide-card__foot">
      <span>{SUBITIZING_OVERVIEW_CONTENT.curriculumFitFooter}</span>
      <Button variant="outline" size="sm" href={resolve('/learn/math')}>
        <span>View all Math stages</span>
        <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
      </Button>
    </div>
  </section>

  <section class="guide-card" aria-labelledby="faq-heading">
    <div class="guide-card__head">
      <h2 class="guide-card__title" id="faq-heading">
        {SUBITIZING_OVERVIEW_CONTENT.faqHeading}
      </h2>
    </div>
    <div class="faq-list">
      {#each SUBITIZING_OVERVIEW_CONTENT.faqs as faq, index (faq.id)}
        <details class="faq-item" open={index === 0}>
          <summary>
            <span>{faq.question}</span>
            <span class="faq-item__chev" aria-hidden="true">
              <ChevronDown size={15} strokeWidth={2.1} />
            </span>
          </summary>
          <p class="faq-item__ans">{faq.answer}</p>
        </details>
      {/each}
    </div>
  </section>

  <section class="guide-foot-cta" aria-label="Start practicing Subitizing">
    <div>
      <div class="guide-foot-cta__title">{SUBITIZING_OVERVIEW_CONTENT.ctaTitle}</div>
      <div class="guide-foot-cta__sub">{SUBITIZING_OVERVIEW_CONTENT.ctaSubtitle}</div>
    </div>
    <Button variant="primary" size="lg" href={resolve('/learn/math/subitizing/practice')}>
      {#if hasProgress}
        <RotateCcw size={16} strokeWidth={1.85} aria-hidden="true" />
      {:else}
        <Play size={16} strokeWidth={1.85} aria-hidden="true" />
      {/if}
      <span>{actionLabel}</span>
    </Button>
  </section>
</article>

<style>
  .guide-page {
    width: 100%;
    max-width: 780px;
    margin: 0 auto;
    padding: 4px 0 32px;
    display: flex;
    flex-direction: column;
    gap: 24px;
    min-width: 0;
  }

  .crumbs {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 500;
    color: var(--color-text-muted);
    flex-wrap: wrap;
  }

  .crumbs a {
    color: var(--color-text-secondary);
    text-decoration: none;
    transition: color 140ms ease;
  }

  .crumbs a:hover {
    color: var(--color-text);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .crumbs a:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .crumbs__current {
    color: var(--color-text);
    font-weight: 600;
  }

  .guide-hero {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 28px 30px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 15px;
  }

  .guide-hero__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .guide-hero__meta {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
  }

  .guide-hero__badges {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .guide-hero__title {
    font-family: var(--font-display);
    font-size: 36px;
    font-weight: 700;
    line-height: 1.12;
    letter-spacing: -0.03em;
    color: var(--color-text);
  }

  .guide-hero__excerpt {
    font-size: 16px;
    line-height: 1.65;
    color: var(--color-text-secondary);
  }

  .guide-hero__facts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    padding-top: 2px;
    font-size: 13.5px;
    color: var(--color-text-muted);
  }

  .guide-hero__facts strong {
    color: var(--color-text);
    font-weight: 600;
  }

  .guide-hero__actions {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    padding-top: 6px;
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

  .guide-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  .guide-card__head {
    padding: 18px 24px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .guide-card__title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .guide-card__body {
    padding: 20px 24px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .guide-card__foot {
    padding: 14px 24px;
    border-top: 1px solid var(--color-border-subtle);
    background-color: var(--color-surface-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    font-size: 13px;
    color: var(--color-text-muted);
  }

  .guide-prose {
    font-size: 15px;
    line-height: 1.68;
    color: var(--color-text-secondary);
  }

  .round-list {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .round-row {
    padding: 16px 24px;
    border-top: 1px solid var(--color-border-subtle);
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    gap: 16px;
    align-items: baseline;
  }

  .round-row:first-child {
    border-top: none;
  }

  .round-row__tag {
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    color: var(--color-brand-subtle-fg);
  }

  .round-row__title {
    font-family: var(--font-display);
    font-size: 15.5px;
    font-weight: 600;
    color: var(--color-text);
    margin-bottom: 3px;
  }

  .round-row__desc {
    font-size: 14px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .fits-list {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .fits-row {
    padding: 16px 24px;
    border-top: 1px solid var(--color-border-subtle);
    display: grid;
    grid-template-columns: 116px minmax(0, 1fr);
    gap: 16px;
    align-items: baseline;
  }

  .fits-row:first-child {
    border-top: none;
  }

  .fits-row__label {
    font-family: var(--font-display);
    font-size: 13px;
    font-weight: 700;
    color: var(--color-text-muted);
  }

  .fits-row__content {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }

  .fits-row__note {
    font-size: 14px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .fits-row__note strong {
    color: var(--color-text);
    font-weight: 600;
  }

  .fits-sublist {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .fits-subitem {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    flex-wrap: wrap;
  }

  .fits-subitem__left {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .fits-subitem__title {
    font-family: var(--font-display);
    font-size: 14.5px;
    font-weight: 600;
    color: var(--color-text);
    text-decoration: none;
  }

  .fits-subitem__title--link:hover {
    color: var(--color-brand-subtle-fg);
  }

  .fits-subitem__why {
    font-size: 13px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  .fits-subitem__meta {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
    white-space: nowrap;
  }

  .faq-list {
    display: flex;
    flex-direction: column;
  }

  .faq-item {
    border-top: 1px solid var(--color-border-subtle);
  }

  .faq-item:first-child {
    border-top: none;
  }

  .faq-item summary {
    list-style: none;
    padding: 16px 24px;
    font-size: 15px;
    font-weight: 600;
    color: var(--color-text);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }

  .faq-item summary::-webkit-details-marker {
    display: none;
  }

  .faq-item summary:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
  }

  .faq-item__chev {
    display: inline-flex;
    align-items: center;
    color: var(--color-text-muted);
    transition: transform 160ms ease;
    flex-shrink: 0;
  }

  .faq-item[open] .faq-item__chev {
    transform: rotate(180deg);
  }

  .faq-item__ans {
    padding: 0 24px 18px;
    font-size: 14.5px;
    line-height: 1.62;
    color: var(--color-text-secondary);
  }

  .guide-foot-cta {
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    border-radius: var(--radius-lg);
    padding: 22px 26px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .guide-foot-cta__title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    color: var(--color-text);
  }

  .guide-foot-cta__sub {
    font-size: 14px;
    color: var(--color-text-secondary);
    margin-top: 2px;
  }

  @media (max-width: 640px) {
    .guide-page {
      padding: 0 0 24px;
      gap: 20px;
    }

    .guide-hero {
      padding: 22px 18px;
    }

    .guide-hero__title {
      font-size: 30px;
    }

    .guide-hero__actions :global(.btn),
    .guide-foot-cta :global(.btn) {
      width: 100%;
    }

    .guide-card__head,
    .guide-card__body,
    .guide-card__foot,
    .round-row,
    .fits-row,
    .faq-item summary,
    .faq-item__ans {
      padding-left: 18px;
      padding-right: 18px;
    }

    .round-row,
    .fits-row {
      grid-template-columns: minmax(0, 1fr);
      gap: 6px;
    }

    .guide-foot-cta {
      padding: 20px 18px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .crumbs a,
    .review-pill,
    .faq-item__chev {
      transition: none;
    }
  }
</style>
