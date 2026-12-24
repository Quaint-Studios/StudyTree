<script lang="ts">
  import { resolve } from '$app/paths';
  import { ArrowLeft, ArrowRight } from '@lucide/svelte';
  import { readGuestProgress } from '#lib/client/guest-progress.ts';
  import { getFeaturedLesson } from '#lib/domain/curriculum/catalog.ts';
  import {
    getMathCourseHref,
    MATH_ALL_STAGE_DEFINITIONS,
    MATH_COURSES,
    MATH_STAGE_QUICK_JUMP_ITEMS,
  } from '#lib/domain/curriculum/math-courses.ts';
  import { isMathCourseIndexable } from '#lib/domain/curriculum/math-manifests.ts';
  import { toGuestProgressSummaryMap } from '#lib/domain/progress/guest.ts';
  import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import { buildMathSubjectJsonLd } from '#lib/domain/seo/structured-data.ts';
  import Breadcrumb from '#lib/components/atoms/Breadcrumb.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import FaqCard, { type FaqCardItem } from '#lib/components/molecules/FaqCard.svelte';
  import LessonLaunchCard from '#lib/components/molecules/LessonLaunchCard.svelte';
  import WorkspaceHeader from '#lib/components/molecules/WorkspaceHeader.svelte';
  import WorkspaceSection from '#lib/components/molecules/WorkspaceSection.svelte';
  import MathCourseCatalog from '#lib/components/organisms/MathCourseCatalog.svelte';
  import type { PageData } from './$types';

  type MathSubjectPageData = Omit<PageData, 'initialStageFilter'> & {
    readonly initialStageFilter?: PageData['initialStageFilter'];
  };

  type Props = {
    data: MathSubjectPageData;
  };

  let { data }: Props = $props();

  const mathJsonLd = buildMathSubjectJsonLd(
    MATH_COURSES.map((course) => ({
      id: course.id,
      title: course.title,
      description: course.description,
      courseHref: getMathCourseHref(course.slug),
      isIndexable: isMathCourseIndexable(course.slug),
      status: course.status,
    })),
  );
  const featuredLesson = getFeaturedLesson('math');

  const mathStages = MATH_ALL_STAGE_DEFINITIONS.map((stage, index) => {
    const quickJump = MATH_STAGE_QUICK_JUMP_ITEMS[index];
    return {
      stageNumber: stage.stageNumber,
      title: stage.title,
      shortTitle: stage.shortTitle,
      ageRange: stage.ageRange,
      layoutLabel: stage.layoutLabel,
      courseCount: quickJump?.courseCount ?? 0,
      topicSummary: quickJump?.topicSummary ?? '',
    };
  });

  const mathCurriculumFaqs: readonly FaqCardItem[] = [
    {
      id: 'math-faq-order',
      question: 'What order should I take StudyTree math courses in?',
      answer:
        'Stages 1 through 3 follow a linear sequence from Early Childhood through Middle School. Stage 4 builds a core high school progression from Algebra I through Calculus alongside optional electives, and Stages 5 and 6 branch into undergraduate and graduate areas you can study in parallel once prerequisites are met.',
    },
    {
      id: 'math-faq-prerequisites',
      question: 'How do prerequisites work across the 77 math courses?',
      answer:
        'Every course maps the earlier courses it builds on and the later courses it unlocks. Open any course guide or expand Connections in the catalog above to trace missing foundations before moving forward.',
    },
    {
      id: 'math-faq-after-geometry-algebra-ii',
      question: 'What comes after Geometry and Algebra II?',
      answer:
        'After Euclidean Geometry and Algebra II, the core sequence continues through Trigonometry, Precalculus, and Single-Variable Differential and Integral Calculus. You can also branch into Stage 4 electives such as Introductory Statistics, Discrete Mathematics, or Consumer & Financial Mathematics.',
    },
    {
      id: 'math-faq-free-guest',
      question: 'Are the math courses free, and can I start without an account?',
      answer:
        'Yes. All open course guides and interactive lessons are free with zero ads or paywalls, and you can practice immediately as a guest with no login required. Older learners and adults can create an optional free account to save progress across devices.',
    },
  ];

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
  const featuredLessonProgress = $derived(
    featuredLesson && Object.hasOwn(progressByLessonId, featuredLesson.id)
      ? (progressByLessonId[featuredLesson.id] ?? null)
      : null,
  );
</script>

<SeoHead
  title={`Mathematics Curriculum - 6 Stages & ${MATH_COURSES.length} Courses | StudyTree`}
  description="Explore the full 6-stage StudyTree Mathematics curriculum from early number sense to graduate study, with clear prerequisites and interactive lessons."
  path="/learn/math"
  robots="index, follow"
  image={OG_IMAGES.general}
  imageAlt="StudyTree Mathematics curriculum across 6 developmental stages"
  jsonLd={mathJsonLd}
/>

<section class="learn-page" aria-label="Mathematics Curriculum">
  <Breadcrumb items={[{ label: 'Learn', href: '/learn' }, { label: 'Mathematics' }]} />

  <WorkspaceHeader
    title="Mathematics"
    subtitle={`Build number sense, spatial thinking, and problem solving stage by stage. Start with the recommended lesson or browse all ${MATH_COURSES.length} structured open math courses across 6 stages below.`}
  >
    {#snippet actions()}
      <Button variant="outline" size="sm" href={resolve('/learn')}>
        <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
        <span>All subjects</span>
      </Button>
    {/snippet}
  </WorkspaceHeader>

  {#if featuredLesson}
    <WorkspaceSection
      headingId="math-next-heading"
      title={featuredLessonProgress ? 'Up next' : 'Start here'}
    >
      {#snippet meta()}
        Stage {featuredLesson.stageNumber} &middot; Mathematics
      {/snippet}

      <LessonLaunchCard
        lesson={featuredLesson}
        variant="banner"
        icon="pi"
        progress={featuredLessonProgress}
      />
    </WorkspaceSection>
  {/if}

  <MathCourseCatalog
    {featuredLesson}
    {featuredLessonProgress}
    {progressByLessonId}
    initialStageFilter={data.initialStageFilter}
  />

  <WorkspaceSection
    headingId="math-order-heading"
    title="Math Courses in Order"
    meta="6 connected stages"
  >
    <div class="stage-order-card">
      <ol class="stage-order-list">
        {#each mathStages as stage (stage.stageNumber)}
          <li class="stage-order-item">
            <a
              href={resolve(`/learn/math?stage=${stage.stageNumber}` as '/')}
              class="stage-order-link"
            >
              <span class="stage-order-badge">Stage {stage.stageNumber}</span>
              <div class="stage-order-copy">
                <div class="stage-order-head">
                  <h3 class="stage-order-title">{stage.shortTitle}</h3>
                  <span class="stage-order-meta">
                    {stage.ageRange} &middot; {stage.courseCount} courses &middot; {stage.layoutLabel}
                  </span>
                </div>
                <p class="stage-order-summary">{stage.topicSummary}</p>
              </div>
              <span class="stage-order-arrow" aria-hidden="true">
                <ArrowRight size={16} strokeWidth={2} />
              </span>
            </a>
          </li>
        {/each}
      </ol>
    </div>
  </WorkspaceSection>

  <WorkspaceSection headingId="math-faq-heading" title="Mathematics curriculum questions">
    <FaqCard
      items={mathCurriculumFaqs}
      mode="multiple"
      defaultOpenId={mathCurriculumFaqs[0]?.id ?? null}
    />
  </WorkspaceSection>
</section>

<style>
  .learn-page {
    width: 100%;
    max-width: 980px;
    margin: 0 auto;
    padding: 4px 0 32px;
    display: flex;
    flex-direction: column;
    gap: 28px;
    min-width: 0;
  }

  .stage-order-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    overflow: hidden;
  }

  .stage-order-list {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .stage-order-item + .stage-order-item {
    border-top: 1px solid var(--color-border-subtle);
  }

  .stage-order-link {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 16px 20px;
    text-decoration: none;
    color: inherit;
    transition: background-color 140ms ease;
  }

  .stage-order-link:hover {
    background-color: var(--color-surface-hover);
  }

  .stage-order-link:hover .stage-order-title {
    color: var(--color-brand-subtle-fg);
  }

  .stage-order-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
    background-color: var(--color-surface-hover);
  }

  .stage-order-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 4px 10px;
    border-radius: var(--radius-full);
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    font-family: var(--font-display);
    font-size: 12px;
    font-weight: 700;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .stage-order-copy {
    display: flex;
    flex-direction: column;
    gap: 3px;
    flex: 1 1 auto;
    min-width: 0;
  }

  .stage-order-head {
    display: flex;
    align-items: baseline;
    gap: 6px 10px;
    flex-wrap: wrap;
  }

  .stage-order-title {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 600;
    line-height: 1.3;
    color: var(--color-text);
  }

  .stage-order-meta {
    font-size: 12.5px;
    color: var(--color-text-muted);
  }

  .stage-order-summary {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .stage-order-arrow {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-muted);
    flex-shrink: 0;
  }

  @media (max-width: 640px) {
    .learn-page {
      padding: 0 0 24px;
      gap: 22px;
    }

    .stage-order-link {
      align-items: flex-start;
      padding: 14px 16px;
      gap: 12px;
    }

    .stage-order-arrow {
      margin-top: 2px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .stage-order-link {
      transition: none;
    }
  }
</style>
