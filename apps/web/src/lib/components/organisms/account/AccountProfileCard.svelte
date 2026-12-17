<script lang="ts">
  import { enhance } from '$app/forms';
  import type { Role } from '#lib/domain/auth/index.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Avatar from '#lib/components/atoms/Avatar.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import { ROLE_BADGE_TONES, ROLE_LABELS } from '#lib/components/atoms/badge.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import SectionCard from '#lib/components/molecules/SectionCard.svelte';

  type Props = {
    name: string;
    email: string;
    emailVerified?: boolean;
    roles: readonly Role[];
    verifyError?: string;
    verifyMessage?: string;
  };

  let { name, email, emailVerified = false, roles, verifyError, verifyMessage }: Props = $props();

  let resendingVerification = $state(false);
</script>

<SectionCard ariaLabel="Profile identity">
  <div class="profile-row">
    <Avatar {name} {email} size="lg" />
    <div class="profile-meta">
      <div class="profile-name">{name}</div>
      <div class="profile-email">{email}</div>
      <div class="profile-roles">
        {#each roles as role (role)}
          <Badge tone={ROLE_BADGE_TONES[role]} size="sm" label={ROLE_LABELS[role]} />
        {/each}
      </div>
    </div>
  </div>

  <div class="section-card__divider" aria-hidden="true"></div>

  <div class="verification-section">
    <div class="verification-row">
      <div class="verification-row__info">
        <span class="verification-row__label">Email verification</span>
        {#if emailVerified}
          <Badge tone="brand-soft" size="sm" label="Verified" />
        {:else}
          <Badge tone="warning" size="sm" label="Not verified yet" />
        {/if}
      </div>

      {#if !emailVerified}
        <form
          method="POST"
          action="?/resendVerification"
          class="verification-form"
          use:enhance={() => {
            resendingVerification = true;
            return async ({ update }) => {
              await update({ reset: false });
              resendingVerification = false;
            };
          }}
        >
          <Button type="submit" variant="outline" size="sm" disabled={resendingVerification}>
            {resendingVerification ? 'Sending...' : 'Resend verification email'}
          </Button>
        </form>
      {/if}
    </div>

    {#if verifyError}
      <AlertBanner tone="error" compact message={verifyError} />
    {:else if verifyMessage}
      <AlertBanner tone="success" compact message={verifyMessage} />
    {/if}
  </div>
</SectionCard>

<style>
  .profile-row {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }

  .profile-meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    flex: 1 1 200px;
  }

  .profile-name {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--color-text);
  }

  .profile-email {
    font-size: 13.5px;
    color: var(--color-text-muted);
  }

  .profile-roles {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
  }

  .verification-section {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .verification-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .verification-row__info {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .verification-row__label {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--color-text);
  }

  .verification-form {
    display: inline-flex;
  }

  @media (max-width: 640px) {
    .verification-form,
    .verification-form :global(.btn) {
      width: 100%;
    }
  }
</style>
