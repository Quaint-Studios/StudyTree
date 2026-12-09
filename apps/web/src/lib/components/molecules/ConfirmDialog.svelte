<script lang="ts">
  import { TriangleExclamationPoint, X } from '@lucide/svelte';
  import { enhance } from '$app/forms';
  import type { AdminOnlyRole, RoleMutationAction } from '#lib/domain/auth/index.ts';
  import Avatar from '#lib/components/atoms/Avatar.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import { ROLE_BADGE_TONES, ROLE_LABELS } from '#lib/components/atoms/badge.ts';
  import Button from '#lib/components/atoms/Button.svelte';

  export interface ConfirmRoleMutationRequest {
    readonly userId: string;
    readonly name: string;
    readonly email: string;
    readonly role: AdminOnlyRole;
    readonly action: RoleMutationAction;
  }

  type Props = {
    request: ConfirmRoleMutationRequest | null;
    actionPath?: string;
    submitting?: boolean;
    onclose: () => void;
    onsubmitstart?: () => void;
    onsubmitend?: () => void;
  };

  let {
    request,
    actionPath = '?/mutateRole',
    submitting = false,
    onclose,
    onsubmitstart,
    onsubmitend,
  }: Props = $props();

  let reason = $state('');

  const isGrant = $derived(request?.action === 'grant');
  const actionTitle = $derived(isGrant ? 'Grant' : 'Revoke');
  const roleLabel = $derived(request ? ROLE_LABELS[request.role] : '');
  const isAdminGrant = $derived(Boolean(request && isGrant && request.role === 'admin'));

  $effect(() => {
    if (request) {
      reason = '';
    }
  });

  function handleWindowKeydown(event: KeyboardEvent) {
    if (request && event.key === 'Escape' && !submitting) {
      event.preventDefault();
      onclose();
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#if request}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={(event) => {
      if (event.target === event.currentTarget && !submitting) {
        onclose();
      }
    }}
  >
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="confirm-dialog-title">
      <div class="modal__head">
        <h2 class="modal__title" id="confirm-dialog-title">
          {actionTitle}
          {roleLabel} role?
        </h2>
        <button
          type="button"
          class="modal__close"
          aria-label="Close confirmation"
          disabled={submitting}
          onclick={onclose}
        >
          <X size={16} strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>

      <form
        method="POST"
        action={actionPath}
        use:enhance={() => {
          onsubmitstart?.();
          return async ({ update }) => {
            await update();
            onsubmitend?.();
          };
        }}
      >
        <input type="hidden" name="targetUserId" value={request.userId} />
        <input type="hidden" name="role" value={request.role} />
        <input type="hidden" name="action" value={request.action} />

        <div class="modal__body">
          <div class="modal__summary">
            <div class="modal__user">
              <Avatar name={request.name} email={request.email} size="sm" />
              <div class="modal__user-meta">
                <span class="modal__user-name">{request.name}</span>
                <span class="modal__user-email">{request.email}</span>
              </div>
            </div>
            <Badge tone={ROLE_BADGE_TONES[request.role]} size="sm" label={roleLabel} />
          </div>

          {#if isAdminGrant}
            <div class="modal__warn" role="alert">
              <TriangleExclamationPoint size={17} strokeWidth={1.85} aria-hidden="true" />
              <span>
                <strong>High-privilege role:</strong> Admins can grant or revoke elevated roles for any
                StudyTree account.
              </span>
            </div>
          {/if}

          <div class="modal__field">
            <label class="modal__label" for="confirm-reason">Audit note (optional)</label>
            <input
              id="confirm-reason"
              name="reason"
              type="text"
              maxlength="240"
              bind:value={reason}
              placeholder="e.g. Approved for Stage 1 math review"
              class="modal__input"
              disabled={submitting}
            />
          </div>
        </div>

        <div class="modal__foot">
          <Button variant="outline" size="md" onclick={onclose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={isGrant ? 'primary' : 'danger-outline'}
            size="md"
            disabled={submitting}
          >
            Confirm {actionTitle}
          </Button>
        </div>
      </form>
    </div>
  </div>
{/if}

<style>
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-drawer);
    background-color: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
  }

  .modal {
    width: 100%;
    max-width: 452px;
    background-color: var(--color-surface-elevated);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .modal__head {
    padding: 18px 20px 14px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .modal__title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    color: var(--color-text);
  }

  .modal__close {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-secondary);
  }

  .modal__close:hover:not(:disabled) {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .modal__body {
    padding: 18px 20px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .modal__summary {
    padding: 12px 14px;
    border-radius: var(--radius-md);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .modal__user {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .modal__user-meta {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .modal__user-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
  }

  .modal__user-email {
    font-size: 12px;
    color: var(--color-text-muted);
  }

  .modal__warn {
    padding: 11px 13px;
    border-radius: var(--radius-sm);
    background-color: var(--color-warning-subtle);
    border: 1px solid var(--color-warning-border);
    color: var(--color-warning-fg);
    font-size: 12.5px;
    line-height: 1.5;
    display: flex;
    align-items: flex-start;
    gap: 9px;
  }

  .modal__warn :global(svg) {
    flex-shrink: 0;
    margin-top: 1px;
  }

  .modal__field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .modal__label {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text);
  }

  .modal__input {
    width: 100%;
    height: 42px;
    padding: 0 12px;
    border-radius: var(--radius-sm);
    font-size: 14px;
    color: var(--color-text);
    background-color: var(--color-input-bg);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-input-recess);
  }

  .modal__input:focus {
    outline: none;
    border-color: var(--color-brand-border);
    box-shadow:
      var(--color-input-recess),
      0 0 0 3px var(--color-focus-ring);
  }

  .modal__foot {
    padding: 14px 20px;
    border-top: 1px solid var(--color-border-subtle);
    background-color: var(--color-bg);
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
  }

  @media (max-width: 640px) {
    .modal__input {
      font-size: 16px;
    }

    .modal__foot {
      display: grid;
      grid-template-columns: 1fr 1fr;
    }

    .modal__foot :global(.btn) {
      width: 100%;
    }
  }
</style>
