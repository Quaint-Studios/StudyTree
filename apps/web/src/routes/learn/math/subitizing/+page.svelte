<script lang="ts">
  import SubitizingLesson from '#lib/components/organisms/SubitizingLesson.svelte';
  import type { PageData } from './$types';

  type Props = {
    data: PageData;
  };

  let { data }: Props = $props();
</script>

<svelte:head>
  <title>Subitizing | StudyTree</title>
  <meta
    name="description"
    content="Recognize small quantities at a glance without counting one by one."
  />
</svelte:head>

<SubitizingLesson isGuest={!data.user} />
