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
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import LessonLaunchCard from '#lib/components/molecules/LessonLaunchCard.svelte';
  import TrackStepCard from '#lib/components/molecules/TrackStepCard.svelte';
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
  <nav class="crumbs" aria-label="Breadcrumb">
    <a href={resolve('/learn')}>Learn</a>
    <span aria-hidden="true">/</span>
    <span class="crumbs__current" aria-current="page">Mathematics</span>
  </nav>

  <header class="ws-head-row">
    <div class="ws-head">
      <h1 class="ws-title">Mathematics</h1>
      <p class="ws-sub">
        Build number sense, spatial thinking, and problem solving stage by stage. Start with the
        recommended lesson or browse units below.
      </p>
    </div>

    <Button variant="outline" size="sm" href={resolve('/learn')}>
      <ArrowLeft size={15} strokeWidth={2} aria-hidden="true" />
      <span>All subjects</span>
    </Button>
  </header>

  {#if featuredLesson}
    <section class="ws-sec" aria-labelledby="math-next-heading">
      <div class="ws-sec__head">
        <div class="ws-sec__head-copy">
          <h2 class="ws-sec__title" id="math-next-heading">
            {featuredLessonProgress ? 'Up next' : 'Start here'}
          </h2>
          <span class="ws-sec__meta">Stage {featuredLesson.stageNumber} &middot; Mathematics</span>
        </div>
      </div>

      <LessonLaunchCard
        lesson={featuredLesson}
        variant="banner"
        icon="pi"
        progress={featuredLessonProgress}
      />
    </section>
  {/if}

  <section class="ws-sec" aria-labelledby="math-track-heading">
    <div class="ws-sec__head">
      <div class="ws-sec__head-copy">
        <h2 class="ws-sec__title" id="math-track-heading">Foundations of Mathematics</h2>
        <span class="ws-sec__meta">Stages 1 to 7</span>
      </div>
      <span class="ws-sec__meta">Stages 1 to 7 &middot; Structured progression</span>
    </div>

    <TrackStepCard
      stageGroups={mathStageGroups}
      allLessons={MATH_CURRICULUM_LESSONS}
      {progressByLessonId}
    />
  </section>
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

  .ws-head-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .ws-head {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }

  .ws-title {
    font-family: var(--font-display);
    font-size: 32px;
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .ws-sub {
    font-size: 15.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 60ch;
  }

  .ws-sec {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-width: 0;
  }

  .ws-sec__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px 16px;
    flex-wrap: wrap;
  }

  .ws-sec__head-copy {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex-wrap: wrap;
  }

  .ws-sec__title {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 600;
    line-height: 1.25;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .ws-sec__meta {
    font-size: 12.5px;
    color: var(--color-text-muted);
  }

  @media (max-width: 640px) {
    .learn-page {
      padding: 0 0 24px;
      gap: 22px;
    }

    .ws-title {
      font-size: 26px;
    }

    .ws-sub {
      font-size: 14.5px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .crumbs a {
      transition: none;
    }
  }
</style>
