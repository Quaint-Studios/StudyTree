<script lang="ts">
  import { resolve } from '$app/paths';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import Select, { type SelectOption } from '#lib/components/atoms/Select.svelte';
  import ModalDialog from '#lib/components/molecules/ModalDialog.svelte';
  import { clearGuestProgress, readGuestProgress } from '#lib/client/guest-progress.ts';
  import { getReadyMathLessonById } from '#lib/domain/curriculum/ready-lessons.ts';
  import {
    GUEST_PROGRESS_STORAGE_KEY,
    type GuestProgressStore,
  } from '#lib/domain/progress/guest.ts';
  import {
    DEFAULT_PROGRESS_PROFILE_ID,
    type LessonCompletionTier,
  } from '#lib/domain/progress/index.ts';

  export interface ClaimTargetChildProfile {
    readonly id: string;
    readonly nickname: string;
  }

  type Props = {
    userName: string;
    isChildMode: boolean;
    childProfiles?: readonly ClaimTargetChildProfile[];
    onclaimed?: () => void | Promise<void>;
    class?: string;
  };

  let {
    userName,
    isChildMode,
    childProfiles = [],
    onclaimed,
    class: className = '',
  }: Props = $props();

  const TIER_LABELS: Readonly<Record<LessonCompletionTier, string>> = {
    tricky: 'Tricky',
    growing: 'Growing',
    strong: 'Strong',
    graduate: 'Graduate',
  };

  let guestStore = $state<GuestProgressStore | null>(null);
  let selectedProfileId = $state<string>(DEFAULT_PROGRESS_PROFILE_ID);
  let confirmSaveOpen = $state(false);
  let confirmDismissOpen = $state(false);
  let submitting = $state(false);
  let successMessage = $state<string | null>(null);
  let errorMessage = $state<string | null>(null);

  const entries = $derived(guestStore?.entries ?? []);
  const hasEntries = $derived(entries.length > 0);
  const totalSessions = $derived(
    entries.reduce((total, entry) => total + entry.sessionsCompleted, 0),
  );
  const hasChildProfiles = $derived(childProfiles.length > 0);

  const profileOptions = $derived<readonly SelectOption[]>([
    { value: DEFAULT_PROGRESS_PROFILE_ID, label: `My progress (${userName})` },
    ...childProfiles.map((child) => ({
      value: child.id,
      label: `${child.nickname} (Child profile)`,
    })),
  ]);

  const selectedProfileDescription = $derived.by(() => {
    if (selectedProfileId === DEFAULT_PROGRESS_PROFILE_ID) {
      return `your progress (${userName})`;
    }
    const matched = childProfiles.find((child) => child.id === selectedProfileId);
    return matched ? `${matched.nickname}'s profile` : `your progress (${userName})`;
  });

  const lessonCountSummary = $derived(
    `${entries.length} ${entries.length === 1 ? 'lesson' : 'lessons'} (${totalSessions} ${totalSessions === 1 ? 'session' : 'sessions'})`,
  );

  const saveButtonLabel = $derived(hasChildProfiles ? 'Save progress' : 'Save to my progress');

  $effect(() => {
    if (isChildMode) {
      guestStore = null;
      confirmSaveOpen = false;
      confirmDismissOpen = false;
      return;
    }

    const loaded = readGuestProgress();
    if (loaded !== null && loaded.entries.length === 0) {
      clearGuestProgress();
      guestStore = null;
      confirmSaveOpen = false;
      confirmDismissOpen = false;
    } else {
      guestStore = loaded;
    }

    if (typeof window === 'undefined') {
      return;
    }

    const handleStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== GUEST_PROGRESS_STORAGE_KEY) {
        return;
      }
      const nextStore = readGuestProgress();
      if (nextStore !== null && nextStore.entries.length === 0) {
        clearGuestProgress();
        guestStore = null;
        confirmSaveOpen = false;
        confirmDismissOpen = false;
        return;
      }
      guestStore = nextStore;
      if (!nextStore) {
        confirmSaveOpen = false;
        confirmDismissOpen = false;
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  });

  $effect(() => {
    if (selectedProfileId === DEFAULT_PROGRESS_PROFILE_ID) {
      return;
    }
    const exists = childProfiles.some((child) => child.id === selectedProfileId);
    if (!exists) {
      selectedProfileId = DEFAULT_PROGRESS_PROFILE_ID;
    }
  });

  function getLessonTitle(lessonId: string): string {
    return getReadyMathLessonById(lessonId)?.title ?? lessonId;
  }

  async function handleConfirmClaim() {
    if (isChildMode || submitting || !guestStore || guestStore.entries.length === 0) {
      return;
    }

    submitting = true;
    errorMessage = null;

    const targetLabel = selectedProfileDescription;
    const summary = lessonCountSummary;

    try {
      const response = await fetch(resolve('/learn/progress/claim'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetProfileId: selectedProfileId,
          entries: guestStore.entries,
        }),
      });

      if (!response.ok) {
        let serverError = 'Could not save guest progress right now. Your local copy was kept.';
        try {
          const body = (await response.json()) as { error?: unknown };
          if (typeof body?.error === 'string' && body.error.trim().length > 0) {
            serverError = `${body.error} Your local copy was kept.`;
          }
        } catch {
          // Use fallback error message when response body is not JSON.
        }
        confirmSaveOpen = false;
        errorMessage = serverError;
        return;
      }

      clearGuestProgress();
      guestStore = null;
      confirmSaveOpen = false;
      successMessage = `Saved ${summary} to ${targetLabel} and cleared the local browser copy.`;
      await onclaimed?.();
    } catch {
      confirmSaveOpen = false;
      errorMessage = 'Could not save guest progress right now. Your local copy was kept.';
    } finally {
      submitting = false;
    }
  }

  function handleConfirmDismiss() {
    if (submitting) return;
    clearGuestProgress();
    guestStore = null;
    confirmDismissOpen = false;
    errorMessage = null;
  }
</script>

{#if !isChildMode}
  {#if successMessage}
    <AlertBanner
      tone="success"
      title="Guest progress saved"
      message={successMessage}
      dismissible
      ondismiss={() => {
        successMessage = null;
      }}
      class={className}
    />
  {:else if hasEntries}
    <section class="claim-banner {className}" aria-label="Save local guest progress to account">
      <div class="claim-banner__head">
        <div class="claim-banner__copy">
          <h2 class="claim-banner__title">Save your guest practice to your account?</h2>
          <p class="claim-banner__body">
            We found local guest progress saved in this browser. Confirm below to merge it into your
            account and clear the local copy.
          </p>
        </div>
      </div>

      <div class="claim-banner__chips">
        {#each entries as entry (entry.lessonId)}
          <Badge
            tone="brand-soft"
            size="md"
            label={`${getLessonTitle(entry.lessonId)} \u00b7 ${entry.sessionsCompleted} ${entry.sessionsCompleted === 1 ? 'session' : 'sessions'} \u00b7 ${TIER_LABELS[entry.bestTier]}`}
          />
        {/each}
      </div>

      {#if errorMessage}
        <AlertBanner
          tone="error"
          compact
          message={errorMessage}
          dismissible
          ondismiss={() => {
            errorMessage = null;
          }}
        />
      {/if}

      <div class="claim-banner__foot">
        {#if hasChildProfiles}
          <div class="claim-banner__picker">
            <span class="claim-banner__picker-label">Save to:</span>
            <Select
              bind:value={selectedProfileId}
              options={profileOptions}
              size="sm"
              ariaLabel="Choose profile to save guest progress"
              disabled={submitting}
            />
          </div>
        {:else}
          <p class="claim-banner__note">Merges safely without lowering existing progress.</p>
        {/if}

        <div class="claim-banner__actions">
          <Button
            variant="primary"
            size="sm"
            disabled={submitting}
            onclick={() => {
              errorMessage = null;
              confirmSaveOpen = true;
            }}
          >
            {saveButtonLabel}
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={submitting}
            onclick={() => {
              errorMessage = null;
              confirmDismissOpen = true;
            }}
          >
            Dismiss &amp; clear local
          </Button>
        </div>
      </div>
    </section>

    <ModalDialog
      open={confirmSaveOpen}
      title="Confirm saving guest progress?"
      titleId="claim-save-dialog-title"
      closeDisabled={submitting}
      onclose={() => {
        confirmSaveOpen = false;
      }}
    >
      <p>
        Save <strong>{lessonCountSummary}</strong> into
        <strong>{selectedProfileDescription}</strong>?
      </p>
      <p>
        This one-time merge adds your guest sessions without lowering existing progress, clears the
        local browser copy on this device, and cannot be undone.
      </p>

      {#snippet actions()}
        <Button
          variant="outline"
          size="md"
          disabled={submitting}
          onclick={() => {
            confirmSaveOpen = false;
          }}
        >
          Cancel
        </Button>
        <Button
          variant="primary"
          size="md"
          disabled={submitting}
          onclick={() => void handleConfirmClaim()}
        >
          {submitting ? 'Saving...' : 'Confirm & save'}
        </Button>
      {/snippet}
    </ModalDialog>

    <ModalDialog
      open={confirmDismissOpen}
      title="Clear local guest progress?"
      titleId="claim-dismiss-dialog-title"
      closeDisabled={submitting}
      onclose={() => {
        confirmDismissOpen = false;
      }}
    >
      <p>
        Remove <strong>{lessonCountSummary}</strong> stored in this browser without saving it to your
        account?
      </p>
      <p>This permanently clears the local copy on this device and cannot be undone.</p>

      {#snippet actions()}
        <Button
          variant="outline"
          size="md"
          disabled={submitting}
          onclick={() => {
            confirmDismissOpen = false;
          }}
        >
          Cancel
        </Button>
        <Button
          variant="danger-outline"
          size="md"
          disabled={submitting}
          onclick={handleConfirmDismiss}
        >
          Clear local copy
        </Button>
      {/snippet}
    </ModalDialog>
  {/if}
{/if}

<style>
  .claim-banner {
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    border-radius: var(--radius-md);
    padding: 16px 18px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .claim-banner__head {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  .claim-banner__copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .claim-banner__title {
    font-family: var(--font-display);
    font-size: 16px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .claim-banner__body {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .claim-banner__chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .claim-banner__foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 10px;
    border-top: 1px solid var(--color-brand-subtle-border);
  }

  .claim-banner__picker {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .claim-banner__picker-label {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text);
  }

  .claim-banner__note {
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--color-text-secondary);
  }

  .claim-banner__actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }
</style>
