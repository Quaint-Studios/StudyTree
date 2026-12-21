<script lang="ts" module>
  export const MODAL_FOCUSABLE_SELECTOR =
    'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

  export function getFocusableElements(
    container:
      | { querySelectorAll<E extends Element = Element>(selectors: string): NodeListOf<E> }
      | null
      | undefined,
  ): HTMLElement[] {
    if (!container || typeof container.querySelectorAll !== 'function') {
      return [];
    }
    return Array.from(container.querySelectorAll<HTMLElement>(MODAL_FOCUSABLE_SELECTOR)).filter(
      (el) =>
        !el.hasAttribute('hidden') &&
        el.getAttribute('aria-hidden') !== 'true' &&
        (typeof el.closest !== 'function' || el.closest('[inert], [hidden]') === null),
    );
  }

  export function resolveNextModalFocusTarget<T>(
    dialogEl: T,
    focusable: readonly T[],
    activeEl: unknown,
    shiftKey: boolean,
  ): T | null {
    if (focusable.length === 0) {
      return dialogEl;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const currentIndex = focusable.indexOf(activeEl as T);

    if (shiftKey) {
      return currentIndex <= 0 ? last : null;
    }

    if (currentIndex === -1 || currentIndex === focusable.length - 1) {
      return first;
    }

    return null;
  }
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import { afterNavigate } from '$app/navigation';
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

  let dialogEl: HTMLDivElement | undefined = $state();

  try {
    afterNavigate(() => {
      if (open && !closeDisabled) {
        onclose();
      }
    });
  } catch {
    // Allow isolated component rendering outside the SvelteKit router context.
  }

  // Shift-free body scroll lock, initial keyboard focus, and focus restoration while open.
  $effect(() => {
    if (!open) return;

    const previouslyFocusedEl =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;

    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';

    let active = true;
    queueMicrotask(() => {
      if (!active || !dialogEl) return;
      if (document.activeElement && dialogEl.contains(document.activeElement)) return;
      const focusable = getFocusableElements(dialogEl);
      const initialTarget = focusable[0] ?? dialogEl;
      initialTarget.focus();
    });

    return () => {
      active = false;
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
      if (
        previouslyFocusedEl &&
        previouslyFocusedEl.isConnected &&
        typeof previouslyFocusedEl.focus === 'function'
      ) {
        previouslyFocusedEl.focus();
      }
    };
  });

  function handleWindowKeydown(event: KeyboardEvent) {
    if (!open) return;

    if (event.key === 'Escape' && !closeDisabled) {
      event.preventDefault();
      onclose();
      return;
    }

    if (event.key === 'Tab' && dialogEl) {
      const focusable = getFocusableElements(dialogEl);
      const nextTarget = resolveNextModalFocusTarget(
        dialogEl,
        focusable,
        document.activeElement,
        event.shiftKey,
      );
      if (nextTarget) {
        event.preventDefault();
        nextTarget.focus();
      }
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
      bind:this={dialogEl}
      class="modal-dialog"
      style:max-width={maxWidth}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabindex="-1"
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

  .modal-dialog:focus {
    outline: none;
  }

  .modal-dialog:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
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

  .modal-dialog__close:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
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
