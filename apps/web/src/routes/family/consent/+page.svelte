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

  let confirming = $state(false);
</script>

<SeoHead
  title="Confirm Parental Consent | StudyTree"
  description="Confirm household parental consent for under-13 StudyTree learning profiles."
  path="/family/consent"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

{#if data.consentStatus === 'active'}
  <ActionCardShell
    headingId="consent-heading"
    badgeTone="brand-soft"
    badgeLabel="Consent active"
    title="Parental consent is already active"
    body="Your household parental consent is confirmed. You can add child learning profiles, export progress, or manage exit lock settings from your Family page."
  >
    <div class="action-card__actions">
      <Button variant="primary" size="md" href={resolve('/family')}>Open Family Dashboard</Button>
    </div>
  </ActionCardShell>
{:else if !data.hasToken}
  <ActionCardShell
    headingId="consent-heading"
    badgeTone="warning"
    badgeLabel="Invalid or expired link"
    title="This confirmation link is incomplete or expired"
    body="Open the latest parental consent email from StudyTree, or request a fresh confirmation email from your Family page."
  >
    <div class="action-card__actions">
      <Button variant="primary" size="md" href={resolve('/family')}>Return to Family Page</Button>
    </div>
  </ActionCardShell>
{:else}
  <ActionCardShell
    headingId="consent-heading"
    badgeTone="info"
    badgeLabel="COPPA Confirmation"
    title="Confirm parental consent"
    body="Confirming enables under-13 child learning profiles inside your private StudyTree database with zero ads, zero child analytics, and instant export or deletion controls."
  >
    {#if form?.error}
      <AlertBanner tone="error" compact message={form.error} />
    {/if}

    <form
      method="POST"
      class="action-card__form"
      use:enhance={() => {
        confirming = true;
        return async ({ update }) => {
          await update({ reset: false });
          confirming = false;
        };
      }}
    >
      <input type="hidden" name="token" value={data.token} />

      <p class="consent-privacy-note">
        Review our
        <a href={resolve('/privacy')} class="consent-privacy-link">Privacy Policy</a>
        before confirming.
      </p>

      <div class="action-card__actions">
        <Button type="submit" variant="primary" size="md" disabled={confirming}>
          {confirming ? 'Confirming...' : 'Confirm parental consent'}
        </Button>
        <Button variant="outline" size="md" href={resolve('/family')}>Cancel</Button>
      </div>
    </form>
  </ActionCardShell>
{/if}

<style>
  .consent-privacy-note {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
    margin: 0 0 12px;
  }

  .consent-privacy-link {
    color: var(--color-brand-subtle-fg);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 2px;
  }
</style>
