<script lang="ts">
  import { CircleExclamationPoint, Eye, EyeOff } from '@lucide/svelte';
  import type { HTMLInputAttributes } from 'svelte/elements';

  type Props = {
    id: string;
    name: string;
    label: string;
    type?: 'text' | 'email' | 'password';
    value?: string;
    placeholder?: string;
    hint?: string;
    error?: string;
    invalid?: boolean;
    required?: boolean;
    disabled?: boolean;
    autocomplete?: HTMLInputAttributes['autocomplete'];
    maxlength?: number;
    class?: string;
  };

  let {
    id,
    name,
    label,
    type = 'text',
    value = $bindable(''),
    placeholder = '',
    hint,
    error,
    invalid = false,
    required = false,
    disabled = false,
    autocomplete,
    maxlength,
    class: className = '',
  }: Props = $props();

  let showPassword = $state(false);

  const isPassword = $derived(type === 'password');
  const resolvedType = $derived(isPassword && showPassword ? 'text' : type);
  const hintId = $derived(hint ? `${id}-hint` : undefined);
  const errorId = $derived(error ? `${id}-error` : undefined);
  const describedBy = $derived(
    [errorId, hintId].filter((entry): entry is string => Boolean(entry)).join(' ') || undefined,
  );
</script>

<div class="tf {className}">
  <label class="tf__label" for={id}>
    {label}
  </label>

  <div class="tf__control">
    <input
      {id}
      {name}
      type={resolvedType}
      bind:value
      {placeholder}
      {required}
      {disabled}
      {autocomplete}
      {maxlength}
      aria-invalid={error || invalid ? 'true' : undefined}
      aria-describedby={describedBy}
      class="tf__input {error || invalid ? 'tf__input--error' : ''} {isPassword
        ? 'tf__input--with-toggle'
        : ''}"
    />

    {#if isPassword}
      <button
        type="button"
        class="tf__toggle"
        onclick={() => {
          showPassword = !showPassword;
        }}
        aria-label={showPassword ? 'Hide password' : 'Show password'}
        aria-pressed={showPassword}
        {disabled}
      >
        {#if showPassword}
          <EyeOff size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>Hide</span>
        {:else}
          <Eye size={15} strokeWidth={1.75} aria-hidden="true" />
          <span>Show</span>
        {/if}
      </button>
    {/if}
  </div>

  {#if error}
    <p id={errorId} class="tf__error" role="alert">
      <CircleExclamationPoint size={14} strokeWidth={2} aria-hidden="true" />
      <span>{error}</span>
    </p>
  {:else if hint}
    <p id={hintId} class="tf__hint">{hint}</p>
  {/if}
</div>

<style>
  .tf {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .tf__label {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
  }

  .tf__control {
    position: relative;
    display: flex;
    align-items: center;
  }

  .tf__input {
    width: 100%;
    height: 44px;
    padding: 0 14px;
    border-radius: var(--radius-sm);
    font-size: 16px;
    color: var(--color-text);
    background-color: var(--color-input-bg);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-input-recess);
    transition:
      border-color var(--transition-fast),
      box-shadow var(--transition-fast),
      background-color var(--transition-fast);
  }

  .tf__input--with-toggle {
    padding-right: 88px;
  }

  .tf__input::placeholder {
    color: var(--color-text-muted);
    opacity: 0.8;
  }

  .tf__input:focus {
    outline: none;
    border-color: var(--color-brand-border);
    box-shadow:
      var(--color-input-recess),
      0 0 0 3px var(--color-focus-ring);
  }

  .tf__input--error {
    border-color: var(--color-error-border);
    background-color: var(--color-error-subtle);
  }

  .tf__input--error:focus {
    border-color: var(--color-error-border);
    box-shadow:
      var(--color-input-recess),
      0 0 0 3px var(--color-error-ring);
  }

  .tf__input:disabled {
    background-color: var(--color-surface-subtle);
    opacity: 0.78;
    cursor: not-allowed;
  }

  .tf__toggle {
    position: absolute;
    right: 6px;
    height: 32px;
    padding: 0 10px;
    border-radius: 7px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-text-secondary);
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast);
  }

  .tf__toggle:hover:not(:disabled) {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .tf__toggle:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .tf__hint {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-muted);
  }

  .tf__error {
    display: flex;
    align-items: flex-start;
    gap: 6px;
    font-size: 12.5px;
    font-weight: 600;
    line-height: 1.4;
    color: var(--color-error-fg);
  }

  .tf__error :global(svg) {
    flex-shrink: 0;
    margin-top: 1px;
  }
</style>
