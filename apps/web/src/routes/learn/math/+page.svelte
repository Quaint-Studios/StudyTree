<script lang="ts">
  import { resolve } from '$app/paths';
  import { ArrowLeft } from '@lucide/svelte';
  import {
    getFeaturedLesson,
    MATH_CURRICULUM_LESSONS,
    MATH_STAGE_DEFINITIONS,
  } from '#lib/domain/curriculum/catalog.ts';
  import { groupLessonsByStage } from '#lib/domain/curriculum/dag.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import { buildMathSubjectJsonLd } from '#lib/domain/seo/structured-data.ts';
  import Breadcrumb from '#lib/components/atoms/Breadcrumb.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import LessonLaunchCard from '#lib/components/molecules/LessonLaunchCard.svelte';
  import TrackStepCard from '#lib/components/molecules/TrackStepCard.svelte';
  import WorkspaceHeader from '#lib/components/molecules/WorkspaceHeader.svelte';
  import WorkspaceSection from '#lib/components/molecules/WorkspaceSection.svelte';
  import type { PageData } from './$types';

  type Props = {
    data: PageData;
  };

  let { data }: Props = $props();

  const mathJsonLd = buildMathSubjectJsonLd(MATH_CURRICULUM_LESSONS);
  const mathStageGroups = groupLessonsByStage(MATH_CURRICULUM_LESSONS, MATH_STAGE_DEFINITIONS);
  const featuredLesson = getFeaturedLesson('math');

  const progressByLessonId = $derived(data.lessonProgressById ?? {});
  const featuredLessonProgress = $derived(
    featuredLesson && Object.hasOwn(progressByLessonId, featuredLesson.id)
      ? (progressByLessonId[featuredLesson.id] ?? null)
      : null,
  );
</script>

<SeoHead
  title="Mathematics Curriculum - Stages & Interactive Lessons | StudyTree"
  description="Build number sense, spatial thinking, and problem solving stage by stage across structured Mathematics units."
  path="/learn/math"
  robots="index, follow"
  image={OG_IMAGES.general}
  imageAlt="StudyTree Mathematics curriculum stages and interactive lessons"
  jsonLd={mathJsonLd}
/>

<section class="learn-page" aria-label="Mathematics Curriculum">
  <Breadcrumb items={[{ label: 'Learn', href: '/learn' }, { label: 'Mathematics' }]} />

  <WorkspaceHeader
    title="Mathematics"
    subtitle="Build number sense, spatial thinking, and problem solving stage by stage. Start with the recommended lesson or browse units below."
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

  <WorkspaceSection
    headingId="math-track-heading"
    title="Foundations of Mathematics"
    meta="Stages 1 to 6"
    trailingMeta="Structured progression"
  >
    <TrackStepCard
      stageGroups={mathStageGroups}
      allLessons={MATH_CURRICULUM_LESSONS}
      {progressByLessonId}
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

  @media (max-width: 640px) {
    .learn-page {
      padding: 0 0 24px;
      gap: 22px;
    }
  }
</style>
