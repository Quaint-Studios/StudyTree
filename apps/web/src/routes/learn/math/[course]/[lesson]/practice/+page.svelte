<script lang="ts">
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import PracticeShell from '#lib/components/organisms/PracticeShell.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import type { PageData } from './$types';

  type Props = {
    data: PageData;
  };

  let { data }: Props = $props();

  const activeChildName = $derived(
    data.activeLearner?.mode === 'child' ? (data.activeLearner.child?.nickname ?? null) : null,
  );
</script>

<SeoHead
  title={`Practice ${data.lesson.title} | StudyTree`}
  description={data.lesson.description}
  path={data.practiceHref}
  canonicalPath={data.lessonHref}
  robots="noindex, follow"
  image={data.courseSlug === 'subitizing' ? OG_IMAGES.subitizing : OG_IMAGES.general}
/>

<PracticeShell
  lesson={data.lesson}
  lessonHref={data.lessonHref}
  exitHref="/learn"
  isGuest={!data.user}
  {activeChildName}
/>
