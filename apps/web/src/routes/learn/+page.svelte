<script lang="ts">
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import type { PageData } from './$types';

  type Props = {
    data: PageData;
  };

  let { data }: Props = $props();
</script>

<svelte:head>
  <title>Learn - StudyTree</title>
</svelte:head>

<section class="learn-shell" data-surface="study">
  <header class="learn-head">
    <h1 class="learn-title">
      {data.user ? `Welcome back, ${data.user.name}` : 'Start learning'}
    </h1>
    <p class="learn-sub">What would you like to learn today?</p>
  </header>

  {#if !data.user}
    <AlertBanner
      tone="info"
      title="Exploring as a guest"
      message="You can try lessons right away. Create a free account anytime to save your progress across devices."
    >
      {#snippet action()}
        <Button variant="outline" size="sm" href="/signup">Create Account</Button>
      {/snippet}
    </AlertBanner>
  {/if}

  <div class="lesson-card">
    <div class="lesson-card__meta">Foundations of Mathematics | Stage 1 | Lesson 1</div>
    <div class="lesson-card__head">
      <h2 class="lesson-card__title">Subitizing</h2>
      <Badge tone="brand-soft" size="sm" label="Ready" />
    </div>
    <p class="lesson-card__desc">
      Recognize small quantities at a glance without counting one by one.
    </p>
  </div>
</section>

<style>
  .learn-shell {
    width: 100%;
    max-width: 960px;
    margin: 0 auto;
    padding: 8px 0 48px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .learn-head {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .learn-title {
    font-family: var(--font-display);
    font-size: 32px;
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .learn-sub {
    font-size: 15px;
    color: var(--color-text-secondary);
  }

  .lesson-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-brand-focus-border);
    border-radius: var(--radius-lg);
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .lesson-card__meta {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
  }

  .lesson-card__head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .lesson-card__title {
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 700;
    color: var(--color-text);
  }

  .lesson-card__desc {
    font-size: 14.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }
</style>
