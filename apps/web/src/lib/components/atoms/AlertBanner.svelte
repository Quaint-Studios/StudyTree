<script lang="ts">
  import type { Snippet } from 'svelte';
  import {
    CircleCheck,
    CircleExclamationPoint,
    Info,
    TriangleExclamationPoint,
    X,
  } from '@lucide/svelte';

  type Props = {
    tone?: 'info' | 'warning' | 'error' | 'success';
    compact?: boolean;
    title?: string;
    message?: string;
    dismissible?: boolean;
    ondismiss?: () => void;
    action?: Snippet;
    children?: Snippet;
    class?: string;
  };

  let {
    tone = 'info',
    compact = false,
    title,
    message,
    dismissible = false,
    ondismiss,
    action,
    children,
    class: className = '',
  }: Props = $props();

  const roleAttr = $derived(tone === 'error' || tone === 'warning' ? 'alert' : 'status');
</script>

<div class="alert alert--{tone} {compact ? 'alert--compact' : ''} {className}" role={roleAttr}>
  <div class="alert__content">
    <span class="alert__icon" aria-hidden="true">
      {#if tone === 'success'}
        <CircleCheck size={18} strokeWidth={1.85} />
      {:else if tone === 'warning'}
        <TriangleExclamationPoint size={18} strokeWidth={1.85} />
      {:else if tone === 'error'}
        <CircleExclamationPoint size={18} strokeWidth={1.85} />
      {:else}
        <Info size={18} strokeWidth={1.85} />
      {/if}
    </span>

    <div class="alert__body">
      {#if title}
        <div class="alert__title">{title}</div>
      {/if}
      {#if children}
        <div class="alert__message">{@render children()}</div>
      {:else if message}
        <div class="alert__message">{message}</div>
      {/if}
    </div>
  </div>

  {#if action || dismissible}
    <div class="alert__trailing">
      {#if action}
        {@render action()}
      {/if}
      {#if dismissible}
        <button type="button" class="alert__dismiss" onclick={ondismiss} aria-label="Dismiss">
          <X size={16} strokeWidth={1.9} aria-hidden="true" />
        </button>
      {/if}
    </div>
  {/if}
</div>

<style>
  .alert {
    border-radius: var(--radius-md);
    border: 1px solid transparent;
    padding: 14px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-size: 13.5px;
    line-height: 1.5;
  }

  .alert--compact {
    padding: 11px 14px;
  }

  .alert__content {
    display: flex;
    align-items: flex-start;
    gap: 11px;
    min-width: 0;
  }

  .alert--compact .alert__content {
    align-items: center;
  }

  .alert__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 1px;
  }

  .alert--compact .alert__icon {
    margin-top: 0;
  }

  .alert__body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .alert__title {
    font-weight: 700;
  }

  .alert__message {
    font-weight: 500;
  }

  .alert__trailing {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-shrink: 0;
  }

  .alert__dismiss {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: inherit;
    opacity: 0.78;
    transition: opacity var(--transition-fast);
  }

  .alert__dismiss:hover {
    opacity: 1;
  }

  .alert__dismiss:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .alert--info {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .alert--warning {
    background-color: var(--color-warning-subtle);
    border-color: var(--color-warning-border);
    color: var(--color-warning-fg);
  }

  .alert--error {
    background-color: var(--color-error-subtle);
    border-color: var(--color-error-border);
    color: var(--color-error-fg);
  }

  .alert--success {
    background-color: var(--color-success-subtle);
    border-color: var(--color-success-border);
    color: var(--color-success-fg);
  }

  @media (max-width: 640px) {
    .alert {
      flex-direction: column;
      align-items: stretch;
    }

    .alert__trailing {
      justify-content: flex-end;
    }
  }
</style>
