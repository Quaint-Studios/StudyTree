<script lang="ts">
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import PracticeShell from '#lib/components/organisms/PracticeShell.svelte';
  import type { FractionsLessonSpec } from '#lib/domain/exercises/fractions/index.ts';
  import type { PreAlgebraLessonSpec } from '#lib/domain/exercises/prealgebra/index.ts';
  import type { SubitizingLessonSpec } from '#lib/domain/exercises/subitizing/index.ts';
  import { resolveOgImageByKey } from '#lib/domain/seo/metadata.ts';
  import type { PageData } from './$types';

  type NextLessonLink = {
    readonly title: string;
    readonly href: string;
  };

  type PracticePageData = Omit<
    PageData,
    | 'exitHref'
    | 'fractionsSpec'
    | 'lessonSpec'
    | 'nextLesson'
    | 'preAlgebraSpec'
    | 'priorCourseLessonsCompleted'
    | 'renderedMathMap'
  > & {
    readonly exitHref?: string;
    readonly lessonSpec?: SubitizingLessonSpec | null;
    readonly fractionsSpec?: FractionsLessonSpec | null;
    readonly preAlgebraSpec?: PreAlgebraLessonSpec | null;
    readonly priorCourseLessonsCompleted?: boolean;
    readonly renderedMathMap?: Readonly<Record<string, string>>;
    readonly nextLesson?: NextLessonLink | null;
  };

  type Props = {
    data: PracticePageData;
  };

  let { data }: Props = $props();

  const activeChildName = $derived(
    data.activeLearner?.mode === 'child' ? (data.activeLearner.child?.nickname ?? null) : null,
  );
  const ogImage = $derived(
    resolveOgImageByKey(
      data.lesson.ogImageKey ?? (data.courseSlug === 'subitizing' ? 'subitizing' : 'general'),
    ),
  );
</script>

<SeoHead
  title={`Practice ${data.lesson.title} | StudyTree`}
  description={data.lesson.description}
  path={data.practiceHref}
  robots="noindex, follow"
  image={ogImage}
/>

<PracticeShell
  lesson={data.lesson}
  lessonHref={data.lessonHref}
  exitHref={data.exitHref ?? data.lessonHref}
  courseHref={`/learn/math/${data.courseSlug}`}
  courseTitle={data.courseTitle}
  isGuest={!data.user}
  {activeChildName}
  priorCourseLessonsCompleted={data.priorCourseLessonsCompleted ?? false}
  spec={data.lessonSpec ?? undefined}
  fractionsSpec={data.fractionsSpec ?? undefined}
  preAlgebraSpec={data.preAlgebraSpec ?? undefined}
  renderedMathMap={data.renderedMathMap ?? {}}
  nextLesson={data.nextLesson ?? null}
/>
