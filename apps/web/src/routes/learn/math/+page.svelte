<script lang="ts">
  import { resolve } from '$app/paths';
  import { ArrowLeft } from '@lucide/svelte';
  import { readGuestProgress } from '#lib/client/guest-progress.ts';
  import { getFeaturedLesson } from '#lib/domain/curriculum/catalog.ts';
  import { getMathCourseHref, MATH_COURSES } from '#lib/domain/curriculum/math-courses.ts';
  import { isMathCourseIndexable } from '#lib/domain/curriculum/math-manifests.ts';
  import { toGuestProgressSummaryMap } from '#lib/domain/progress/guest.ts';
  import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import { buildMathSubjectJsonLd } from '#lib/domain/seo/structured-data.ts';
  import Breadcrumb from '#lib/components/atoms/Breadcrumb.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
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
    subtitle={`Build number sense, spatial thinking, and problem solving stage by stage. Start with the recommended lesson or browse all ${MATH_COURSES.length} planned courses across 6 stages below.`}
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

  @media (max-width: 640px) {
    .learn-page {
      padding: 0 0 24px;
      gap: 22px;
    }
  }
</style>
