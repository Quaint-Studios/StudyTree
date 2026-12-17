<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import ActionCardShell from '#lib/components/molecules/ActionCardShell.svelte';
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

{#if form?.unsubscribed}
  <ActionCardShell
    headingId="unsub-heading"
    maxWidth="md"
    as="article"
    badgeTone="success"
    badgeLabel="Email alerts off"
    title="Email notifications turned off"
    body="We will no longer email you about replies to this conversation. You can still view the thread or turn alerts back on anytime inside StudyTree."
  >
    <div class="action-card__actions">
      <Button variant="primary" size="md" href={resolve('/feedback')}>Open Feedback Inbox</Button>
      <Button variant="outline" size="md" href={resolve('/')}>Go to StudyTree</Button>
    </div>
  </ActionCardShell>
{:else if data.status === 'ready'}
  <ActionCardShell
    headingId="unsub-heading"
    maxWidth="md"
    as="article"
    title="Turn off feedback email notifications?"
    body="Click below to stop receiving email alerts when the StudyTree team replies to your feedback conversation. You can still read and send notes anytime inside StudyTree."
  >
    {#if form?.error}
      <AlertBanner tone="error" compact message={form.error} />
    {/if}

    <form
      method="POST"
      class="action-card__form"
      use:enhance={() => {
        submitting = true;
        return async ({ update }) => {
          await update({ reset: false });
          submitting = false;
        };
      }}
    >
      <input type="hidden" name="token" value={data.token} />

      <div class="action-card__actions">
        <Button type="submit" variant="primary" size="md" disabled={submitting}>
          {submitting ? 'Turning off...' : 'Turn off email notifications'}
        </Button>
        <Button variant="outline" size="md" href={resolve('/feedback')}>Keep them on</Button>
      </div>
    </form>
  </ActionCardShell>
{:else}
  <ActionCardShell
    headingId="unsub-heading"
    maxWidth="md"
    as="article"
    badgeTone="warning"
    badgeLabel="Invalid or expired link"
    title="This turn-off link is invalid or expired"
    body="This notification link may have expired or already been replaced by a newer email. You can turn email alerts off anytime inside your StudyTree feedback inbox."
  >
    <div class="action-card__actions">
      <Button variant="primary" size="md" href={resolve('/feedback')}>Open Feedback Inbox</Button>
    </div>
  </ActionCardShell>
{/if}
