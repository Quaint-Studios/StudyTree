<script lang="ts">
  import { resolve } from '$app/paths';
  import { ArrowLeft, ArrowRight, Play, RotateCcw } from '@lucide/svelte';
  import { analytics } from '#lib/client/analytics.ts';
  import { readGuestProgress } from '#lib/client/guest-progress.ts';
  import { getSafeReviewUrl } from '#lib/domain/curriculum/catalog.ts';
  import {
    getDirectMathCourseDependents,
    getDirectMathCoursePrerequisites,
    getMathStageDefinition,
  } from '#lib/domain/curriculum/math-courses.ts';
  import type { CurriculumLessonDetail } from '#lib/domain/curriculum/math-manifests.ts';
  import { getAdjacentMathCourses } from '#lib/domain/curriculum/sequence.ts';
  import { toGuestProgressSummaryMap } from '#lib/domain/progress/guest.ts';
  import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
  import { resolveOgImageByKey } from '#lib/domain/seo/metadata.ts';
  import {
    buildMathCourseJsonLd,
    buildMathSyllabusJsonLd,
  } from '#lib/domain/seo/structured-data.ts';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Breadcrumb from '#lib/components/atoms/Breadcrumb.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ReviewStatusPill from '#lib/components/atoms/ReviewStatusPill.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import CurriculumFitCard from '#lib/components/molecules/CurriculumFitCard.svelte';
  import FaqCard from '#lib/components/molecules/FaqCard.svelte';
  import GuideHeroCard, {
    type GuideHeroFact,
  } from '#lib/components/molecules/GuideHeroCard.svelte';
  import SequencePager from '#lib/components/molecules/SequencePager.svelte';
  import type { PageData } from './$types';

  type Props = {
    data: Omit<PageData, 'renderedMath'> & Partial<Pick<PageData, 'renderedMath'>>;
  };

  let { data }: Props = $props();

  const manifest = $derived(data.manifest);
  const renderedMath = $derived(data.renderedMath ?? null);
  const course = $derived(manifest.course);
  const stage = $derived(getMathStageDefinition(course.stageNumber));
  const safeReviewUrl = $derived(getSafeReviewUrl(course));
  const directPrerequisites = $derived(getDirectMathCoursePrerequisites(course.id));
  const directDependents = $derived(getDirectMathCourseDependents(course.id));
  const adjacentCourses = $derived(getAdjacentMathCourses(course.slug));
  let guestProgressById = $state<Record<string, LessonProgressSummary> | null>(null);

  $effect(() => {
    if (!data.user) {
      const store = readGuestProgress();
      guestProgressById = store ? toGuestProgressSummaryMap(store) : null;
    } else {
      guestProgressById = null;
    }
  });

  const progressByLessonId = $derived(
    data.user
      ? (data.lessonProgressById ?? {})
      : (guestProgressById ?? data.lessonProgressById ?? {}),
  );

  const allLessons = $derived(manifest.units.flatMap((unit) => unit.lessons));
  const firstReadyLesson = $derived<CurriculumLessonDetail | null>(
    allLessons.find((lesson) => lesson.status === 'ready' && lesson.practiceHref !== null) ?? null,
  );

  function getLessonProgress(lessonId: string): LessonProgressSummary | null {
    if (!Object.hasOwn(progressByLessonId, lessonId)) {
      return null;
    }
    return progressByLessonId[lessonId] ?? null;
  }

  function getRenderedUnitDescriptionHtml(unitId: string): string | undefined {
    if (!renderedMath) {
      return undefined;
    }
    if (!Object.hasOwn(renderedMath.unitDescriptionsHtml, unitId)) {
      return undefined;
    }
    return renderedMath.unitDescriptionsHtml[unitId];
  }

  const primaryProgress = $derived(
    firstReadyLesson ? getLessonProgress(firstReadyLesson.progressLessonId) : null,
  );
  const primaryBadgeLabel = $derived(
    primaryProgress ? (primaryProgress.status === 'mastered' ? 'Completed' : 'Practiced') : null,
  );
  const primaryActionLabel = $derived(primaryProgress ? 'Practice Again' : 'Start Lesson');

  const heroFacts = $derived.by<readonly GuideHeroFact[]>(() => {
    const facts: GuideHeroFact[] = [
      { label: 'Stage', value: `${stage.shortTitle} (${stage.ageRange})` },
      {
        label: 'Units',
        value: `${manifest.units.length} ${manifest.units.length === 1 ? 'unit' : 'units'}`,
      },
    ];
    if (course.schoolEquivalents) {
      facts.push({ label: 'Often called in school', value: course.schoolEquivalents });
    }
    return facts;
  });

  const isLiveCourse = $derived(!manifest.isSynthesized && manifest.readyLessonCount > 0);
  const isRichSyllabus = $derived(!isLiveCourse && manifest.hasRichSyllabus);
  const isIndexableCourse = $derived(isLiveCourse || isRichSyllabus);

  const courseFaqItems = $derived(
    (manifest.faqs ?? []).map((faq, index) => ({
      id: `${course.slug}-faq-${index + 1}`,
      question: faq.question,
      answer: faq.answer,
      answerHtml: renderedMath?.faqAnswersHtml[index],
    })),
  );

  const seoFaqs = $derived(renderedMath?.seoFaqs ?? manifest.faqs);

  const courseJsonLd = $derived.by(() => {
    if (isLiveCourse) {
      return buildMathCourseJsonLd({
        slug: course.slug,
        title: course.title,
        description: manifest.seoDescription,
        educationalLevel: manifest.educationalLevel,
        typicalAgeRange: manifest.typicalAgeRange,
        courseWorkload: manifest.courseWorkload,
        ogImageKey: manifest.ogImageKey,
        lessons: allLessons.map((lesson) => ({
          title: lesson.title,
          description: lesson.description,
          status: lesson.status,
          overviewHref: lesson.overviewHref,
        })),
        faqs: seoFaqs,
      });
    }
    if (isRichSyllabus) {
      return buildMathSyllabusJsonLd({
        slug: course.slug,
        title: course.title,
        description: manifest.seoDescription,
        educationalLevel: manifest.educationalLevel,
        typicalAgeRange: manifest.typicalAgeRange,
        ogImageKey: manifest.ogImageKey,
        unitTitles: manifest.units.map((unit) => unit.title),
        prerequisiteTitles: directPrerequisites.map((prereq) => prereq.title),
        faqs: seoFaqs,
      });
    }
    return undefined;
  });
</script>

<SeoHead
  title={manifest.seoTitle}
  description={manifest.seoDescription}
  path={manifest.courseHref}
  robots={isIndexableCourse ? 'index, follow' : 'noindex, follow'}
  image={resolveOgImageByKey(manifest.ogImageKey)}
  jsonLd={courseJsonLd}
/>

<article class="guide-page" aria-labelledby="course-hub-title">
  <Breadcrumb
    items={[
      { label: 'Learn', href: '/learn' },
      { label: 'Mathematics', href: '/learn/math' },
      { label: course.title },
    ]}
  />

  <GuideHeroCard
    titleId="course-hub-title"
    title={course.title}
    excerpt={manifest.excerpt}
    excerptHtml={renderedMath?.excerptHtml}
    facts={heroFacts}
  >
    {#snippet meta()}
      Stage {course.stageNumber} &middot; Course {course.num} &middot; Mathematics
    {/snippet}

    {#snippet badges()}
      {#if primaryBadgeLabel}
        <Badge tone="brand-soft" size="sm" label={primaryBadgeLabel} />
      {/if}
      {#if safeReviewUrl}
        <ReviewStatusPill
          href={safeReviewUrl}
          onclick={() => analytics.track('Outbound Link Click', { target: 'curriculum_review' })}
        />
      {:else if course.status !== 'ready'}
        <Badge tone="neutral" size="sm" label="Planned" />
      {/if}
    {/snippet}

    {#snippet actions()}
      {#if isRichSyllabus}
        <p class="syllabus-notice">
          Open course guide. Interactive practice lessons for this course are being authored.
        </p>
      {/if}
      {#if !isRichSyllabus && firstReadyLesson && firstReadyLesson.practiceHref}
        <Button
          variant="primary"
          size="lg"
          href={resolve(firstReadyLesson.practiceHref as '/')}
          onclick={() => {
            analytics.track('Lesson Launched', {
              lesson: course.slug,
              source: 'learn_track',
            });
          }}
        >
          {#if primaryProgress}
            <RotateCcw size={16} strokeWidth={1.85} aria-hidden="true" />
          {:else}
            <Play size={16} strokeWidth={1.85} aria-hidden="true" />
          {/if}
          <span>{primaryActionLabel}</span>
        </Button>
      {/if}
      <Button variant="outline" size="md" href={resolve('/learn/math')}>
        <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
        <span>Back to Mathematics</span>
      </Button>
    {/snippet}
  </GuideHeroCard>

  {#if adjacentCourses}
    <SequencePager
      prev={adjacentCourses.prev}
      next={adjacentCourses.next}
      prevLabel="Previous course"
      nextLabel="Next course"
      ariaLabel="Course navigation (top)"
      compact
    />
  {/if}

  <section class="units-card" aria-labelledby="units-heading">
    <div class="units-card__head">
      <h2 class="units-card__title" id="units-heading">Units &amp; lessons</h2>
      <span class="units-card__count">
        {manifest.units.length}
        {manifest.units.length === 1 ? 'unit' : 'units'}
        {#if manifest.readyLessonCount > 0}
          &middot; {manifest.readyLessonCount} live
        {/if}
      </span>
    </div>

    <ol class="unit-list">
      {#each manifest.units as unit (unit.id)}
        <li class="unit-block">
          <div class="unit-block__head">
            <div class="unit-block__title-wrap">
              <span class="unit-block__tag">{unit.label}</span>
              <h3 class="unit-block__title">{unit.title}</h3>
            </div>
            {#if unit.lessons.length === 0 && !isRichSyllabus}
              <Badge tone="neutral" size="sm" label="Planned" />
            {/if}
          </div>
          {#if !isRichSyllabus || unit.description !== 'Coming soon.'}
            {@const unitDescriptionHtml = getRenderedUnitDescriptionHtml(unit.id)}
            <p class="unit-block__desc">
              {#if unitDescriptionHtml !== undefined}
                <!-- Pre-rendered server-escaped KaTeX HTML produced by the hardened math renderer. -->
                <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                {@html unitDescriptionHtml}
              {:else}
                {unit.description}
              {/if}
            </p>
          {/if}

          {#if unit.lessons.length > 0}
            <ol class="lesson-sublist">
              {#each unit.lessons as lesson (lesson.id)}
                {@const isReady = lesson.status === 'ready'}
                {@const lessonProgress = isReady
                  ? getLessonProgress(lesson.progressLessonId)
                  : null}
                {@const lessonBadge = lessonProgress
                  ? lessonProgress.status === 'mastered'
                    ? 'Completed'
                    : 'Practiced'
                  : null}
                {@const lessonActionLabel = lessonProgress ? 'Practice Again' : 'Start Lesson'}
                {@const lessonReviewUrl = getSafeReviewUrl(lesson)}
                <li class="lesson-row" class:lesson-row--ready={isReady}>
                  <div class="lesson-row__copy">
                    <div class="lesson-row__title-wrap">
                      {#if isReady && lesson.overviewHref}
                        <a
                          href={resolve(lesson.overviewHref as '/')}
                          class="lesson-row__title lesson-row__title--link"
                        >
                          {lesson.title}
                        </a>
                      {:else}
                        <span class="lesson-row__title">{lesson.title}</span>
                      {/if}
                      {#if lessonBadge}
                        <Badge tone="brand-soft" size="sm" label={lessonBadge} />
                      {/if}
                      {#if lessonReviewUrl}
                        <ReviewStatusPill
                          href={lessonReviewUrl}
                          onclick={() =>
                            analytics.track('Outbound Link Click', {
                              target: 'curriculum_review',
                            })}
                        />
                      {/if}
                    </div>
                    <p class="lesson-row__desc">{lesson.description}</p>
                  </div>

                  <div class="lesson-row__actions">
                    {#if isReady}
                      {#if lesson.overviewHref}
                        <Button
                          variant="outline"
                          size="sm"
                          href={resolve(lesson.overviewHref as '/')}
                        >
                          Overview
                        </Button>
                      {/if}
                      {#if lesson.practiceHref}
                        <Button
                          variant="primary"
                          size="sm"
                          href={resolve(lesson.practiceHref as '/')}
                        >
                          {#if lessonProgress}
                            <RotateCcw size={14} strokeWidth={1.75} aria-hidden="true" />
                          {:else}
                            <Play size={14} strokeWidth={1.75} aria-hidden="true" />
                          {/if}
                          <span>{lessonActionLabel}</span>
                        </Button>
                      {/if}
                    {:else}
                      <Badge tone="neutral" size="sm" label="Planned" />
                    {/if}
                  </div>
                </li>
              {/each}
            </ol>
          {/if}
        </li>
      {/each}
    </ol>
  </section>

  {#if manifest.milestones && manifest.milestones.length > 0}
    <section class="syllabus-card" aria-labelledby="milestones-heading">
      <div class="syllabus-card__head">
        <h2 class="syllabus-card__title" id="milestones-heading">What you will be able to do</h2>
      </div>
      <ul class="milestone-list">
        {#each manifest.milestones as milestone, index (milestone)}
          {@const milestoneHtml = renderedMath?.milestonesHtml[index]}
          <li class="milestone-item">
            <span class="milestone-item__dot" aria-hidden="true"></span>
            <span class="milestone-item__text">
              {#if milestoneHtml !== undefined}
                <!-- Pre-rendered server-escaped KaTeX HTML produced by the hardened math renderer. -->
                <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                {@html milestoneHtml}
              {:else}
                {milestone}
              {/if}
            </span>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  {#if manifest.misconceptions && manifest.misconceptions.length > 0}
    <section class="syllabus-card" aria-labelledby="misconceptions-heading">
      <div class="syllabus-card__head">
        <h2 class="syllabus-card__title" id="misconceptions-heading">
          Common misconceptions to watch for
        </h2>
      </div>
      <ul class="misconception-list">
        {#each manifest.misconceptions as item, index (item.title)}
          {@const explanationHtml = renderedMath?.misconceptionExplanationsHtml[index]}
          <li class="misconception-item">
            <h3 class="misconception-item__title">{item.title}</h3>
            <p class="misconception-item__body">
              {#if explanationHtml !== undefined}
                <!-- Pre-rendered server-escaped KaTeX HTML produced by the hardened math renderer. -->
                <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                {@html explanationHtml}
              {:else}
                {item.explanation}
              {/if}
            </p>
          </li>
        {/each}
      </ul>
    </section>
  {/if}

  <CurriculumFitCard
    heading="Where this course fits"
    courseTitle={course.title}
    stageNumber={course.stageNumber}
    prerequisites={directPrerequisites}
    dependents={directDependents}
    bridgeNotes={manifest.prerequisiteBridgeNotes}
    footerText={`Part of ${stage.title} in Mathematics`}
  />

  {#if courseFaqItems.length > 0}
    <section class="syllabus-card" aria-labelledby="syllabus-faq-heading">
      <div class="syllabus-card__head">
        <h2 class="syllabus-card__title" id="syllabus-faq-heading">Common questions</h2>
      </div>
      {#key course.slug}
        <FaqCard
          items={courseFaqItems}
          mode="multiple"
          variant="embedded"
          defaultOpenId={courseFaqItems[0]?.id ?? null}
        />
      {/key}
    </section>
  {/if}

  {#if isRichSyllabus}
    <section class="syllabus-card syllabus-cta" aria-labelledby="syllabus-cta-heading">
      <h2 class="syllabus-card__title" id="syllabus-cta-heading">
        Try StudyTree or help shape this course
      </h2>
      <p class="syllabus-cta__body">
        Experience how StudyTree&rsquo;s interactive lessons work in our live Stage 1 practice, or
        review and co-author open curriculum drafts on GitHub.
      </p>
      <div class="syllabus-cta__actions">
        <Button
          variant="primary"
          size="md"
          href={`${resolve('/learn/math/subitizing/flash-and-five-frames/practice' as '/')}?from=learn`}
          onclick={() => {
            analytics.track('Lesson Launched', {
              lesson: 'subitizing',
              source: 'learn_track',
            });
          }}
        >
          <Play size={15} strokeWidth={1.85} aria-hidden="true" />
          <span>Try live practice (Subitizing)</span>
        </Button>
        <Button
          variant="outline"
          size="md"
          href="https://github.com/Quaint-Studios/StudyTree/tree/main/curriculum"
          target="_blank"
          rel="noopener noreferrer"
          onclick={() => {
            analytics.track('Outbound Link Click', { target: 'curriculum_review' });
          }}
        >
          <span>Review or co-author on GitHub</span>
          <ArrowRight size={15} strokeWidth={2} aria-hidden="true" />
        </Button>
      </div>
    </section>
  {/if}

  {#if adjacentCourses}
    <SequencePager
      prev={adjacentCourses.prev}
      next={adjacentCourses.next}
      prevLabel="Previous course"
      nextLabel="Next course"
      ariaLabel="Course navigation"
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

  .units-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  .units-card__head {
    padding: 18px 24px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .units-card__title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .units-card__count {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-text-muted);
  }

  .unit-list {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .unit-block {
    padding: 18px 24px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .unit-block:first-child {
    border-top: none;
  }

  .unit-block__head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .unit-block__title-wrap {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
  }

  .unit-block__tag {
    font-family: var(--font-display);
    font-size: 12.5px;
    font-weight: 700;
    color: var(--color-brand-subtle-fg);
    white-space: nowrap;
  }

  .unit-block__title {
    font-family: var(--font-display);
    font-size: 16.5px;
    font-weight: 600;
    color: var(--color-text);
  }

  .unit-block__desc {
    font-size: 14px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .lesson-sublist {
    list-style: none;
    margin-top: 4px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .lesson-row {
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .lesson-row--ready {
    background-color: var(--color-surface);
    border-color: var(--color-border);
  }

  .lesson-row__copy {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex: 1 1 280px;
    min-width: 0;
  }

  .lesson-row__title-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .lesson-row__title {
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 600;
    color: var(--color-text);
    text-decoration: none;
  }

  .lesson-row__title--link:hover {
    color: var(--color-brand-subtle-fg);
  }

  .lesson-row__title--link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 4px;
  }

  .lesson-row__desc {
    font-size: 13px;
    line-height: 1.48;
    color: var(--color-text-secondary);
  }

  .lesson-row__actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
    flex-shrink: 0;
  }

  .syllabus-notice {
    flex: 1 0 100%;
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-muted);
    margin: 0 0 2px;
  }

  .syllabus-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  .syllabus-card__head {
    padding: 18px 24px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .syllabus-card__title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .milestone-list,
  .misconception-list {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .milestone-item {
    padding: 14px 24px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: baseline;
    gap: 12px;
    font-size: 14.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .milestone-item:first-child,
  .misconception-item:first-child {
    border-top: none;
  }

  .milestone-item__dot {
    width: 7px;
    height: 7px;
    border-radius: var(--radius-full);
    background-color: var(--color-brand-dot);
    flex-shrink: 0;
    transform: translateY(-2px);
  }

  .milestone-item__text {
    min-width: 0;
  }

  .misconception-item {
    padding: 16px 24px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .misconception-item__title {
    font-family: var(--font-display);
    font-size: 15.5px;
    font-weight: 600;
    color: var(--color-text);
  }

  .misconception-item__body {
    font-size: 14px;
    line-height: 1.58;
    color: var(--color-text-secondary);
  }

  .syllabus-cta {
    padding: 20px 24px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .syllabus-cta__body {
    font-size: 14.5px;
    line-height: 1.58;
    color: var(--color-text-secondary);
    max-width: 64ch;
  }

  .syllabus-cta__actions {
    margin-top: 4px;
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  @media (max-width: 640px) {
    .guide-page {
      padding: 0 0 24px;
      gap: 20px;
    }

    .units-card__head,
    .unit-block,
    .syllabus-card__head,
    .milestone-item,
    .misconception-item,
    .syllabus-cta {
      padding-left: 18px;
      padding-right: 18px;
    }
  }
</style>
