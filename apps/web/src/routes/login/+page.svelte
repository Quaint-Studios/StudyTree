<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';
  import AuthCardShell from '#lib/components/molecules/AuthCardShell.svelte';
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

<AuthCardShell
  title="Welcome back"
  subtitle="Sign in to continue your learning path."
  footerLayout="stack"
>
  {#if form?.formError}
    <AlertBanner tone="error" compact message={form.formError} />
  {:else if data.passwordReset}
    <AlertBanner
      tone="success"
      compact
      message="Your password has been reset. You can sign in with your new password."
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

    <div class="password-field">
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
      <div class="password-field__meta">
        <a class="auth-card__link auth-card__link--sm" href={resolve('/forgot-password')}>
          Forgot password?
        </a>
      </div>
    </div>

    <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
      {submitting ? 'Signing in...' : 'Sign In'}
    </Button>
  </form>

  {#snippet footer()}
    <div class="auth-card__foot-row">
      <span>New to StudyTree?</span>
      <a class="auth-card__link" href={resolve('/signup')}>Create an account</a>
    </div>
    <p class="auth-card__support">
      Need help with your account?<br />
      Email
      <a class="auth-card__support-link" href="mailto:contact@studytree.org">
        contact@studytree.org
      </a>
      for account help, or
      <a class="auth-card__support-link" href="mailto:privacy@studytree.org">
        privacy@studytree.org
      </a>
      to request account deletion.
    </p>
  {/snippet}
</AuthCardShell>

<style>
  .password-field {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .password-field__meta {
    display: flex;
    justify-content: flex-end;
  }

  .auth-card__link--sm {
    font-size: 13px;
  }

  .auth-card__foot-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .auth-card__support {
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--color-text-muted);
    max-width: 38ch;
  }

  .auth-card__support-link {
    font-weight: 500;
    color: var(--color-text-secondary);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .auth-card__support-link:hover {
    color: var(--color-text);
  }

  .auth-card__support-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }
</style>
