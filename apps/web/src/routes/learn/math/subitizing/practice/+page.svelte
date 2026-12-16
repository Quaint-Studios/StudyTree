<script lang="ts">
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import SubitizingLesson from '#lib/components/organisms/SubitizingLesson.svelte';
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
  title="Practice Subitizing | StudyTree"
  description="Interactive Stage 1 subitizing practice rounds with brief flashes, five-frames, ten-frames, and untimed answers."
  path="/learn/math/subitizing/practice"
  canonicalPath="/learn/math/subitizing"
  robots="noindex, follow"
  image={OG_IMAGES.subitizing}
/>

<SubitizingLesson
  isGuest={!data.user}
  {activeChildName}
  exitHref="/learn"
  overviewHref="/learn/math/subitizing"
/>
