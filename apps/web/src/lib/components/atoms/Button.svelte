<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

  type BaseProps = {
    variant?: 'primary' | 'outline' | 'ghost' | 'danger-outline';
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'icon';
    fullWidth?: boolean;
    children?: Snippet;
    class?: string;
  };

  type ButtonAsAnchor = BaseProps &
    Omit<HTMLAnchorAttributes, keyof BaseProps> & {
      href: string;
    };

  type ButtonAsButton = BaseProps &
    Omit<HTMLButtonAttributes, keyof BaseProps> & {
      href?: undefined;
    };

  type Props = ButtonAsButton | ButtonAsAnchor;

  let {
    variant = 'primary',
    size = 'md',
    fullWidth = false,
    children,
    class: className = '',
    ...rest
  }: Props = $props();

  const isAnchor = $derived('href' in rest && rest.href !== undefined);
</script>

{#if isAnchor}
  {@const anchorProps = rest as HTMLAnchorAttributes}
  <a
    class="btn btn--{variant} btn--{size} {fullWidth ? 'btn--full' : ''} {className}"
    {...anchorProps}
  >
    {@render children?.()}
  </a>
{:else}
  {@const buttonProps = rest as HTMLButtonAttributes}
  <button
    type={buttonProps.type ?? 'button'}
    class="btn btn--{variant} btn--{size} {fullWidth ? 'btn--full' : ''} {className}"
    {...buttonProps}
  >
    {@render children?.()}
  </button>
{/if}

<style>
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-xs);
    font-family: var(--font-sans);
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    border: 1px solid transparent;
    cursor: pointer;
    user-select: none;
    text-decoration: none;
    transition:
      transform 90ms ease,
      box-shadow 90ms ease,
      background-color var(--transition-fast),
      border-color var(--transition-fast),
      color var(--transition-fast),
      opacity 120ms ease;
  }

  .btn--full {
    width: 100%;
  }

  .btn:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
    pointer-events: none;
  }

  /* Sizes */
  .btn--xs {
    height: 32px;
    padding: 0 10px;
    font-size: 12px;
    border-radius: 8px;
    gap: 5px;
  }

  .btn--sm {
    height: 36px;
    padding: 0 14px;
    font-size: 13px;
    border-radius: var(--radius-sm);
  }

  .btn--md {
    height: 44px;
    padding: 0 18px;
    font-size: 14px;
    border-radius: var(--radius-sm);
  }

  .btn--lg {
    height: 48px;
    padding: 0 22px;
    font-size: 15px;
    border-radius: var(--radius-md);
  }

  .btn--icon {
    width: 42px;
    height: 42px;
    padding: 0;
    border-radius: var(--radius-sm);
  }

  /* Dual-Lip Matte Keycap Variants */
  .btn--primary {
    background-color: var(--color-brand);
    color: var(--color-brand-fg);
    border-color: var(--color-brand-border);
    box-shadow:
      0 2px 0 0 var(--color-brand-lip),
      inset 0 1px 0 0 var(--color-btn-primary-sheen);
  }

  .btn--primary:hover:not(:disabled) {
    background-color: var(--color-brand-hover);
  }

  .btn--primary:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow:
      0 0 0 0 var(--color-brand-lip),
      inset 0 1px 0 0 var(--color-btn-primary-sheen);
  }

  .btn--outline {
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border-color: var(--color-btn-outline-border);
    box-shadow:
      0 2px 0 0 var(--color-btn-outline-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  .btn--outline:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .btn--outline:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow:
      0 0 0 0 var(--color-btn-outline-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  .btn--danger-outline {
    background-color: var(--color-error-subtle);
    color: var(--color-error-fg);
    border-color: var(--color-error-border);
    box-shadow:
      0 2px 0 0 var(--color-error-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  .btn--danger-outline:hover:not(:disabled) {
    filter: brightness(0.97);
  }

  .btn--danger-outline:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow:
      0 0 0 0 var(--color-error-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  .btn--ghost {
    background-color: transparent;
    color: var(--color-text);
    border-color: transparent;
  }

  .btn--ghost:hover:not(:disabled) {
    background-color: var(--color-surface-hover);
  }

  .btn--ghost:active:not(:disabled) {
    background-color: var(--color-border-subtle);
  }

  @media (prefers-reduced-motion: reduce) {
    .btn {
      transition: none;
    }

    .btn:active:not(:disabled) {
      transform: none;
    }
  }
</style>
