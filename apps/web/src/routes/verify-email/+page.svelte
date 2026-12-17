<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import AuthCardShell from '#lib/components/molecules/AuthCardShell.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let submitting = $state(false);

  const isVerified = $derived(Boolean(form?.verified || data.alreadyVerified));
  const title = $derived(isVerified ? 'Email verified' : 'Verify your email');
  const subtitle = $derived(
    isVerified
      ? 'Your email address has been confirmed for your StudyTree account.'
      : data.hasToken
        ? 'Confirm your email address below to finish verification.'
        : 'This verification link is missing or invalid.',
  );
  const showFooter = $derived(!isVerified && data.hasToken);
</script>

<SeoHead
  title="Verify Email | StudyTree"
  description="Confirm your email address for your StudyTree account."
  path="/verify-email"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

{#snippet verifyFooter()}
  <span>Need a new link?</span>
  <a class="auth-card__link" href={resolve('/account')}>Account Settings</a>
  <span>or</span>
  <a class="auth-card__link" href={resolve('/login')}>Sign In</a>
{/snippet}

<AuthCardShell {title} {subtitle} footer={showFooter ? verifyFooter : undefined}>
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
</AuthCardShell>
