<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SectionCard from '#lib/components/molecules/SectionCard.svelte';

  type Props = {
    emailVerified: boolean;
    parentEmail: string;
    consentStatus: 'none' | 'pending';
    maxChildren: number;
    busyAction: string | null;
    onBusyChange: (action: string | null) => void;
    requestConsentError: string | null;
    requestConsentMessage: string | null;
    resendConsentError: string | null;
    resendConsentMessage: string | null;
    cancelConsentError: string | null;
    cancelConsentMessage: string | null;
    revokeConsentMessage: string | null;
  };

  let {
    emailVerified,
    parentEmail,
    consentStatus,
    maxChildren,
    busyAction,
    onBusyChange,
    requestConsentError,
    requestConsentMessage,
    resendConsentError,
    resendConsentMessage,
    cancelConsentError,
    cancelConsentMessage,
    revokeConsentMessage,
  }: Props = $props();

  let consentAgreed = $state(false);
</script>

{#if !emailVerified}
  <SectionCard
    elevated
    headingId="verify-email-heading"
    title="Verify your adult email first"
    description="Federal children's privacy rules require a verified parent or guardian email before creating under-13 profiles."
  >
    {#snippet headerAction()}
      <Badge tone="warning" size="sm" label="Email not verified" />
    {/snippet}

    <AlertBanner tone="warning">
      <span>
        Please verify <strong>{parentEmail}</strong> from your Account Settings page, then return here
        to review the parental notice.
      </span>
      {#snippet action()}
        <Button variant="outline" size="sm" href={resolve('/account')}>Account Settings</Button>
      {/snippet}
    </AlertBanner>
  </SectionCard>
{:else if consentStatus === 'none'}
  {#if revokeConsentMessage}
    <AlertBanner tone="success" compact message={revokeConsentMessage} />
  {:else if cancelConsentMessage}
    <AlertBanner tone="info" compact message={cancelConsentMessage} />
  {/if}

  <SectionCard
    elevated
    headingId="direct-notice-heading"
    title="Parental Consent Notice (Under-13 Learning Profiles)"
    description="One-time household consent covering up to {maxChildren} child sub-profiles under your verified adult account."
  >
    {#snippet headerAction()}
      <Badge tone="info" size="sm" label="COPPA Direct Notice" />
    {/snippet}

    <ul class="notice-list">
      <li>
        <strong>What we store:</strong> Only the non-email nickname you choose, a preset botanical icon
        and color, and calm lesson completion status inside your private, isolated StudyTree database.
      </li>
      <li>
        <strong>What we never collect or share:</strong> No child email addresses, photos, ads, behavioral
        tracking, third-party data sharing, or analytics while a child profile is active.
      </li>
      <li>
        <strong>How Email-Plus verification works:</strong> We email a verification link to
        <strong>{parentEmail}</strong> (valid for 72 hours; unconfirmed requests are deleted automatically
        within 96 hours). After you confirm, we send a follow-up notice 12 to 36 hours later summarizing
        how to review, export, or delete child profiles at any time.
      </li>
      <li>
        <strong>Your rights, Privacy Policy &amp; contact:</strong> Read our full
        <a class="section-card__link" href={resolve('/privacy')}>Privacy Policy</a> for complete
        children's privacy and retention details. You can review, export, or delete any child
        profile or revoke family consent anytime in Family Settings, by emailing
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a class="section-card__link" href="mailto:privacy@studytree.org">privacy@studytree.org</a>,
        or by leaving a message at
        <a class="section-card__link" href="tel:+18137733339">+1 (813) 773-3339</a>
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
        (Quaint Studios LLC, 5004 E Fowler Ave, Ste C #349, Tampa, FL 33617, United States).
      </li>
    </ul>

    {#if requestConsentError}
      <AlertBanner tone="error" compact message={requestConsentError} />
    {/if}

    <form
      method="POST"
      action="?/requestConsent"
      class="section-card__form"
      use:enhance={() => {
        onBusyChange('requestConsent');
        return async ({ update }) => {
          await update({ reset: false });
          onBusyChange(null);
        };
      }}
    >
      <label class="section-card__check">
        <input
          type="checkbox"
          name="agreed"
          value="on"
          bind:checked={consentAgreed}
          disabled={busyAction === 'requestConsent'}
        />
        <span>
          I am the parent or legal guardian, I have read this notice, and I request a parental
          consent confirmation email to enable under-13 learning profiles on my account.
        </span>
      </label>

      <div class="section-card__actions">
        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={!consentAgreed || busyAction === 'requestConsent'}
        >
          {busyAction === 'requestConsent'
            ? 'Sending confirmation email...'
            : 'Send consent confirmation email'}
        </Button>
        {#if !consentAgreed}
          <span class="section-card__hint">Check the box above to enable sending</span>
        {/if}
      </div>
    </form>
  </SectionCard>
{:else}
  <SectionCard
    elevated
    headingId="pending-consent-heading"
    title="Check your email to confirm parental consent"
  >
    {#snippet description()}
      We sent a confirmation link to <strong>{parentEmail}</strong>.
    {/snippet}
    {#snippet headerAction()}
      <Badge tone="warning" size="sm" label="Pending confirmation" />
    {/snippet}

    <AlertBanner
      tone="info"
      message="Open the verification link in your email to activate child profiles. Verification links expire after 72 hours, and unconfirmed requests are deleted automatically within 96 hours."
    />

    {#if resendConsentError}
      <AlertBanner tone="error" compact message={resendConsentError} />
    {:else if cancelConsentError}
      <AlertBanner tone="error" compact message={cancelConsentError} />
    {:else if resendConsentMessage}
      <AlertBanner tone="success" compact message={resendConsentMessage} />
    {:else if requestConsentMessage}
      <AlertBanner tone="success" compact message={requestConsentMessage} />
    {/if}

    <div class="section-card__actions">
      <form
        method="POST"
        action="?/resendConsent"
        use:enhance={() => {
          onBusyChange('resendConsent');
          return async ({ update }) => {
            await update({ reset: false });
            onBusyChange(null);
          };
        }}
      >
        <Button type="submit" variant="outline" size="sm" disabled={busyAction !== null}>
          {busyAction === 'resendConsent' ? 'Sending...' : 'Resend email'}
        </Button>
      </form>

      <form
        method="POST"
        action="?/cancelConsent"
        use:enhance={() => {
          onBusyChange('cancelConsent');
          return async ({ update }) => {
            await update({ reset: false });
            onBusyChange(null);
          };
        }}
      >
        <Button type="submit" variant="danger-outline" size="sm" disabled={busyAction !== null}>
          {busyAction === 'cancelConsent' ? 'Canceling...' : 'Cancel request'}
        </Button>
      </form>
    </div>
  </SectionCard>
{/if}

<style>
  .notice-list {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .notice-list strong {
    color: var(--color-text);
  }
</style>
