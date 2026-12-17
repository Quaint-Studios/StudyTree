<script lang="ts">
  import type { Snippet } from 'svelte';
  import { X } from '@lucide/svelte';

  type Props = {
    open: boolean;
    title?: string;
    titleId: string;
    maxWidth?: string;
    closeDisabled?: boolean;
    closeLabel?: string;
    showCloseButton?: boolean;
    onclose: () => void;
    header?: Snippet;
    children: Snippet;
    actions?: Snippet;
  };

  let {
    open,
    title,
    titleId,
    maxWidth,
    closeDisabled = false,
    closeLabel = 'Close dialog',
    showCloseButton = true,
    onclose,
    header,
    children,
    actions,
  }: Props = $props();

  function handleWindowKeydown(event: KeyboardEvent) {
    if (open && event.key === 'Escape' && !closeDisabled) {
      event.preventDefault();
      onclose();
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

{#if open}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={(event) => {
      if (event.target === event.currentTarget && !closeDisabled) {
        onclose();
      }
    }}
  >
    <div
      class="modal-dialog"
      style:max-width={maxWidth}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      {#if header || title || showCloseButton}
        <div class="modal-dialog__head">
          {#if header}
            {@render header()}
          {:else if title}
            <h2 class="modal-dialog__title" id={titleId}>{title}</h2>
          {/if}
          {#if showCloseButton}
            <button
              type="button"
              class="modal-dialog__close"
              aria-label={closeLabel}
              disabled={closeDisabled}
              onclick={onclose}
            >
              <X size={16} strokeWidth={1.9} aria-hidden="true" />
            </button>
          {/if}
        </div>
      {/if}

      <div class="modal-dialog__body">
        {@render children()}
      </div>

      {#if actions}
        <div class="modal-dialog__actions">
          {@render actions()}
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-drawer);
    background-color: rgba(18, 18, 16, 0.54);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }

  .modal-dialog {
    width: 100%;
    max-width: 460px;
    max-height: calc(100svh - 40px);
    overflow-y: auto;
    background-color: var(--color-surface-elevated);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
    padding: 22px 24px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .modal-dialog__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .modal-dialog__title {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    color: var(--color-text);
  }

  .modal-dialog__close {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-secondary);
    flex-shrink: 0;
  }

  .modal-dialog__close:hover:not(:disabled) {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .modal-dialog__body {
    font-size: 14px;
    line-height: 1.58;
    color: var(--color-text-secondary);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .modal-dialog__body :global(strong) {
    color: var(--color-text);
  }

  .modal-dialog__actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding-top: 6px;
    flex-wrap: wrap;
  }
</style>
