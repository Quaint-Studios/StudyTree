<script lang="ts">
  import { enhance } from '$app/forms';
  import type { ChildExitLockMode } from '#lib/domain/family/index.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SectionCard from '#lib/components/molecules/SectionCard.svelte';

  type Props = {
    selectedLockMode: ChildExitLockMode;
    allowSiblingSwitch: boolean;
    busyAction: string | null;
    onBusyChange: (action: string | null) => void;
    onPreview: () => void;
    updateSettingsError: string | null;
    updateSettingsMessage: string | null;
  };

  let {
    selectedLockMode = $bindable(),
    allowSiblingSwitch = $bindable(),
    busyAction,
    onBusyChange,
    onPreview,
    updateSettingsError,
    updateSettingsMessage,
  }: Props = $props();
</script>

<SectionCard elevated headingId="exit-lock-heading" title="Child mode exit lock">
  {#snippet description()}
    Choose how to switch back from a child profile to your parent profile or open
    <code>/family</code> and <code>/account</code>.
  {/snippet}
  {#snippet headerAction()}
    <Button type="button" variant="outline" size="sm" onclick={onPreview}>Preview behavior</Button>
  {/snippet}

  {#if updateSettingsError}
    <AlertBanner tone="error" compact message={updateSettingsError} />
  {:else if updateSettingsMessage}
    <AlertBanner tone="success" compact message={updateSettingsMessage} />
  {/if}

  <form
    method="POST"
    action="?/updateSettings"
    class="section-card__form"
    use:enhance={() => {
      onBusyChange('updateSettings');
      return async ({ update }) => {
        await update({ reset: false });
        onBusyChange(null);
      };
    }}
  >
    <input type="hidden" name="childExitLock" value={selectedLockMode} />

    <div class="lock-grid" role="radiogroup" aria-label="Child mode exit lock">
      <button
        type="button"
        role="radio"
        aria-checked={selectedLockMode === 'password'}
        class="lock-option"
        class:lock-option--active={selectedLockMode === 'password'}
        onclick={() => {
          selectedLockMode = 'password';
        }}
      >
        <div class="lock-option__head">
          <span>Account password</span>
          <Badge tone="brand-soft" size="sm" label="Default" />
        </div>
        <span class="lock-option__desc">
          Require your parent account password to exit child mode or open settings. Strongest lock
          on shared devices.
        </span>
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={selectedLockMode === 'math_check'}
        class="lock-option"
        class:lock-option--active={selectedLockMode === 'math_check'}
        onclick={() => {
          selectedLockMode = 'math_check';
        }}
      >
        <div class="lock-option__head">
          <span>Quick parent check</span>
        </div>
        <span class="lock-option__desc">
          Solve a quick adult math prompt (like 7 x 4) to switch back. Zero extra PINs to remember.
        </span>
      </button>

      <button
        type="button"
        role="radio"
        aria-checked={selectedLockMode === 'none'}
        class="lock-option"
        class:lock-option--active={selectedLockMode === 'none'}
        onclick={() => {
          selectedLockMode = 'none';
        }}
      >
        <div class="lock-option__head">
          <span>One-click switch</span>
        </div>
        <span class="lock-option__desc">
          Switch profiles from the top bar with no exit prompt. Best when learning side by side.
        </span>
      </button>
    </div>

    {#if selectedLockMode !== 'none'}
      <label class="section-card__check">
        <input
          type="checkbox"
          name="allowSiblingSwitch"
          value="on"
          bind:checked={allowSiblingSwitch}
          disabled={busyAction === 'updateSettings'}
        />
        <span class="check-row__copy">
          <strong class="check-row__title">
            Allow switching between child profiles without parent check
          </strong>
          <span class="check-row__desc">
            Off by default: the device stays locked to the active child until you pass the exit
            lock. Turn on for shared tablets so siblings can tap their own icon while your parent
            profile, /family, and /account remain locked.
          </span>
        </span>
      </label>
    {:else}
      <input type="hidden" name="allowSiblingSwitch" value="off" />
    {/if}

    <div class="section-card__actions">
      <Button type="submit" variant="primary" size="sm" disabled={busyAction === 'updateSettings'}>
        {busyAction === 'updateSettings' ? 'Saving settings...' : 'Save settings'}
      </Button>
    </div>
  </form>
</SectionCard>

<style>
  .lock-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }

  .lock-option {
    text-align: left;
    background-color: var(--color-bg);
    border: 1.5px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    color: var(--color-text);
    transition:
      border-color var(--transition-fast),
      background-color var(--transition-fast);
  }

  .lock-option:hover {
    background-color: var(--color-surface-hover);
  }

  .lock-option:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .lock-option--active {
    border-color: var(--color-brand-border);
    background-color: var(--color-brand-subtle);
  }

  .lock-option__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    flex-wrap: wrap;
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
    color: var(--color-text);
  }

  .lock-option__desc {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  .check-row__copy {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .check-row__title {
    font-size: 13.5px;
    font-weight: 600;
    color: var(--color-text);
  }

  .check-row__desc {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  @media (max-width: 780px) {
    .lock-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .lock-option {
      transition: none;
    }
  }
</style>
