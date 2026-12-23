<script lang="ts">
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ToggleSwitch from '#lib/components/atoms/ToggleSwitch.svelte';
  import {
    clearGuestProgress,
    downloadGuestProgressJson,
    setGuestAutoSave,
  } from '#lib/client/guest-progress.ts';
  import type { GuestProgressStore } from '#lib/domain/progress/guest.ts';

  type Props = {
    store: GuestProgressStore | null;
    onchange?: (nextStore: GuestProgressStore | null) => void;
    class?: string;
  };

  let { store, onchange, class: className = '' }: Props = $props();

  let clearConfirmOpen = $state(false);

  const entries = $derived(store?.entries ?? []);
  const hasEntries = $derived(entries.length > 0);
  const autoSaveEnabled = $derived(store?.autoSave === true);
  const totalSessions = $derived(
    entries.reduce((total, entry) => total + entry.sessionsCompleted, 0),
  );
  const summaryLabel = $derived(
    `${entries.length} ${entries.length === 1 ? 'lesson' : 'lessons'} \u00b7 ${totalSessions} ${totalSessions === 1 ? 'session' : 'sessions'}`,
  );

  $effect(() => {
    if (store !== null && store.entries.length === 0 && !store.autoSave) {
      clearGuestProgress();
      onchange?.(null);
    }
  });

  function handleAutoSaveToggle(nextChecked: boolean) {
    clearConfirmOpen = false;
    const updated = setGuestAutoSave(nextChecked);
    if (!nextChecked && !hasEntries) {
      clearGuestProgress();
      onchange?.(null);
      return;
    }
    onchange?.(updated);
  }

  function handleExportJson() {
    if (!store || !hasEntries) return;
    downloadGuestProgressJson(store);
  }

  function handleConfirmClear() {
    clearGuestProgress();
    clearConfirmOpen = false;
    onchange?.(null);
  }
</script>

{#if store !== null}
  <section class="guest-bar {className}" aria-label="Local guest progress">
    <div class="guest-bar__top">
      <div class="guest-bar__copy">
        <div class="guest-bar__title-row">
          <h2 class="guest-bar__title">
            {hasEntries ? 'Progress saved on this device' : 'Local device saving'}
          </h2>
          {#if hasEntries}
            <Badge tone="brand-soft" size="sm" label={summaryLabel} />
          {/if}
        </div>
        <p class="guest-bar__sub">
          {#if hasEntries}
            Stored only in this browser with no tracking cookies or personal identifiers. Parents
            and learners 13+ can sign in or create a free account anytime to move it to an account.
          {:else}
            Future guest lessons on this device will be saved locally in this browser until you turn
            this off or clear browser storage. Parents and learners 13+ can sign in or create a free
            account anytime to sync across devices.
          {/if}
        </p>
      </div>
    </div>

    <div class="guest-bar__controls">
      <ToggleSwitch
        checked={autoSaveEnabled}
        label="Always save on this device"
        onchange={handleAutoSaveToggle}
      />

      {#if hasEntries}
        <div class="guest-bar__actions">
          <Button variant="outline" size="sm" onclick={handleExportJson}>Export JSON</Button>

          {#if clearConfirmOpen}
            <span
              class="guest-bar__confirm"
              role="group"
              aria-label="Confirm clearing local progress"
            >
              <span class="guest-bar__confirm-text">Clear local progress?</span>
              <Button variant="danger-outline" size="xs" onclick={handleConfirmClear}>
                Yes, clear
              </Button>
              <Button
                variant="ghost"
                size="xs"
                onclick={() => {
                  clearConfirmOpen = false;
                }}
              >
                Cancel
              </Button>
            </span>
          {:else}
            <Button
              variant="danger-outline"
              size="sm"
              onclick={() => {
                clearConfirmOpen = true;
              }}
            >
              Clear
            </Button>
          {/if}
        </div>
      {/if}
    </div>
  </section>
{/if}

<style>
  .guest-bar {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-md);
    padding: 14px 16px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .guest-bar__top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .guest-bar__copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .guest-bar__title-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .guest-bar__title {
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .guest-bar__sub {
    font-size: 13px;
    line-height: 1.48;
    color: var(--color-text-secondary);
  }

  .guest-bar__controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding-top: 10px;
    border-top: 1px solid var(--color-border-subtle);
  }

  .guest-bar__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .guest-bar__confirm {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    border-radius: var(--radius-sm);
    background-color: var(--color-error-subtle);
    border: 1px solid var(--color-error-border);
  }

  .guest-bar__confirm-text {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--color-error-fg);
    padding-right: 2px;
  }
</style>
