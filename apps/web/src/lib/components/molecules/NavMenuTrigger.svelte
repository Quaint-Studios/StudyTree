<script lang="ts">
  type Props = {
    onclick?: (event: MouseEvent) => void;
    isOpen?: boolean;
    ariaControls?: string;
    buttonEl?: HTMLButtonElement;
    class?: string;
  };

  let {
    onclick,
    isOpen = false,
    ariaControls = 'main-navigation-menu',
    buttonEl = $bindable(),
    class: className = '',
  }: Props = $props();
</script>

<button
  bind:this={buttonEl}
  type="button"
  class="nav-menu-trigger {className}"
  aria-label="Open navigation menu"
  aria-expanded={isOpen}
  aria-controls={ariaControls}
  {onclick}
>
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
    aria-hidden="true"
    focusable="false"
  >
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
  </svg>
</button>

<style>
  .nav-menu-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 42px;
    height: 42px;
    padding: 0;
    border-radius: var(--radius-sm);
    color: var(--color-text);
    background-color: transparent;
    transition: background-color var(--transition-fast);
  }

  .nav-menu-trigger:hover {
    background-color: var(--color-surface-hover);
  }

  .nav-menu-trigger:active {
    background-color: var(--color-border-subtle);
  }

  .nav-menu-trigger:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  @media (prefers-reduced-motion: reduce) {
    .nav-menu-trigger {
      transition: none;
    }
  }
</style>
