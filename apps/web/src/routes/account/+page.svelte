<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import { Shield } from '@lucide/svelte';
  import type { AgeBand, LearnLayout } from '#lib/domain/auth/index.ts';
  import type { ChildExitLockMode } from '#lib/domain/family/index.ts';
  import { LEARN_LAYOUT_OPTIONS } from '#lib/domain/curriculum/catalog.ts';
  import { setThemePreference, themeState } from '#lib/client/theme.svelte.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SegmentedControl from '#lib/components/atoms/SegmentedControl.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import ThemeSelector from '#lib/components/atoms/ThemeSelector.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import SectionCard from '#lib/components/molecules/SectionCard.svelte';
  import WorkspaceHeader from '#lib/components/molecules/WorkspaceHeader.svelte';
  import AccountDataCard from '#lib/components/organisms/account/AccountDataCard.svelte';
  import AccountProfileCard from '#lib/components/organisms/account/AccountProfileCard.svelte';
  import AccountRolesCard from '#lib/components/organisms/account/AccountRolesCard.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let learnLayout = $derived<LearnLayout>(
    (form?.learnLayout as LearnLayout | undefined) ?? data.learnLayout,
  );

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
  <WorkspaceHeader
    title="Account Settings"
    subtitle="Manage your appearance, preferences, and active StudyTree roles."
  />

  <AccountProfileCard
    name={data.account.name}
    email={data.account.email}
    emailVerified={Boolean(data.account.emailVerified)}
    roles={data.roles}
    verifyError={form?.verifyError}
    verifyMessage={form?.verifyMessage}
  />

  <SectionCard
    headingId="appearance-heading"
    title="Appearance"
    description="Defaults to your browser or device setting until you choose Light or Dark."
  >
    <div class="ts-wrap">
      <ThemeSelector value={themeState.preference} size="standard" onchange={setThemePreference} />
    </div>
  </SectionCard>

  <SectionCard
    headingId="layout-heading"
    title="Learning layout"
    description="Choose how subjects and lesson tracks are arranged on your Learn page."
  >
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
      <div class="section-card__callout">
        <strong>{activeLayoutOption.label}:</strong>
        {activeLayoutOption.description}
      </div>
    </form>
  </SectionCard>

  <AccountRolesCard
    roles={data.roles}
    isAdult={data.isAdult}
    isAdmin={data.isAdmin}
    roleError={form?.roleError}
    rolesSaved={Boolean(form?.rolesSaved)}
    roleMessage={form?.roleMessage}
  />

  {#if data.familySummary}
    {@const familySummary = data.familySummary}
    <SectionCard
      headingId="family-summary-heading"
      title="Family & Child Profiles"
      description="Create and manage under-13 learning profiles inside your private database with parental consent and instant deletion controls."
    >
      {#snippet headerAction()}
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
      {/snippet}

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
    </SectionCard>
  {/if}

  <SectionCard
    headingId="privacy-heading"
    title="Age & Privacy Protection"
    description="Your stored age group determines automatic youth privacy protections and analytics settings."
  >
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
      <a class="section-card__link" href="mailto:privacy@studytree.org">privacy@studytree.org</a>.
    </p>
  </SectionCard>

  <AccountDataCard deleteError={form?.deleteError} />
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

  .ts-wrap {
    max-width: 380px;
    width: 100%;
  }

  .layout-form {
    display: flex;
    flex-direction: column;
    gap: 18px;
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

  @media (max-width: 640px) {
    .account-page {
      gap: 22px;
    }

    .ts-wrap {
      max-width: 100%;
    }

    .family-summary-bar :global(.btn) {
      width: 100%;
    }
  }
</style>
