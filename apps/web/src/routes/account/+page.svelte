<script lang="ts">
  import { untrack } from 'svelte';
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import { Download, Shield } from '@lucide/svelte';
  import type { AgeBand, LearnLayout } from '#lib/domain/auth/index.ts';
  import type { ChildExitLockMode } from '#lib/domain/family/index.ts';
  import { LEARN_LAYOUT_OPTIONS } from '#lib/domain/curriculum/catalog.ts';
  import { setThemePreference, themeState } from '#lib/client/theme.svelte.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Avatar from '#lib/components/atoms/Avatar.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import { ROLE_BADGE_TONES, ROLE_LABELS } from '#lib/components/atoms/badge.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import SegmentedControl from '#lib/components/atoms/SegmentedControl.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';
  import ThemeSelector from '#lib/components/atoms/ThemeSelector.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import RoleOptionCard from '#lib/components/molecules/RoleOptionCard.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let learnLayout = $derived<LearnLayout>(
    (form?.learnLayout as LearnLayout | undefined) ?? data.learnLayout,
  );
  let parentChecked = $state(untrack(() => data.roles.includes('parent')));
  let instructorChecked = $state(untrack(() => data.roles.includes('instructor')));
  let savingRoles = $state(false);
  let resendingVerification = $state(false);
  let deleteExpanded = $state(untrack(() => Boolean(form?.deleteError)));
  let deletePassword = $state('');
  let deletingAccount = $state(false);
  let dismissDeleteError = $state(false);

  const isEmailVerified = $derived(Boolean(data.account.emailVerified));
  const visibleDeleteError = $derived(dismissDeleteError ? undefined : form?.deleteError);

  $effect(() => {
    parentChecked = data.roles.includes('parent');
    instructorChecked = data.roles.includes('instructor');
  });

  const activeLayoutOption = $derived(
    LEARN_LAYOUT_OPTIONS.find((opt) => opt.value === learnLayout) ?? LEARN_LAYOUT_OPTIONS[0],
  );

  function formatProtectionStatus(ageBand: AgeBand | null): string {
    switch (ageBand) {
      case '18_plus':
        return 'Adult account (18 and older)';
      case '13_to_17':
        return 'Teen account (ages 13 to 17, analytics disabled)';
      case 'under_13':
        return 'Youth protection active (analytics disabled)';
      default:
        return 'Protection status pending (analytics disabled)';
    }
  }

  function formatExitLockLabel(mode: ChildExitLockMode): string {
    switch (mode) {
      case 'password':
        return 'Account password';
      case 'math_check':
        return 'Quick parent check';
      case 'none':
        return 'One-click switch';
    }
  }

  function formatSiblingSwitchLabel(mode: ChildExitLockMode, allowSiblingSwitch: boolean): string {
    if (mode === 'none') {
      return 'Allowed (one-click)';
    }
    return allowSiblingSwitch ? 'Allowed (parent locked)' : 'Locked (default)';
  }

  const protectionStatusLabel = $derived(formatProtectionStatus(data.ageBand));
</script>

<SeoHead
  title="Account Settings | StudyTree"
  description="Manage your StudyTree display theme, learning layout preferences, and account roles."
  path="/account"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<section class="account-page">
  <header class="ws-head">
    <h1 class="ws-title">Account Settings</h1>
    <p class="ws-sub">Manage your appearance, preferences, and active StudyTree roles.</p>
  </header>

  <section class="settings-card" aria-label="Profile identity">
    <div class="profile-row">
      <Avatar name={data.account.name} email={data.account.email} size="lg" />
      <div class="profile-meta">
        <div class="profile-name">{data.account.name}</div>
        <div class="profile-email">{data.account.email}</div>
        <div class="profile-roles">
          {#each data.roles as role (role)}
            <Badge tone={ROLE_BADGE_TONES[role]} size="sm" label={ROLE_LABELS[role]} />
          {/each}
        </div>
      </div>
    </div>

    <div class="account-divider" aria-hidden="true"></div>

    <div class="verification-section">
      <div class="verification-row">
        <div class="verification-row__info">
          <span class="verification-row__label">Email verification</span>
          {#if isEmailVerified}
            <Badge tone="brand-soft" size="sm" label="Verified" />
          {:else}
            <Badge tone="warning" size="sm" label="Not verified yet" />
          {/if}
        </div>

        {#if !isEmailVerified}
          <form
            method="POST"
            action="?/resendVerification"
            class="verification-form"
            use:enhance={() => {
              resendingVerification = true;
              return async ({ update }) => {
                await update({ reset: false });
                resendingVerification = false;
              };
            }}
          >
            <Button type="submit" variant="outline" size="sm" disabled={resendingVerification}>
              {resendingVerification ? 'Sending...' : 'Resend verification email'}
            </Button>
          </form>
        {/if}
      </div>

      {#if form?.verifyError}
        <AlertBanner tone="error" compact message={form.verifyError} />
      {:else if form?.verifyMessage}
        <AlertBanner tone="success" compact message={form.verifyMessage} />
      {/if}
    </div>
  </section>

  <section class="settings-card" aria-labelledby="appearance-heading">
    <div class="card-head">
      <h2 class="card-title" id="appearance-heading">Appearance</h2>
      <p class="card-desc">
        Defaults to your browser or device setting until you choose Light or Dark.
      </p>
    </div>
    <div class="ts-wrap">
      <ThemeSelector value={themeState.preference} size="standard" onchange={setThemePreference} />
    </div>
  </section>

  <section class="settings-card" aria-labelledby="layout-heading">
    <div class="card-head">
      <h2 class="card-title" id="layout-heading">Learning layout</h2>
      <p class="card-desc">
        Choose how subjects and lesson tracks are arranged on your Learn page.
      </p>
    </div>

    {#if form?.layoutError}
      <AlertBanner tone="error" compact message={form.layoutError} />
    {/if}

    <form
      method="POST"
      action="?/updateLayout"
      class="layout-form"
      use:enhance={() => {
        return async ({ update }) => {
          await update({ reset: false });
        };
      }}
    >
      <div class="ts-wrap">
        <SegmentedControl
          options={LEARN_LAYOUT_OPTIONS}
          bind:value={learnLayout}
          ariaLabel="Learning layout preference"
          size="standard"
          name="learnLayout"
          submitOnSelect
        />
      </div>
      <div class="layout-callout">
        <strong>{activeLayoutOption.label}:</strong>
        {activeLayoutOption.description}
      </div>
    </form>
  </section>

  <section class="settings-card" aria-labelledby="roles-heading">
    <div class="card-head">
      <h2 class="card-title" id="roles-heading">Your roles</h2>
      <p class="card-desc">
        {#if data.isAdult}
          Learner access is always enabled. Turn optional roles on or off anytime.
        {:else}
          Learner access is always enabled on your account.
        {/if}
      </p>
    </div>

    {#if form?.roleError}
      <AlertBanner tone="error" compact message={form.roleError} />
    {:else if form?.rolesSaved && form?.roleMessage}
      <AlertBanner tone="success" compact message={form.roleMessage} />
    {/if}

    {#if data.isAdult}
      <form
        method="POST"
        action="?/updateRoles"
        class="roles-form"
        use:enhance={() => {
          savingRoles = true;
          return async ({ update }) => {
            await update({ reset: false });
            savingRoles = false;
          };
        }}
      >
        <div class="roles-list">
          <RoleOptionCard
            role="learner"
            title="Learner"
            description="Access structured courses, practice exercises, and saved progress."
            locked
          />
          <RoleOptionCard
            role="parent"
            title="Parent"
            description="Support a younger learner and follow along with their progress."
            bind:checked={parentChecked}
          />
          <RoleOptionCard
            role="instructor"
            title="Instructor"
            description="Opt in early for upcoming educator tools for classrooms and study groups (in development)."
            bind:checked={instructorChecked}
          />
        </div>

        {#if data.isAdmin}
          <p class="elevated-note">
            Reviewer, Moderator, and Admin roles are assigned by an administrator.
          </p>
        {/if}

        <div class="roles-actions">
          <Button type="submit" variant="primary" size="md" disabled={savingRoles}>
            Save Role Settings
          </Button>
        </div>
      </form>
    {:else}
      <div class="roles-list">
        <RoleOptionCard
          role="learner"
          title="Learner"
          description="Access structured courses, practice exercises, and saved progress."
          locked
        />
      </div>

      <p class="roles-restriction">
        Parent and Instructor roles are available only for adult accounts (18 and older).
      </p>

      {#if data.isAdmin}
        <p class="elevated-note">
          Reviewer, Moderator, and Admin roles are assigned by an administrator.
        </p>
      {/if}
    {/if}
  </section>

  {#if data.familySummary}
    {@const familySummary = data.familySummary}
    <section class="settings-card" aria-labelledby="family-summary-heading">
      <div class="family-summary-head">
        <div class="card-head">
          <h2 class="card-title" id="family-summary-heading">Family &amp; Child Profiles</h2>
          <p class="card-desc">
            Create and manage under-13 learning profiles inside your private database with parental
            consent and instant deletion controls.
          </p>
        </div>

        {#if familySummary.consentStatus === 'active'}
          <Badge
            tone="brand-soft"
            size="sm"
            label="Consent active | {familySummary.childCount} of {familySummary.maxChildren}"
          />
        {:else if familySummary.consentStatus === 'pending'}
          <Badge tone="warning" size="sm" label="Pending confirmation" />
        {:else}
          <Badge tone="neutral" size="sm" label="Not set up yet" />
        {/if}
      </div>

      <div class="family-summary-bar">
        <div class="family-summary-bar__meta">
          Exit lock: <strong>{formatExitLockLabel(familySummary.childExitLock)}</strong> | Sibling
          switch:
          <strong>
            {formatSiblingSwitchLabel(
              familySummary.childExitLock,
              familySummary.allowSiblingSwitch,
            )}
          </strong>
        </div>

        <Button href={resolve('/family')} variant="primary" size="sm">Manage Family</Button>
      </div>
    </section>
  {/if}

  <section class="settings-card" aria-labelledby="privacy-heading">
    <div class="card-head">
      <h2 class="card-title" id="privacy-heading">Age &amp; Privacy Protection</h2>
      <p class="card-desc">
        Your stored age group determines automatic youth privacy protections and analytics settings.
      </p>
    </div>

    <div class="privacy-status">
      <span
        class="privacy-status__tile {data.isAdult
          ? 'privacy-status__tile--brand'
          : 'privacy-status__tile--info'}"
        aria-hidden="true"
      >
        <Shield size={18} strokeWidth={1.85} />
      </span>
      <div class="privacy-status__body">
        <span class="privacy-status__label">Stored protection status</span>
        <span class="privacy-status__value">{protectionStatusLabel}</span>
      </div>
    </div>

    <p class="privacy-note">
      To request a correction to your account's age group, email
      <a class="privacy-link" href="mailto:privacy@studytree.org">privacy@studytree.org</a>.
    </p>
  </section>

  <section class="settings-card" aria-labelledby="data-account-heading">
    <div class="card-head">
      <h2 class="card-title" id="data-account-heading">Your data &amp; account</h2>
      <p class="card-desc">
        Download a copy of your account records or permanently delete your account.
      </p>
    </div>

    <div class="account-action-row">
      <div class="account-action-row__body">
        <h3 class="account-action-row__title">Download your data</h3>
        <p class="account-action-row__desc">
          Download a JSON copy of your account, saved lesson progress, family settings and child
          profiles (if enabled), roles, sessions, and audit history.
        </p>
      </div>
      <Button
        href={resolve('/account/export')}
        download="studytree-account-export.json"
        variant="outline"
        size="md"
        data-sveltekit-reload
      >
        <Download size={16} strokeWidth={1.85} aria-hidden="true" />
        <span>Download JSON</span>
      </Button>
    </div>

    <div class="account-divider" aria-hidden="true"></div>

    <div class="danger-section">
      <div class="account-action-row">
        <div class="account-action-row__body">
          <h3 class="account-action-row__title">Delete your account</h3>
          <p class="account-action-row__desc">
            Permanently remove your account and associated records from StudyTree.
          </p>
        </div>
        {#if !deleteExpanded}
          <Button
            type="button"
            variant="danger-outline"
            size="md"
            aria-expanded="false"
            aria-controls="delete-account-panel"
            onclick={() => {
              deleteExpanded = true;
              dismissDeleteError = true;
            }}
          >
            Delete account
          </Button>
        {/if}
      </div>

      {#if deleteExpanded}
        <form
          id="delete-account-panel"
          method="POST"
          action="?/deleteAccount"
          class="delete-form"
          use:enhance={() => {
            dismissDeleteError = false;
            deletingAccount = true;
            return async ({ result, update }) => {
              await update({ reset: false });
              deletingAccount = false;
              deletePassword = '';
              if (result.type === 'failure') {
                deleteExpanded = true;
              }
            };
          }}
        >
          <p class="delete-form__warning">
            Deleting your account permanently removes your sign-in details, sessions, and isolated
            account database, and scrubs your email and display name from audit logs.
          </p>

          {#if visibleDeleteError}
            <AlertBanner tone="error" compact message={visibleDeleteError} />
          {/if}

          <TextField
            id="delete-account-password"
            name="password"
            type="password"
            label="Current password"
            bind:value={deletePassword}
            placeholder="Enter your current password"
            invalid={Boolean(visibleDeleteError)}
            autocomplete="current-password"
            maxlength={128}
            disabled={deletingAccount}
            required
          />

          <div class="delete-form__actions">
            <Button type="submit" variant="danger-outline" size="md" disabled={deletingAccount}>
              {deletingAccount ? 'Deleting account...' : 'Permanently Delete Account'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              disabled={deletingAccount}
              onclick={() => {
                deleteExpanded = false;
                deletePassword = '';
                dismissDeleteError = true;
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      {/if}
    </div>
  </section>
</section>

<style>
  .account-page {
    width: 100%;
    max-width: 720px;
    margin: 0 auto;
    padding: 4px 0 32px;
    display: flex;
    flex-direction: column;
    gap: 28px;
  }

  .ws-head {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .ws-title {
    font-family: var(--font-display);
    font-size: 32px;
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .ws-sub {
    font-size: 15.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 60ch;
  }

  .settings-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .profile-row {
    display: flex;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }

  .profile-meta {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    flex: 1 1 200px;
  }

  .profile-name {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--color-text);
  }

  .profile-email {
    font-size: 13.5px;
    color: var(--color-text-muted);
  }

  .profile-roles {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: 4px;
  }

  .verification-section {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .verification-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .verification-row__info {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .verification-row__label {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--color-text);
  }

  .verification-form {
    display: inline-flex;
  }

  .card-head {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .card-title {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 600;
    color: var(--color-text);
  }

  .card-desc {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .ts-wrap {
    max-width: 380px;
    width: 100%;
  }

  .layout-form {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .layout-callout {
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border-subtle);
    font-size: 13px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .layout-callout strong {
    color: var(--color-text);
  }

  .roles-form {
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .roles-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .elevated-note {
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--color-text-muted);
  }

  .roles-restriction {
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border-subtle);
    font-size: 13px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .roles-actions {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 12px;
    padding-top: 4px;
  }

  .family-summary-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .family-summary-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border-subtle);
  }

  .family-summary-bar__meta {
    font-size: 13px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .family-summary-bar__meta strong {
    color: var(--color-text);
  }

  .privacy-status {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 14px 16px;
    border-radius: var(--radius-md);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border-subtle);
  }

  .privacy-status__tile {
    width: 36px;
    height: 36px;
    border-radius: var(--radius-sm);
    border: 1px solid transparent;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .privacy-status__tile--brand {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .privacy-status__tile--info {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .privacy-status__body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .privacy-status__label {
    font-size: 12px;
    font-weight: 500;
    line-height: 1.4;
    color: var(--color-text-muted);
  }

  .privacy-status__value {
    font-size: 14px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--color-text);
  }

  .privacy-note {
    font-size: 13px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .privacy-link {
    font-weight: 600;
    color: var(--color-brand-subtle-fg);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .privacy-link:hover {
    opacity: 0.85;
  }

  .privacy-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }

  .account-action-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .account-action-row__body {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
    flex: 1 1 280px;
  }

  .account-action-row__title {
    font-family: var(--font-sans);
    font-size: 15px;
    font-weight: 600;
    line-height: 1.35;
    color: var(--color-text);
  }

  .account-action-row__desc {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .account-divider {
    height: 1px;
    background-color: var(--color-border-subtle);
  }

  .danger-section {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .delete-form {
    padding: 16px;
    border-radius: var(--radius-md);
    background-color: var(--color-bg);
    border: 1px solid var(--color-error-border);
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .delete-form__warning {
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .delete-form__actions {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 2px;
  }

  @media (max-width: 640px) {
    .account-page {
      gap: 22px;
    }

    .ws-title {
      font-size: 26px;
    }

    .ws-sub {
      font-size: 14.5px;
    }

    .settings-card {
      padding: 18px;
      gap: 16px;
    }

    .ts-wrap {
      max-width: 100%;
    }

    .verification-form {
      width: 100%;
    }

    .verification-form :global(.btn),
    .roles-actions :global(.btn),
    .family-summary-bar :global(.btn),
    .account-action-row :global(.btn),
    .delete-form__actions :global(.btn) {
      width: 100%;
    }
  }
</style>
