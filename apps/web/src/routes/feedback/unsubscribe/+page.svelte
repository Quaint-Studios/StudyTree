<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let submitting = $state(false);
</script>

<SeoHead
  title="Feedback Email Notifications | StudyTree"
  description="Turn off email notifications for a StudyTree feedback conversation."
  path="/feedback/unsubscribe"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<section class="unsub-page" aria-labelledby="unsub-heading">
  <article class="unsub-card">
    {#if form?.unsubscribed}
      <div class="unsub-card__badge">
        <Badge tone="success" size="sm" label="Email alerts off" />
      </div>
      <h1 id="unsub-heading" class="unsub-card__title">Email notifications turned off</h1>
      <p class="unsub-card__body">
        We will no longer email you about replies to this conversation. You can still view the
        thread or turn alerts back on anytime inside StudyTree.
      </p>
      <div class="unsub-card__actions">
        <Button variant="primary" size="md" href={resolve('/feedback')}>Open Feedback Inbox</Button>
        <Button variant="outline" size="md" href={resolve('/')}>Go to StudyTree</Button>
      </div>
    {:else if data.status === 'ready'}
      <h1 id="unsub-heading" class="unsub-card__title">Turn off feedback email notifications?</h1>
      <p class="unsub-card__body">
        Click below to stop receiving email alerts when the StudyTree team replies to your feedback
        conversation. You can still read and send notes anytime inside StudyTree.
      </p>

      {#if form?.error}
        <AlertBanner tone="error" compact message={form.error} />
      {/if}

      <form
        method="POST"
        class="unsub-card__form"
        use:enhance={() => {
          submitting = true;
          return async ({ update }) => {
            await update({ reset: false });
            submitting = false;
          };
        }}
      >
        <input type="hidden" name="token" value={data.token} />

        <div class="unsub-card__actions">
          <Button type="submit" variant="primary" size="md" disabled={submitting}>
            {submitting ? 'Turning off...' : 'Turn off email notifications'}
          </Button>
          <Button variant="outline" size="md" href={resolve('/feedback')}>Keep them on</Button>
        </div>
      </form>
    {:else}
      <div class="unsub-card__badge">
        <Badge tone="warning" size="sm" label="Invalid or expired link" />
      </div>
      <h1 id="unsub-heading" class="unsub-card__title">This turn-off link is invalid or expired</h1>
      <p class="unsub-card__body">
        This notification link may have expired or already been replaced by a newer email. You can
        turn email alerts off anytime inside your StudyTree feedback inbox.
      </p>
      <div class="unsub-card__actions">
        <Button variant="primary" size="md" href={resolve('/feedback')}>Open Feedback Inbox</Button>
      </div>
    {/if}
  </article>
</section>

<style>
  .unsub-page {
    width: 100%;
    max-width: 540px;
    margin: 24px auto 40px;
  }

  .unsub-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 28px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .unsub-card__badge {
    display: flex;
  }

  .unsub-card__title {
    font-family: var(--font-display);
    font-size: 24px;
    font-weight: 700;
    line-height: 1.22;
    letter-spacing: -0.02em;
    color: var(--color-text);
  }

  .unsub-card__body {
    font-size: 14.5px;
    line-height: 1.6;
    color: var(--color-text-secondary);
  }

  .unsub-card__form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .unsub-card__actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 4px;
  }

  @media (max-width: 640px) {
    .unsub-card {
      padding: 22px;
    }

    .unsub-card__actions :global(.btn) {
      width: 100%;
    }
  }
</style>
