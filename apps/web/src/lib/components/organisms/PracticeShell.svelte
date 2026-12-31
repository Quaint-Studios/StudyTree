<script lang="ts">
  import { resolve } from '$app/paths';
  import type { CurriculumLessonDetail } from '#lib/domain/curriculum/math-manifests.ts';
  import type { FractionsLessonSpec } from '#lib/domain/exercises/fractions/index.ts';
  import type { PreAlgebraLessonSpec } from '#lib/domain/exercises/prealgebra/index.ts';
  import type { SubitizingLessonSpec } from '#lib/domain/exercises/subitizing/index.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import FractionsLesson from '#lib/components/organisms/FractionsLesson.svelte';
  import type { PracticeNextLessonLink } from '#lib/components/organisms/PracticeSessionChrome.svelte';
  import PreAlgebraLesson from '#lib/components/organisms/PreAlgebraLesson.svelte';
  import SubitizingLesson from '#lib/components/organisms/SubitizingLesson.svelte';

  type Props = {
    lesson: CurriculumLessonDetail;
    lessonHref: string;
    exitHref?: string;
    courseHref?: string;
    courseTitle?: string;
    isGuest?: boolean;
    activeChildName?: string | null;
    priorCourseLessonsCompleted?: boolean;
    spec?: SubitizingLessonSpec;
    fractionsSpec?: FractionsLessonSpec;
    preAlgebraSpec?: PreAlgebraLessonSpec;
    renderedMathMap?: Readonly<Record<string, string>>;
    nextLesson?: PracticeNextLessonLink | null;
  };

  let {
    lesson,
    lessonHref,
    exitHref,
    courseHref,
    courseTitle,
    isGuest = true,
    activeChildName = null,
    priorCourseLessonsCompleted = false,
    spec,
    fractionsSpec,
    preAlgebraSpec,
    renderedMathMap = {},
    nextLesson = null,
  }: Props = $props();

  const resolvedLessonHref = $derived(
    lessonHref.startsWith('/') && !lessonHref.startsWith('//')
      ? resolve(lessonHref as '/')
      : resolve('/learn/math'),
  );
  const resolvedExitHref = $derived(exitHref ?? lessonHref);
  const resolvedCourseHref = $derived(courseHref ?? `/learn/math/${lesson.courseSlug}`);
  const sessionKey = $derived(
    spec?.id ?? fractionsSpec?.id ?? preAlgebraSpec?.id ?? lesson.progressLessonId,
  );
</script>

{#snippet unavailableFallback()}
  <main class="practice-fallback" aria-labelledby="practice-unavailable-heading">
    <h1 id="practice-unavailable-heading" class="practice-fallback__title">{lesson.title}</h1>
    <p class="practice-fallback__body">
      Interactive practice for this lesson is not available yet.
    </p>
    <Button variant="outline" size="md" href={resolvedLessonHref}>Back to Lesson Overview</Button>
  </main>
{/snippet}

<div class="practice-shell" data-surface="study">
  {#key sessionKey}
    {#if lesson.engine === 'subitizing'}
      <SubitizingLesson
        lessonId={lesson.progressLessonId}
        {isGuest}
        {activeChildName}
        {spec}
        {nextLesson}
        exitHref={resolvedExitHref}
        overviewHref={lessonHref}
        courseHref={resolvedCourseHref}
        {courseTitle}
      />
    {:else if lesson.engine === 'fractions' && fractionsSpec}
      <FractionsLesson
        lessonId={lesson.progressLessonId}
        spec={fractionsSpec}
        {renderedMathMap}
        {isGuest}
        {activeChildName}
        {priorCourseLessonsCompleted}
        {nextLesson}
        exitHref={resolvedExitHref}
        overviewHref={lessonHref}
        courseHref={resolvedCourseHref}
        {courseTitle}
      />
    {:else if lesson.engine === 'prealgebra' && preAlgebraSpec}
      <PreAlgebraLesson
        lessonId={lesson.progressLessonId}
        spec={preAlgebraSpec}
        {renderedMathMap}
        {isGuest}
        {activeChildName}
        {priorCourseLessonsCompleted}
        {nextLesson}
        exitHref={resolvedExitHref}
        overviewHref={lessonHref}
        courseHref={resolvedCourseHref}
        {courseTitle}
      />
    {:else}
      {@render unavailableFallback()}
    {/if}
  {/key}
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
