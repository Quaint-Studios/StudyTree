<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import type { AgeBand } from '#lib/domain/auth/index.ts';
  import { resolveSignupRoleGroup } from '#lib/domain/analytics/index.ts';
  import { analytics } from '#lib/client/analytics.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import AgeBandSelector from '#lib/components/molecules/AgeBandSelector.svelte';
  import RoleOptionCard from '#lib/components/molecules/RoleOptionCard.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let displayName = $state('');
  let email = $state('');
  let password = $state('');
  let ageBand = $state<AgeBand | ''>('');
  let guardianConfirmed = $state(false);
  let parentRole = $state(false);
  let instructorRole = $state(false);
  let submitting = $state(false);

  $effect(() => {
    if (form?.values) {
      displayName = form.values.displayName;
      email = form.values.email;
      ageBand = (form.values.ageBand as AgeBand | '') ?? '';
      guardianConfirmed = Boolean(form.values.guardianConfirmed);
      parentRole = Boolean(form.values.parent);
      instructorRole = Boolean(form.values.instructor);
    }
  });

  const redirectTo = $derived(form?.values?.redirectTo ?? data.redirectTo);
  const fieldErrors = $derived((form?.errors ?? {}) as Record<string, string>);
</script>

<SeoHead
  title="Create Free Account | StudyTree"
  description="Create a free StudyTree account to save progress across devices. No ads, no subscriptions, and privacy-first youth protection."
  path="/signup"
  robots="noindex, follow"
  image={OG_IMAGES.general}
/>

<section class="auth-page">
  <div class="auth-card">
    <header class="auth-card__head">
      <h1 class="auth-card__title">Create your free account</h1>
      <p class="auth-card__sub">
        Save your progress across devices and pick up right where you left off.
      </p>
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
        const submittedAgeBand = ageBand;
        const submittedParent = parentRole;
        const submittedInstructor = instructorRole;
        return async ({ result, update }) => {
          if (result.type === 'redirect' && submittedAgeBand === '18_plus') {
            analytics.track('Signup Completed', {
              role_group: resolveSignupRoleGroup({
                parent: submittedParent,
                instructor: submittedInstructor,
              }),
            });
          }
          await update();
          submitting = false;
        };
      }}
    >
      <input type="hidden" name="redirectTo" value={redirectTo} />

      <TextField
        id="signup-name"
        name="displayName"
        label="Display name"
        bind:value={displayName}
        placeholder="First name or nickname"
        hint="Shown in your menu. You do not need to use your full legal name."
        error={fieldErrors.displayName}
        autocomplete="nickname"
        maxlength={80}
        required
      />

      <TextField
        id="signup-email"
        name="email"
        type="email"
        label="Email"
        bind:value={email}
        placeholder="you@example.com"
        error={fieldErrors.email}
        autocomplete="email"
        maxlength={254}
        required
      />

      <TextField
        id="signup-password"
        name="password"
        type="password"
        label="Password"
        bind:value={password}
        placeholder="At least 8 characters"
        hint="Use at least 8 characters."
        error={fieldErrors.password}
        autocomplete="new-password"
        maxlength={128}
        required
      />

      <AgeBandSelector
        bind:value={ageBand}
        bind:guardianConfirmed
        error={fieldErrors.ageBand}
        confirmError={fieldErrors.guardianConfirmed}
      />

      <hr class="auth-divider" />

      <div class="roles-section">
        <div class="roles-section__head">
          <h2 class="roles-section__title">Optional extra roles</h2>
          <p class="roles-section__hint">
            Every account includes Learner access. You can also turn on Parent or Instructor tools
            now or later.
          </p>
        </div>

        <div class="roles-section__list">
          <RoleOptionCard
            role="parent"
            title="Parent"
            description="Support a younger learner and follow along with their progress."
            bind:checked={parentRole}
          />
          <RoleOptionCard
            role="instructor"
            title="Instructor"
            description="Organize lessons, review tracks, and guide learners in a classroom or study group."
            bind:checked={instructorRole}
          />
        </div>
      </div>

      <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
        {submitting ? 'Creating account...' : 'Create Account'}
      </Button>
    </form>

    <footer class="auth-card__foot">
      <span>Already have an account?</span>
      <a class="auth-card__link" href={resolve('/login')}>Sign In</a>
    </footer>
  </div>
</section>

<style>
  .auth-page {
    width: 100%;
    max-width: 496px;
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

  .auth-divider {
    border: none;
    border-top: 1px solid var(--color-border-subtle);
    margin: 2px 0;
  }

  .roles-section {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .roles-section__head {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .roles-section__title {
    font-family: var(--font-sans);
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
  }

  .roles-section__hint {
    font-size: 13px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .roles-section__list {
    display: flex;
    flex-direction: column;
    gap: 10px;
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
