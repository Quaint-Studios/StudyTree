<script lang="ts">
  import { untrack } from 'svelte';
  import type { ChildExitLockMode } from '#lib/domain/family/index.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import ExitLockModal from '#lib/components/molecules/ExitLockModal.svelte';
  import SectionCard from '#lib/components/molecules/SectionCard.svelte';
  import WorkspaceHeader from '#lib/components/molecules/WorkspaceHeader.svelte';
  import ChildProfilesSection from '#lib/components/organisms/family/ChildProfilesSection.svelte';
  import ExitLockSettingsCard from '#lib/components/organisms/family/ExitLockSettingsCard.svelte';
  import FamilyConfirmModals from '#lib/components/organisms/family/FamilyConfirmModals.svelte';
  import FamilyConsentFlow from '#lib/components/organisms/family/FamilyConsentFlow.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  type FamilyChild = PageData['children'][number];

  let { data, form }: Props = $props();

  let selectedLockMode = $state<ChildExitLockMode>(
    untrack(() => data.familySettings.childExitLock),
  );
  let allowSiblingSwitch = $state<boolean>(untrack(() => data.familySettings.allowSiblingSwitch));

  let busyAction = $state<string | null>(null);
  let previewModalOpen = $state(false);
  let pendingDeleteChild = $state<FamilyChild | null>(null);
  let revokeModalOpen = $state(false);

  $effect(() => {
    selectedLockMode = data.familySettings.childExitLock;
    allowSiblingSwitch = data.familySettings.allowSiblingSwitch;
  });

  function getActionError(action: string): string | null {
    if (!form || form.action !== action) return null;
    return 'error' in form && typeof form.error === 'string' ? form.error : null;
  }

  function getActionMessage(action: string): string | null {
    if (!form || form.action !== action) return null;
    return 'message' in form && typeof form.message === 'string' ? form.message : null;
  }

  const requestConsentError = $derived(getActionError('requestConsent'));
  const resendConsentError = $derived(getActionError('resendConsent'));
  const cancelConsentError = $derived(getActionError('cancelConsent'));
  const createChildError = $derived(getActionError('createChild'));
  const deleteChildError = $derived(getActionError('deleteChild'));
  const updateSettingsError = $derived(getActionError('updateSettings'));
  const revokeConsentError = $derived(getActionError('revokeConsent'));

  const requestConsentMessage = $derived(getActionMessage('requestConsent'));
  const resendConsentMessage = $derived(getActionMessage('resendConsent'));
  const cancelConsentMessage = $derived(getActionMessage('cancelConsent'));
  const createChildMessage = $derived(getActionMessage('createChild'));
  const deleteChildMessage = $derived(getActionMessage('deleteChild'));
  const updateSettingsMessage = $derived(getActionMessage('updateSettings'));
  const revokeConsentMessage = $derived(getActionMessage('revokeConsent'));

  function setBusyAction(action: string | null) {
    busyAction = action;
  }
</script>

<SeoHead
  title="Family & Child Profiles | StudyTree"
  description="Manage under-13 child learning profiles, parental consent, and child-mode controls."
  path="/family"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<section class="family-page">
  <WorkspaceHeader
    title="Family & Child Profiles"
    subtitle="Manage under-13 learning profiles inside your private account with zero ads, zero analytics, and instant deletion controls."
  />

  {#if !data.emailVerified || data.consent.status !== 'active'}
    <FamilyConsentFlow
      emailVerified={data.emailVerified}
      parentEmail={data.parentEmail}
      consentStatus={data.consent.status === 'pending' ? 'pending' : 'none'}
      maxChildren={data.maxChildren}
      {busyAction}
      onBusyChange={setBusyAction}
      {requestConsentError}
      {requestConsentMessage}
      {resendConsentError}
      {resendConsentMessage}
      {cancelConsentError}
      {cancelConsentMessage}
      {revokeConsentMessage}
    />
  {:else}
    {#if data.consentConfirmedBanner}
      <AlertBanner
        tone="success"
        title="Parental consent confirmed"
        message="You can now add child learning profiles and choose your child-mode exit lock below."
      />
    {/if}

    <div class="status-banner" role="status">
      <div class="status-banner__copy">
        <strong class="status-banner__title">Family parental consent is active</strong>
        <span class="status-banner__meta">
          Confirmed for {data.parentEmail} |
          {data.consent.followUpSentAt
            ? 'Follow-up confirmation email sent'
            : 'Follow-up confirmation email scheduled'}
          | Analytics strictly disabled for all child profiles.
        </span>
      </div>
      <Badge
        tone="brand-soft"
        size="sm"
        label="{data.children.length} of {data.maxChildren} profiles"
      />
    </div>

    <ChildProfilesSection
      childrenList={data.children}
      maxChildren={data.maxChildren}
      parentEmail={data.parentEmail}
      {busyAction}
      onBusyChange={setBusyAction}
      onDeleteChild={(child) => {
        pendingDeleteChild = child;
      }}
      {createChildError}
      {deleteChildError}
      {createChildMessage}
      {deleteChildMessage}
    />

    <ExitLockSettingsCard
      bind:selectedLockMode
      bind:allowSiblingSwitch
      {busyAction}
      onBusyChange={setBusyAction}
      onPreview={() => {
        previewModalOpen = true;
      }}
      {updateSettingsError}
      {updateSettingsMessage}
    />

    <SectionCard
      elevated
      danger
      headingId="revoke-consent-heading"
      title="Revoke parental consent"
      description="Immediately revoke household COPPA consent and permanently delete all child profiles and their saved lesson progress. Your adult account stays active."
    >
      {#snippet headerAction()}
        <Button
          type="button"
          variant="danger-outline"
          size="sm"
          onclick={() => {
            revokeModalOpen = true;
          }}
        >
          Revoke consent &amp; delete all child profiles
        </Button>
      {/snippet}
    </SectionCard>
  {/if}
</section>

<ExitLockModal
  open={previewModalOpen}
  lockMode={selectedLockMode}
  preview={true}
  onClose={() => {
    previewModalOpen = false;
  }}
/>

<FamilyConfirmModals
  {pendingDeleteChild}
  {revokeModalOpen}
  {revokeConsentError}
  {busyAction}
  onBusyChange={setBusyAction}
  onCloseDelete={() => {
    pendingDeleteChild = null;
  }}
  onCloseRevoke={() => {
    revokeModalOpen = false;
  }}
/>

<style>
  .family-page {
    width: 100%;
    max-width: 820px;
    margin: 0 auto;
    padding: 4px 0 32px;
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .status-banner {
    border-radius: var(--radius-md);
    padding: 14px 16px;
    border: 1px solid var(--color-brand-subtle-border);
    background-color: var(--color-brand-subtle);
    color: var(--color-brand-subtle-fg);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .status-banner__copy {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .status-banner__title {
    font-size: 14px;
    font-weight: 700;
  }

  .status-banner__meta {
    font-size: 12.5px;
    line-height: 1.45;
  }
</style>
