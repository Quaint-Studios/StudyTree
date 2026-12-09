<script lang="ts">
  import { Check, GraduationCap, Lock, UserRound, UsersRound } from '@lucide/svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';

  type SelectableRole = 'learner' | 'parent' | 'instructor';

  type Props = {
    role: SelectableRole;
    title: string;
    description: string;
    checked?: boolean;
    locked?: boolean;
    showBadge?: boolean;
    inputName?: string;
    class?: string;
  };

  let {
    role,
    title,
    description,
    checked = $bindable(false),
    locked = false,
    showBadge = false,
    inputName,
    class: className = '',
  }: Props = $props();

  const resolvedName = $derived(inputName ?? role);
</script>

{#if locked}
  <div class="role-card role-card--locked {className}">
    <div class="role-card__left">
      <span class="role-card__tile role-card__tile--brand" aria-hidden="true">
        <UserRound size={18} strokeWidth={1.85} />
      </span>
      <div class="role-card__text">
        <div class="role-card__head">
          <span class="role-card__title">{title}</span>
          {#if showBadge}
            <Badge tone="brand-soft" size="sm" label={title} />
          {/if}
        </div>
        <p class="role-card__desc">{description}</p>
      </div>
    </div>

    <span class="role-card__pill">
      <Lock size={12} strokeWidth={2} aria-hidden="true" />
      <span>Always on</span>
    </span>
  </div>
{:else}
  <div class="role-card-wrap {className}">
    {#if checked}
      <input type="hidden" name={resolvedName} value="on" />
    {/if}
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      class="role-card {checked ? 'role-card--checked' : ''}"
      onclick={() => {
        checked = !checked;
      }}
    >
      <div class="role-card__left">
        <span
          class="role-card__tile {role === 'parent'
            ? 'role-card__tile--info'
            : 'role-card__tile--brand'}"
          aria-hidden="true"
        >
          {#if role === 'parent'}
            <UsersRound size={18} strokeWidth={1.85} />
          {:else if role === 'instructor'}
            <GraduationCap size={18} strokeWidth={1.85} />
          {:else}
            <UserRound size={18} strokeWidth={1.85} />
          {/if}
        </span>

        <div class="role-card__text">
          <div class="role-card__head">
            <span class="role-card__title">{title}</span>
            {#if showBadge}
              <Badge tone={role === 'parent' ? 'info' : 'brand-soft'} size="sm" label={title} />
            {/if}
          </div>
          <p class="role-card__desc">{description}</p>
        </div>
      </div>

      <span class="role-card__box {checked ? 'role-card__box--checked' : ''}" aria-hidden="true">
        {#if checked}
          <Check size={13} strokeWidth={2.5} />
        {/if}
      </span>
    </button>
  </div>
{/if}

<style>
  .role-card-wrap {
    width: 100%;
  }

  .role-card {
    width: 100%;
    padding: 14px 16px;
    border-radius: var(--radius-md);
    border: 1px solid var(--color-border);
    background-color: var(--color-surface);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    text-align: left;
    transition:
      background-color var(--transition-fast),
      border-color var(--transition-fast),
      box-shadow var(--transition-fast);
  }

  button.role-card:hover {
    background-color: var(--color-surface-hover);
  }

  button.role-card:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .role-card--checked {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-border);
    box-shadow:
      0 2px 0 0 var(--color-brand-soft-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  .role-card--locked {
    background-color: var(--color-bg);
    border-color: var(--color-border);
  }

  .role-card__left {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .role-card__tile {
    width: 36px;
    height: 36px;
    border-radius: var(--radius-sm);
    border: 1px solid transparent;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .role-card__tile--brand {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
  }

  .role-card__tile--info {
    background-color: var(--color-info-subtle);
    border-color: var(--color-info-border);
    color: var(--color-info-fg);
  }

  .role-card__text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .role-card__head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .role-card__title {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
  }

  .role-card__desc {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  .role-card__box {
    width: 20px;
    height: 20px;
    border-radius: var(--radius-xs);
    border: 1.5px solid var(--color-border);
    background-color: var(--color-surface);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    color: var(--color-brand-fg);
  }

  .role-card__box--checked {
    background-color: var(--color-brand);
    border-color: var(--color-brand-border);
  }

  .role-card__pill {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 24px;
    padding: 0 9px;
    border-radius: var(--radius-full);
    line-height: 1;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    font-size: 11px;
    font-weight: 600;
    color: var(--color-text-secondary);
    white-space: nowrap;
    flex-shrink: 0;
  }
</style>
