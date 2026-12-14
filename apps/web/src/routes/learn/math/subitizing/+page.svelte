<script lang="ts">
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import SubitizingLesson from '#lib/components/organisms/SubitizingLesson.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import { buildSubitizingJsonLd } from '#lib/domain/seo/structured-data.ts';
  import type { PageData } from './$types';

  type Props = {
    data: PageData;
  };

  let { data }: Props = $props();

  const subitizingJsonLd = buildSubitizingJsonLd();
  const activeChildName = $derived(
    data.activeLearner?.mode === 'child' ? (data.activeLearner.child?.nickname ?? null) : null,
  );
</script>

<SeoHead
  title="Subitizing (Stage 1 Math) | StudyTree"
  description="Practice recognizing small quantities from 1 to 10 at a glance using five-frames, ten-frames, and research-backed visual patterns."
  path="/learn/math/subitizing"
  robots="index, follow"
  image={OG_IMAGES.subitizing}
  jsonLd={subitizingJsonLd}
/>

<SubitizingLesson isGuest={!data.user} {activeChildName} />
