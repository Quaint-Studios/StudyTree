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

  let email = $state('');
  let password = $state('');
  let submitting = $state(false);

  $effect(() => {
    if (form?.values?.email) {
      email = form.values.email;
    }
  });

  const redirectTo = $derived(form?.values?.redirectTo ?? data.redirectTo);
</script>

<SeoHead
  title="Sign In | StudyTree"
  description="Sign in to your StudyTree account to sync learning progress and preferences across devices."
  path="/login"
  robots="noindex, follow"
  image={OG_IMAGES.general}
/>

<section class="auth-page">
  <div class="auth-card">
    <header class="auth-card__head">
      <h1 class="auth-card__title">Welcome back</h1>
      <p class="auth-card__sub">Sign in to continue your learning path.</p>
    </header>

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
      <input type="hidden" name="redirectTo" value={redirectTo} />

      <TextField
        id="login-email"
        name="email"
        type="email"
        label="Email"
        bind:value={email}
        placeholder="you@example.com"
        invalid={Boolean(form?.formError)}
        autocomplete="email"
        maxlength={254}
        required
      />

      <TextField
        id="login-password"
        name="password"
        type="password"
        label="Password"
        bind:value={password}
        placeholder="Password"
        invalid={Boolean(form?.formError)}
        autocomplete="current-password"
        maxlength={128}
        required
      />

      <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
        {submitting ? 'Signing in...' : 'Sign In'}
      </Button>
    </form>

    <footer class="auth-card__foot">
      <span>New to StudyTree?</span>
      <a class="auth-card__link" href={resolve('/signup')}>Create an account</a>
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
    gap: 6px;
    flex-wrap: wrap;
    font-size: 14px;
    color: var(--color-text-secondary);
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
