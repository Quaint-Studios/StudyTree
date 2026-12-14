<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import type { ActionData } from './$types';

  type Props = {
    form: ActionData;
  };

  let { form }: Props = $props();

  let email = $state(untrack(() => form?.email ?? ''));
  let submitting = $state(false);

  $effect(() => {
    if (form?.email !== undefined) {
      email = form.email;
    }
  });
</script>

<SeoHead
  title="Reset Password | StudyTree"
  description="Request a password reset link for your StudyTree account."
  path="/forgot-password"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<section class="auth-page">
  <div class="auth-card">
    <header class="auth-card__head">
      <h1 class="auth-card__title">Reset your password</h1>
      <p class="auth-card__sub">
        Enter the email address for your account and we will send a password reset link.
      </p>
    </header>

    {#if form?.formError}
      <AlertBanner tone="error" compact message={form.formError} />
    {:else if form?.submitted}
      <AlertBanner
        tone="success"
        message={form.message ??
          'If an account exists for that email, we sent a password reset link.'}
      />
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
      <TextField
        id="forgot-password-email"
        name="email"
        type="email"
        label="Email"
        bind:value={email}
        placeholder="you@example.com"
        error={form?.emailError}
        autocomplete="email"
        maxlength={254}
        disabled={submitting}
        required
      />

      <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
        {submitting ? 'Sending reset link...' : 'Send Reset Link'}
      </Button>
    </form>

    <footer class="auth-card__foot">
      <a class="auth-card__link" href={resolve('/login')}>Back to sign in</a>
    </footer>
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
