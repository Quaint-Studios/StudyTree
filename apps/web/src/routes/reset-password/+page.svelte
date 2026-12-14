<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let password = $state('');
  let confirmPassword = $state('');
  let submitting = $state(false);

  const fieldErrors = $derived((form?.errors ?? {}) as Record<string, string>);
</script>

<SeoHead
  title="Choose New Password | StudyTree"
  description="Set a new password for your StudyTree account."
  path="/reset-password"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<section class="auth-page">
  <div class="auth-card">
    <header class="auth-card__head">
      <h1 class="auth-card__title">Choose a new password</h1>
      <p class="auth-card__sub">
        {#if data.hasToken}
          Set a new password to regain access to your StudyTree account.
        {:else}
          This password reset link is missing or invalid.
        {/if}
      </p>
    </header>

    {#if data.hasToken}
      {#if form?.formError}
        <AlertBanner tone="error" compact message={form.formError} />
      {/if}

      <form
        method="POST"
        class="auth-form"
        novalidate
        use:enhance={() => {
          submitting = true;
          return async ({ update }) => {
            await update();
            submitting = false;
          };
        }}
      >
        <input type="hidden" name="token" value={data.token} />

        <TextField
          id="reset-new-password"
          name="password"
          type="password"
          label="New password"
          bind:value={password}
          placeholder="At least 8 characters"
          hint="Use at least 8 characters."
          error={fieldErrors.password}
          autocomplete="new-password"
          maxlength={128}
          disabled={submitting}
          required
        />

        <TextField
          id="reset-confirm-password"
          name="confirmPassword"
          type="password"
          label="Confirm new password"
          bind:value={confirmPassword}
          placeholder="Re-enter your new password"
          error={fieldErrors.confirmPassword}
          autocomplete="new-password"
          maxlength={128}
          disabled={submitting}
          required
        />

        <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
          {submitting ? 'Resetting password...' : 'Reset Password'}
        </Button>
      </form>

      <footer class="auth-card__foot">
        <a class="auth-card__link" href={resolve('/forgot-password')}>Request a new reset link</a>
      </footer>
    {:else}
      <AlertBanner
        tone="error"
        message="This password reset link is invalid or has expired. Request a new link to set a new password."
      />

      <Button href={resolve('/forgot-password')} variant="primary" size="lg" fullWidth>
        Request a new reset link
      </Button>

      <footer class="auth-card__foot">
        <a class="auth-card__link" href={resolve('/login')}>Back to sign in</a>
      </footer>
    {/if}
  </div>
</section>

<style>
  .auth-page {
    width: 100%;
    max-width: 440px;
    margin: 0 auto;
    padding: 16px 0 32px;
  }

  .auth-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 32px;
    box-shadow: var(--shadow-sm);
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .auth-card__head {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .auth-card__title {
    font-family: var(--font-display);
    font-size: 28px;
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .auth-card__sub {
    font-size: 14.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .auth-form {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .auth-card__foot {
    padding-top: 18px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    color: var(--color-text-secondary);
    text-align: center;
  }

  .auth-card__link {
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .auth-card__link:hover {
    opacity: 0.85;
  }

  .auth-card__link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  @media (max-width: 520px) {
    .auth-page {
      padding: 0 0 16px;
    }

    .auth-card {
      padding: 22px 18px;
      gap: 20px;
    }

    .auth-card__title {
      font-size: 24px;
    }
  }
</style>
