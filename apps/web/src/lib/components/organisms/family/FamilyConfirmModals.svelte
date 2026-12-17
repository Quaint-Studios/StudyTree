<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import { Download } from '@lucide/svelte';
  import type { ChildProfileSummary } from '#lib/domain/family/index.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ChildAvatar from '#lib/components/atoms/ChildAvatar.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';
  import ModalDialog from '#lib/components/molecules/ModalDialog.svelte';

  type Props = {
    pendingDeleteChild: ChildProfileSummary | null;
    revokeModalOpen: boolean;
    revokeConsentError: string | null;
    busyAction: string | null;
    onBusyChange: (action: string | null) => void;
    onCloseDelete: () => void;
    onCloseRevoke: () => void;
  };

  let {
    pendingDeleteChild,
    revokeModalOpen,
    revokeConsentError,
    busyAction,
    onBusyChange,
    onCloseDelete,
    onCloseRevoke,
  }: Props = $props();

  let revokePassword = $state('');

  $effect(() => {
    if (!revokeModalOpen) {
      revokePassword = '';
    }
  });

  function closeRevokeModal() {
    revokePassword = '';
    onCloseRevoke();
  }
</script>

{#if pendingDeleteChild}
  {@const targetChild = pendingDeleteChild}
  <ModalDialog
    open={true}
    titleId="delete-child-title"
    maxWidth="440px"
    showCloseButton={false}
    closeDisabled={busyAction === 'deleteChild'}
    onclose={onCloseDelete}
  >
    {#snippet header()}
      <div class="modal-child-head">
        <ChildAvatar icon={targetChild.avatarIcon} color={targetChild.avatarColor} size="md" />
        <div>
          <h2 id="delete-child-title" class="modal-title">
            Delete {targetChild.nickname}'s profile?
          </h2>
          <span class="modal-sub">Under-13 profile | Permanent action</span>
        </div>
      </div>
    {/snippet}

    <p class="modal-desc">
      This will permanently delete {targetChild.nickname}'s profile and all of their saved lesson
      progress. Any device signed into {targetChild.nickname}'s profile will exit child mode
      automatically. This cannot be undone.
    </p>

    <div class="export-first-row">
      <span>Want a copy of their progress first?</span>
      <Button
        href={resolve('/family/export/[childId]', { childId: targetChild.id })}
        download="studytree-child-export.json"
        variant="outline"
        size="xs"
        data-sveltekit-reload
      >
        <Download size={13} strokeWidth={1.9} aria-hidden="true" />
        <span>Export JSON</span>
      </Button>
    </div>

    <form
      method="POST"
      action="?/deleteChild"
      class="modal-foot"
      use:enhance={() => {
        onBusyChange('deleteChild');
        return async ({ result, update }) => {
          await update({ reset: false });
          onBusyChange(null);
          if (result.type === 'success') {
            onCloseDelete();
          }
        };
      }}
    >
      <input type="hidden" name="childId" value={targetChild.id} />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busyAction === 'deleteChild'}
        onclick={onCloseDelete}
      >
        Cancel
      </Button>
      <Button
        type="submit"
        variant="danger-outline"
        size="sm"
        disabled={busyAction === 'deleteChild'}
      >
        {busyAction === 'deleteChild' ? 'Deleting...' : `Delete ${targetChild.nickname}'s profile`}
      </Button>
    </form>
  </ModalDialog>
{/if}

<ModalDialog
  open={revokeModalOpen}
  title="Revoke parental consent?"
  titleId="revoke-modal-title"
  maxWidth="440px"
  showCloseButton={false}
  closeDisabled={busyAction === 'revokeConsent'}
  onclose={closeRevokeModal}
>
  <p class="modal-desc">
    This will immediately revoke your household COPPA consent and permanently delete all child
    profiles and their saved lesson progress. Your adult account will remain intact.
  </p>

  {#if revokeConsentError}
    <AlertBanner tone="error" compact message={revokeConsentError} />
  {/if}

  <form
    method="POST"
    action="?/revokeConsent"
    class="revoke-form"
    use:enhance={() => {
      onBusyChange('revokeConsent');
      return async ({ result, update }) => {
        await update({ reset: false });
        onBusyChange(null);
        revokePassword = '';
        if (result.type === 'success') {
          onCloseRevoke();
        }
      };
    }}
  >
    <TextField
      id="revoke-consent-password"
      name="password"
      type="password"
      label="Confirm with your parent password"
      bind:value={revokePassword}
      placeholder="Enter your password"
      autocomplete="current-password"
      maxlength={128}
      invalid={Boolean(revokeConsentError)}
      disabled={busyAction === 'revokeConsent'}
      required
    />

    <div class="modal-foot">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busyAction === 'revokeConsent'}
        onclick={closeRevokeModal}
      >
        Cancel
      </Button>
      <Button
        type="submit"
        variant="danger-outline"
        size="sm"
        disabled={busyAction === 'revokeConsent'}
      >
        {busyAction === 'revokeConsent' ? 'Revoking...' : 'Revoke & Delete All'}
      </Button>
    </div>
  </form>
</ModalDialog>

<style>
  .modal-child-head {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .modal-title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .modal-sub {
    font-size: 12px;
    color: var(--color-text-muted);
  }

  .modal-desc {
    font-size: 13.5px;
    line-height: 1.55;
    color: var(--color-text-secondary);
  }

  .export-first-row {
    padding: 10px 12px;
    border-radius: var(--radius-sm);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    font-size: 12.5px;
    color: var(--color-text-secondary);
  }

  .revoke-form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .modal-foot {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    flex-wrap: wrap;
    padding-top: 2px;
  }
</style>
