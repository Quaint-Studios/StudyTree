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

  let password = $state('');
  let confirmPassword = $state('');
  let submitting = $state(false);

  const fieldErrors = $derived((form?.errors ?? {}) as Record<string, string>);
  const subtitle = $derived(
    data.hasToken
      ? 'Set a new password to regain access to your StudyTree account.'
      : 'This password reset link is missing or invalid.',
  );
</script>

<SeoHead
  title="Choose New Password | StudyTree"
  description="Set a new password for your StudyTree account."
  path="/reset-password"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<AuthCardShell title="Choose a new password" {subtitle}>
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
  {:else}
    <AlertBanner
      tone="error"
      message="This password reset link is invalid or has expired. Request a new link to set a new password."
    />

    <Button href={resolve('/forgot-password')} variant="primary" size="lg" fullWidth>
      Request a new reset link
    </Button>
  {/if}

  {#snippet footer()}
    {#if data.hasToken}
      <a class="auth-card__link" href={resolve('/forgot-password')}>Request a new reset link</a>
    {:else}
      <a class="auth-card__link" href={resolve('/login')}>Back to sign in</a>
    {/if}
  {/snippet}
</AuthCardShell>
