<script lang="ts">
  import { resolve } from '$app/paths';
  import type { CurriculumLessonDetail } from '#lib/domain/curriculum/math-manifests.ts';
  import type { SubitizingLessonSpec } from '#lib/domain/exercises/subitizing/index.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import SubitizingLesson from '#lib/components/organisms/SubitizingLesson.svelte';

  type NextLessonLink = {
    readonly title: string;
    readonly href: string;
  };

  type Props = {
    lesson: CurriculumLessonDetail;
    lessonHref: string;
    exitHref?: string;
    isGuest?: boolean;
    activeChildName?: string | null;
    spec?: SubitizingLessonSpec;
    nextLesson?: NextLessonLink | null;
  };

  let {
    lesson,
    lessonHref,
    exitHref,
    isGuest = true,
    activeChildName = null,
    spec,
    nextLesson = null,
  }: Props = $props();

  const resolvedLessonHref = $derived(
    lessonHref.startsWith('/') && !lessonHref.startsWith('//')
      ? resolve(lessonHref as '/')
      : resolve('/learn/math'),
  );
  const resolvedExitHref = $derived(exitHref ?? lessonHref);
</script>

<div class="practice-shell" data-surface="study">
  {#if lesson.engine === 'subitizing'}
    {#key spec?.id ?? lesson.progressLessonId}
      <SubitizingLesson
        lessonId={lesson.progressLessonId}
        {isGuest}
        {activeChildName}
        {spec}
        {nextLesson}
        exitHref={resolvedExitHref}
        overviewHref={lessonHref}
      />
    {/key}
  {:else}
    <main class="practice-fallback" aria-labelledby="practice-unavailable-heading">
      <h1 id="practice-unavailable-heading" class="practice-fallback__title">{lesson.title}</h1>
      <p class="practice-fallback__body">
        Interactive practice for this lesson is not available yet.
      </p>
      <Button variant="outline" size="md" href={resolvedLessonHref}>Back to Lesson Overview</Button>
    </main>
  {/if}
</div>

<style>
  .practice-shell {
    flex: 1 0 auto;
    width: 100%;
    min-height: 100svh;
    display: flex;
    flex-direction: column;
    background-color: var(--color-bg);
    color: var(--color-text);
  }

  .practice-fallback {
    flex: 1 0 auto;
    max-width: 520px;
    margin: 0 auto;
    padding: 48px 20px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
    gap: 14px;
  }

  .practice-fallback__title {
    font-family: var(--font-display);
    font-size: 26px;
    font-weight: 700;
    color: var(--color-text);
  }

  .practice-fallback__body {
    font-size: 15px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }
</style>
