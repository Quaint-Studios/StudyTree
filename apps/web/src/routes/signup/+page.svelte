<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import { CircleExclamationPoint } from '@lucide/svelte';
  import { isAgeBand, type AgeBand } from '#lib/domain/auth/index.ts';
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

  function resolveFormAgeBand(raw: unknown): AgeBand | '' {
    return isAgeBand(raw) ? raw : '';
  }

  const initialValues = untrack(() => form?.values);
  const initialAgeBand = resolveFormAgeBand(initialValues?.ageBand);

  let displayName = $state(initialValues?.displayName ?? '');
  let email = $state(initialValues?.email ?? '');
  let password = $state('');
  let ageBand = $state<AgeBand | ''>(initialAgeBand);
  let termsAccepted = $state(Boolean(initialValues?.termsAccepted));
  let parentRole = $state(initialAgeBand === '18_plus' && Boolean(initialValues?.parent));
  let instructorRole = $state(initialAgeBand === '18_plus' && Boolean(initialValues?.instructor));
  let submitting = $state(false);

  const isUnder13 = $derived(ageBand === 'under_13');
  const isTeen = $derived(ageBand === '13_to_17');
  const isAdult = $derived(ageBand === '18_plus');

  $effect(() => {
    if (form?.values) {
      displayName = form.values.displayName;
      email = form.values.email;
      const nextBand = resolveFormAgeBand(form.values.ageBand);
      ageBand = nextBand;
      termsAccepted = Boolean(form.values.termsAccepted);
      parentRole = nextBand === '18_plus' && Boolean(form.values.parent);
      instructorRole = nextBand === '18_plus' && Boolean(form.values.instructor);
    }
  });

  $effect(() => {
    if (ageBand !== '18_plus') {
      parentRole = false;
      instructorRole = false;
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
      use:enhance={({ cancel }) => {
        if (ageBand === 'under_13') {
          cancel();
          return;
        }
        submitting = true;
        const submittedAgeBand = ageBand;
        const submittedParent = submittedAgeBand === '18_plus' && parentRole;
        const submittedInstructor = submittedAgeBand === '18_plus' && instructorRole;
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

      <AgeBandSelector bind:value={ageBand} error={fieldErrors.ageBand} />

      {#if !isUnder13}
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

        {#if isAdult}
          <hr class="auth-divider" />

          <div class="roles-section">
            <div class="roles-section__head">
              <h2 class="roles-section__title">Optional extra roles</h2>
              <p class="roles-section__hint">
                Every account includes Learner access. You can also turn on Parent tools now, or opt
                in early to the Instructor role for upcoming educator tools.
              </p>
            </div>

            {#if fieldErrors.roles}
              <AlertBanner tone="error" compact message={fieldErrors.roles} />
            {/if}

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
                description="Opt in early for upcoming educator tools for classrooms and study groups (in development)."
                bind:checked={instructorRole}
              />
            </div>
          </div>
        {:else if fieldErrors.roles}
          <AlertBanner tone="error" compact message={fieldErrors.roles} />
        {/if}

        <div class="terms-consent">
          <label
            class="terms-consent__row {fieldErrors.termsAccepted
              ? 'terms-consent__row--error'
              : ''}"
            for="signup-terms-accepted"
          >
            <input
              id="signup-terms-accepted"
              class="terms-consent__input"
              type="checkbox"
              name="termsAccepted"
              value="on"
              bind:checked={termsAccepted}
              required
              aria-invalid={fieldErrors.termsAccepted ? 'true' : undefined}
              aria-describedby={fieldErrors.termsAccepted ? 'signup-terms-error' : undefined}
            />
            <span class="terms-consent__copy">
              <span>
                I agree to the
                <a class="terms-consent__link" href={resolve('/terms')}>Terms of Service</a>
                and acknowledge the
                <a class="terms-consent__link" href={resolve('/privacy')}>Privacy Policy</a>.
              </span>
              {#if isTeen}
                <span class="terms-consent__teen-note">
                  If you are 13 to 17, please review these with a parent or guardian before creating
                  an account.
                </span>
              {/if}
            </span>
          </label>

          {#if fieldErrors.termsAccepted}
            <p id="signup-terms-error" class="terms-consent__error" role="alert">
              <CircleExclamationPoint size={14} strokeWidth={2} aria-hidden="true" />
              <span>{fieldErrors.termsAccepted}</span>
            </p>
          {/if}
        </div>

        <Button type="submit" variant="primary" size="lg" fullWidth disabled={submitting}>
          {submitting ? 'Creating account...' : 'Create Account'}
        </Button>
      {/if}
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

  .terms-consent {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .terms-consent__row {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    min-height: 44px;
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border);
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text);
    cursor: pointer;
    transition:
      border-color var(--transition-fast),
      background-color var(--transition-fast);
  }

  .terms-consent__row--error {
    border-color: var(--color-error-border);
    background-color: var(--color-error-subtle);
  }

  .terms-consent__input {
    margin-top: 2px;
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    accent-color: var(--color-brand-border);
    cursor: pointer;
  }

  .terms-consent__input:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .terms-consent__copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .terms-consent__teen-note {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  .terms-consent__link {
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .terms-consent__link:hover {
    opacity: 0.85;
  }

  .terms-consent__link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  .terms-consent__error {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--color-error-fg);
  }

  .terms-consent__error :global(svg) {
    flex-shrink: 0;
    margin-top: 1px;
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

  @media (prefers-reduced-motion: reduce) {
    .terms-consent__row {
      transition: none;
    }
  }
</style>
