<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let submitting = $state(false);

  const isVerified = $derived(Boolean(form?.verified || data.alreadyVerified));
</script>

<SeoHead
  title="Verify Email | StudyTree"
  description="Confirm your email address for your StudyTree account."
  path="/verify-email"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<section class="auth-page">
  <div class="auth-card">
    <header class="auth-card__head">
      <h1 class="auth-card__title">
        {#if isVerified}
          Email verified
        {:else}
          Verify your email
        {/if}
      </h1>
      <p class="auth-card__sub">
        {#if isVerified}
          Your email address has been confirmed for your StudyTree account.
        {:else if data.hasToken}
          Confirm your email address below to finish verification.
        {:else}
          This verification link is missing or invalid.
        {/if}
      </p>
    </header>

    {#if isVerified}
      <AlertBanner tone="success" message="Your email address is verified." />

      <div class="auth-actions">
        <Button href={resolve('/learn')} variant="primary" size="lg" fullWidth>
          Continue Learning
        </Button>
        <Button href={resolve('/account')} variant="outline" size="lg" fullWidth>
          Account Settings
        </Button>
      </div>
    {:else if data.hasToken}
      {#if form?.verifyError}
        <AlertBanner tone="error" compact message={form.verifyError} />
      {/if}

      <form
        method="POST"
        class="auth-form"
        use:enhance={() => {
          submitting = true;
          return async ({ update }) => {
            await update();
            submitting = false;
          };
        }}
      >
        <input type="hidden" name="token" value={data.token} />

        <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
          {submitting ? 'Confirming email...' : 'Confirm Email Address'}
        </Button>
      </form>

      <footer class="auth-card__foot">
        <span>Need a new link?</span>
        <a class="auth-card__link" href={resolve('/account')}>Account Settings</a>
        <span>or</span>
        <a class="auth-card__link" href={resolve('/login')}>Sign In</a>
      </footer>
    {:else}
      <AlertBanner
        tone="info"
        message="This verification link is missing, invalid, or has expired. Visit your account settings or sign in to request a fresh verification email."
      />

      <div class="auth-actions">
        <Button href={resolve('/account')} variant="primary" size="lg" fullWidth>
          Account Settings
        </Button>
        <Button href={resolve('/login')} variant="outline" size="lg" fullWidth>Sign In</Button>
      </div>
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

  .auth-form,
  .auth-actions {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .auth-card__foot {
    padding-top: 18px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    flex-wrap: wrap;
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
