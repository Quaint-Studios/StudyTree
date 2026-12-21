<script lang="ts">
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import PracticeShell from '#lib/components/organisms/PracticeShell.svelte';
  import { resolveOgImageByKey } from '#lib/domain/seo/metadata.ts';
  import type { PageData } from './$types';

  type PracticePageData = Omit<PageData, 'exitHref'> & {
    readonly exitHref?: string;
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
  isGuest={!data.user}
  {activeChildName}
/>
