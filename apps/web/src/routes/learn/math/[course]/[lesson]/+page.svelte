<script lang="ts">
  import { resolve } from '$app/paths';
  import { ArrowLeft, Play, RotateCcw } from '@lucide/svelte';
  import { analytics } from '#lib/client/analytics.ts';
  import { readGuestProgress } from '#lib/client/guest-progress.ts';
  import { getSafeReviewUrl } from '#lib/domain/curriculum/catalog.ts';
  import {
    getDirectMathCourseDependents,
    getDirectMathCoursePrerequisites,
    getMathLessonHref,
    getMathStageDefinition,
  } from '#lib/domain/curriculum/math-courses.ts';
  import { getAdjacentMathLessons } from '#lib/domain/curriculum/sequence.ts';
  import { toGuestProgressSummaryMap } from '#lib/domain/progress/guest.ts';
  import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
  import { resolveOgImageByKey } from '#lib/domain/seo/metadata.ts';
  import { buildMathLessonJsonLd } from '#lib/domain/seo/structured-data.ts';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Breadcrumb from '#lib/components/atoms/Breadcrumb.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ReviewStatusPill from '#lib/components/atoms/ReviewStatusPill.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import CurriculumFitCard from '#lib/components/molecules/CurriculumFitCard.svelte';
  import FaqCard from '#lib/components/molecules/FaqCard.svelte';
  import GuideHeroCard from '#lib/components/molecules/GuideHeroCard.svelte';
  import SequencePager from '#lib/components/molecules/SequencePager.svelte';
  import type { PageData } from './$types';

  type Props = {
    data: Omit<PageData, 'renderedMath'> & Partial<Pick<PageData, 'renderedMath'>>;
  };

  let { data }: Props = $props();

  const manifest = $derived(data.manifest);
  const renderedMath = $derived(data.renderedMath ?? null);
  const course = $derived(manifest.course);
  const unit = $derived(data.unit);
  const lesson = $derived(data.lesson);
  const stage = $derived(getMathStageDefinition(course.stageNumber));
  const overviewContent = $derived(lesson.overviewContent ?? null);
  const courseHref = $derived(manifest.courseHref);
  const lessonHref = $derived(lesson.overviewHref ?? getMathLessonHref(course.slug, lesson.slug));
  const practiceHref = $derived(lesson.status === 'ready' ? lesson.practiceHref : null);
  const safeReviewUrl = $derived(getSafeReviewUrl(lesson));
  const directPrerequisites = $derived(getDirectMathCoursePrerequisites(course.id));
  const directDependents = $derived(getDirectMathCourseDependents(course.id));
  const adjacentLessons = $derived(getAdjacentMathLessons(manifest, lesson.slug));

  let guestProgressById = $state<Record<string, LessonProgressSummary> | null>(null);

  $effect(() => {
    if (!data.user) {
      const store = readGuestProgress();
      guestProgressById = store ? toGuestProgressSummaryMap(store) : null;
    } else {
      guestProgressById = null;
    }
  });

  const lessonProgress = $derived.by(() => {
    if (data.user) {
      return data.lessonProgress ?? null;
    }
    if (guestProgressById && Object.hasOwn(guestProgressById, lesson.progressLessonId)) {
      return guestProgressById[lesson.progressLessonId] ?? null;
    }
    return data.lessonProgress ?? null;
  });
  const hasProgress = $derived(lessonProgress !== null);
  const progressBadgeLabel = $derived(
    lessonProgress ? (lessonProgress.status === 'mastered' ? 'Completed' : 'Practiced') : null,
  );
  const actionLabel = $derived(hasProgress ? 'Practice Again' : 'Start Lesson');

  const isIndexableLesson = $derived(lesson.status === 'ready');
  const effectiveOgImageKey = $derived(lesson.ogImageKey ?? manifest.ogImageKey);
  const seoDescription = $derived(
    renderedMath?.seoDescription ?? overviewContent?.seoDescription ?? lesson.description,
  );
  const seoTeaches = $derived(renderedMath?.seoTeaches ?? lesson.teaches);
  const seoFaqs = $derived(renderedMath?.seoFaqs ?? overviewContent?.faqs);
  const lessonFaqItems = $derived(
    (overviewContent?.faqs ?? []).map((faq, index) => ({
      ...faq,
      answerHtml: renderedMath?.faqAnswersHtml[index],
    })),
  );

  const lessonJsonLd = $derived(
    isIndexableLesson
      ? buildMathLessonJsonLd({
          courseSlug: course.slug,
          courseTitle: course.title,
          lessonSlug: lesson.slug,
          title: lesson.title,
          description: seoDescription,
          educationalLevel: lesson.educationalLevel ?? manifest.educationalLevel,
          typicalAgeRange: manifest.typicalAgeRange,
          timeRequired: lesson.timeRequired,
          ogImageKey: effectiveOgImageKey,
          teaches: seoTeaches,
          prerequisiteTitles: directPrerequisites.map((prereq) => prereq.title),
          faqs: seoFaqs,
        })
      : undefined,
  );
</script>

<SeoHead
  title={overviewContent?.seoTitle ?? `${lesson.title} (${course.title}) | StudyTree`}
  description={seoDescription}
  path={lessonHref}
  robots={isIndexableLesson ? 'index, follow' : 'noindex, follow'}
  image={resolveOgImageByKey(effectiveOgImageKey)}
  jsonLd={lessonJsonLd}
/>

<article class="guide-page" aria-labelledby="lesson-overview-title">
  <Breadcrumb
    items={[
      { label: 'Learn', href: '/learn' },
      { label: 'Mathematics', href: '/learn/math' },
      { label: course.title, href: courseHref },
      { label: lesson.title },
    ]}
  />

  <GuideHeroCard
    titleId="lesson-overview-title"
    title={lesson.title}
    excerpt={overviewContent?.excerpt ?? lesson.description}
    excerptHtml={renderedMath?.excerptHtml}
    facts={overviewContent?.facts ?? []}
  >
    {#snippet meta()}
      Stage {course.stageNumber} &middot; Unit {unit.unitNumber} &middot; Lesson {lesson.lessonNumber}
      &middot; {course.title}
    {/snippet}

    {#snippet badges()}
      {#if progressBadgeLabel}
        <Badge tone="brand-soft" size="sm" label={progressBadgeLabel} />
      {/if}
      {#if safeReviewUrl}
        <ReviewStatusPill
          href={safeReviewUrl}
          onclick={() => analytics.track('Outbound Link Click', { target: 'curriculum_review' })}
        />
      {:else if lesson.status !== 'ready'}
        <Badge tone="neutral" size="sm" label="Planned" />
      {/if}
    {/snippet}

    {#snippet actions()}
      {#if practiceHref}
        <Button variant="primary" size="lg" href={resolve(practiceHref as '/')}>
          {#if hasProgress}
            <RotateCcw size={16} strokeWidth={1.85} aria-hidden="true" />
          {:else}
            <Play size={16} strokeWidth={1.85} aria-hidden="true" />
          {/if}
          <span>{actionLabel}</span>
        </Button>
      {/if}
      <Button variant="outline" size="md" href={resolve(courseHref as '/')}>
        <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
        <span>Back to {course.title}</span>
      </Button>
    {/snippet}
  </GuideHeroCard>

  {#if adjacentLessons}
    <SequencePager
      prev={adjacentLessons.prev}
      next={adjacentLessons.next}
      prevLabel="Previous lesson"
      nextLabel="Next lesson"
      ariaLabel="Lesson navigation (top)"
      compact
    />
  {/if}

  {#if overviewContent && overviewContent.roundGroups.length > 0}
    <section class="guide-card" aria-labelledby="expect-heading">
      <div class="guide-card__head">
        <h2 class="guide-card__title" id="expect-heading">
          {overviewContent.roundGroupsHeading}
        </h2>
      </div>
      <ol class="round-list">
        {#each overviewContent.roundGroups as group, index (group.tag)}
          {@const groupDescriptionHtml = renderedMath?.roundGroupDescriptionsHtml[index]}
          <li class="round-row">
            <span class="round-row__tag">{group.tag}</span>
            <div>
              <div class="round-row__title">{group.title}</div>
              <p class="round-row__desc">
                {#if groupDescriptionHtml !== undefined}
                  <!-- Pre-rendered server-escaped KaTeX HTML produced by the hardened math renderer. -->
                  <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                  {@html groupDescriptionHtml}
                {:else}
                  {group.description}
                {/if}
              </p>
            </div>
          </li>
        {/each}
      </ol>
    </section>
  {/if}

  {#if overviewContent && overviewContent.parentGuideParagraphs.length > 0}
    <section class="guide-card" aria-labelledby="parent-heading">
      <div class="guide-card__head">
        <h2 class="guide-card__title" id="parent-heading">
          {overviewContent.parentGuideHeading}
        </h2>
      </div>
      <div class="guide-card__body">
        {#each overviewContent.parentGuideParagraphs as paragraph, index (paragraph)}
          {@const paragraphHtml = renderedMath?.parentGuideParagraphsHtml[index]}
          <p class="guide-prose">
            {#if paragraphHtml !== undefined}
              <!-- Pre-rendered server-escaped KaTeX HTML produced by the hardened math renderer. -->
              <!-- eslint-disable-next-line svelte/no-at-html-tags -->
              {@html paragraphHtml}
            {:else}
              {paragraph}
            {/if}
          </p>
        {/each}
      </div>
    </section>
  {/if}

  <CurriculumFitCard
    heading={overviewContent?.curriculumFitHeading ?? 'Where this fits in Mathematics'}
    courseTitle={course.title}
    stageNumber={course.stageNumber}
    prerequisites={directPrerequisites}
    dependents={directDependents}
    noPrereqsLead={overviewContent?.curriculumFitNoPrereqsLead ?? 'No prerequisites.'}
    noPrereqsBody={overviewContent?.curriculumFitNoPrereqsBody}
    bridgeNotes={manifest.prerequisiteBridgeNotes}
    footerText={overviewContent?.curriculumFitFooter ?? `Part of ${stage.title} in Mathematics`}
  />

  {#if overviewContent && overviewContent.faqs.length > 0}
    <section class="guide-card" aria-labelledby="faq-heading">
      <div class="guide-card__head">
        <h2 class="guide-card__title" id="faq-heading">
          {overviewContent.faqHeading}
        </h2>
      </div>
      <FaqCard
        items={lessonFaqItems}
        mode="multiple"
        variant="embedded"
        defaultOpenId={lessonFaqItems[0]?.id ?? null}
      />
    </section>
  {/if}

  {#if practiceHref}
    <section class="guide-foot-cta" aria-label={`Start practicing ${lesson.title}`}>
      <div>
        <div class="guide-foot-cta__title">
          {overviewContent?.ctaTitle ?? `Ready to try ${lesson.title}?`}
        </div>
        <div class="guide-foot-cta__sub">{overviewContent?.ctaSubtitle ?? lesson.subtitle}</div>
      </div>
      <Button variant="primary" size="lg" href={resolve(practiceHref as '/')}>
        {#if hasProgress}
          <RotateCcw size={16} strokeWidth={1.85} aria-hidden="true" />
        {:else}
          <Play size={16} strokeWidth={1.85} aria-hidden="true" />
        {/if}
        <span>{actionLabel}</span>
      </Button>
    </section>
  {/if}

  {#if adjacentLessons}
    <SequencePager
      prev={adjacentLessons.prev}
      next={adjacentLessons.next}
      prevLabel="Previous lesson"
      nextLabel="Next lesson"
      ariaLabel="Lesson navigation"
    />
  {/if}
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

    .guide-foot-cta :global(.btn) {
      width: 100%;
    }

    .guide-card__head,
    .guide-card__body,
    .round-row {
      padding-left: 18px;
      padding-right: 18px;
    }

    .round-row {
      grid-template-columns: minmax(0, 1fr);
      gap: 6px;
    }

    .guide-foot-cta {
      padding: 20px 18px;
    }
  }
</style>
