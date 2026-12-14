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

  let confirming = $state(false);
</script>

<SeoHead
  title="Confirm Parental Consent | StudyTree"
  description="Confirm household parental consent for under-13 StudyTree learning profiles."
  path="/family/consent"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<section class="consent-page" aria-labelledby="consent-heading">
  <div class="consent-card">
    {#if data.consentStatus === 'active'}
      <div class="consent-card__badge">
        <Badge tone="brand-soft" size="sm" label="Consent active" />
      </div>
      <h1 id="consent-heading" class="consent-card__title">Parental consent is already active</h1>
      <p class="consent-card__body">
        Your household parental consent is confirmed. You can add child learning profiles, export
        progress, or manage exit lock settings from your Family page.
      </p>
      <div class="consent-card__actions">
        <Button variant="primary" size="md" href={resolve('/family')}>Open Family Dashboard</Button>
      </div>
    {:else if !data.hasToken}
      <div class="consent-card__badge">
        <Badge tone="warning" size="sm" label="Invalid or expired link" />
      </div>
      <h1 id="consent-heading" class="consent-card__title">
        This confirmation link is incomplete or expired
      </h1>
      <p class="consent-card__body">
        Open the latest parental consent email from StudyTree, or request a fresh confirmation email
        from your Family page.
      </p>
      <div class="consent-card__actions">
        <Button variant="primary" size="md" href={resolve('/family')}>Return to Family Page</Button>
      </div>
    {:else}
      <div class="consent-card__badge">
        <Badge tone="info" size="sm" label="COPPA Confirmation" />
      </div>
      <h1 id="consent-heading" class="consent-card__title">Confirm parental consent</h1>
      <p class="consent-card__body">
        Confirming enables under-13 child learning profiles inside your private StudyTree database
        with zero ads, zero child analytics, and instant export or deletion controls.
      </p>

      {#if form?.error}
        <AlertBanner tone="error" compact message={form.error} />
      {/if}

      <form
        method="POST"
        class="consent-card__form"
        use:enhance={() => {
          confirming = true;
          return async ({ update }) => {
            await update({ reset: false });
            confirming = false;
          };
        }}
      >
        <input type="hidden" name="token" value={data.token} />

        <div class="consent-card__actions">
          <Button type="submit" variant="primary" size="md" disabled={confirming}>
            {confirming ? 'Confirming...' : 'Confirm parental consent'}
          </Button>
          <Button variant="outline" size="md" href={resolve('/family')}>Cancel</Button>
        </div>
      </form>
    {/if}
  </div>
</section>

<style>
  .consent-page {
    width: 100%;
    max-width: 520px;
    margin: 24px auto 40px;
  }

  .consent-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 28px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .consent-card__badge {
    display: flex;
  }

  .consent-card__title {
    font-family: var(--font-display);
    font-size: 24px;
    font-weight: 700;
    line-height: 1.22;
    letter-spacing: -0.02em;
    color: var(--color-text);
  }

  .consent-card__body {
    font-size: 14.5px;
    line-height: 1.58;
    color: var(--color-text-secondary);
  }

  .consent-card__form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .consent-card__actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 4px;
  }

  @media (max-width: 640px) {
    .consent-card {
      padding: 22px;
    }

    .consent-card__actions :global(.btn) {
      width: 100%;
    }
  }
</style>
