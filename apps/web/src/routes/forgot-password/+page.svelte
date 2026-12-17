<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';
  import AuthCardShell from '#lib/components/molecules/AuthCardShell.svelte';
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

<AuthCardShell
  title="Reset your password"
  subtitle="Enter the email address for your account and we will send a password reset link."
>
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

  {#snippet footer()}
    <a class="auth-card__link" href={resolve('/login')}>Back to sign in</a>
  {/snippet}
</AuthCardShell>
