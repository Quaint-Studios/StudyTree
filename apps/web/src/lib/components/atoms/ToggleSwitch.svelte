<script lang="ts">
  type Props = {
    checked: boolean;
    label: string;
    disabled?: boolean;
    id?: string;
    onchange?: (checked: boolean) => void;
    class?: string;
  };

  let { checked, label, disabled = false, id, onchange, class: className = '' }: Props = $props();

  function handleToggle() {
    if (disabled) return;
    onchange?.(!checked);
  }
</script>

<button
  type="button"
  {id}
  role="switch"
  aria-checked={checked}
  {disabled}
  class="toggle-switch {className}"
  onclick={handleToggle}
>
  <span class="toggle-switch__track" class:is-on={checked} aria-hidden="true">
    <span class="toggle-switch__thumb"></span>
  </span>
  <span class="toggle-switch__label">{label}</span>
</button>

<style>
  .toggle-switch {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    font-family: var(--font-sans);
    font-size: 13px;
    font-weight: 600;
    line-height: 1.3;
    color: var(--color-text);
    cursor: pointer;
    user-select: none;
    border-radius: var(--radius-xs);
    padding: 2px 0;
  }

  .toggle-switch:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .toggle-switch:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 3px;
  }

  .toggle-switch__track {
    position: relative;
    width: 38px;
    height: 22px;
    border-radius: var(--radius-full);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-btn-outline-border);
    transition:
      background-color var(--transition-fast),
      border-color var(--transition-fast);
    flex-shrink: 0;
  }

  .toggle-switch__track.is-on {
    background-color: var(--color-brand);
    border-color: var(--color-brand-border);
  }

  .toggle-switch__thumb {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: var(--radius-full);
    background-color: var(--color-text-secondary);
    transition:
      transform var(--transition-fast),
      background-color var(--transition-fast);
  }

  .toggle-switch__track.is-on .toggle-switch__thumb {
    transform: translateX(16px);
    background-color: var(--color-brand-fg);
  }

  .toggle-switch__label {
    text-align: left;
  }

  @media (prefers-reduced-motion: reduce) {
    .toggle-switch__track,
    .toggle-switch__thumb {
      transition: none;
    }
  }
</style>
