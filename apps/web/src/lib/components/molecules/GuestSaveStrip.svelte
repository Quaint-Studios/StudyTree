<script lang="ts">
  import { untrack } from 'svelte';
  import { resolve } from '$app/paths';
  import { Check } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import {
    downloadGuestProgressJson,
    readGuestProgress,
    saveGuestLessonCompletion,
    setGuestAutoSave,
  } from '#lib/client/guest-progress.ts';
  import type { GuestProgressStore } from '#lib/domain/progress/guest.ts';
  import {
    normalizeLessonId,
    type LessonCompletionTier,
    type LessonPracticeMode,
  } from '#lib/domain/progress/index.ts';

  type Props = {
    lessonId: string;
    completionTier: LessonCompletionTier;
    practiceMode: LessonPracticeMode;
    sessionNumber: number;
  };

  let { lessonId, completionTier, practiceMode, sessionNumber }: Props = $props();

  let store = $state<GuestProgressStore | null>(null);
  let savedSessionNumber = $state<number | null>(null);
  let storageUnavailable = $state(false);
  let lastHandledSession: number | null = null;

  const canonicalLessonId = $derived(normalizeLessonId(lessonId) ?? lessonId);
  const isSavedThisSession = $derived(savedSessionNumber === sessionNumber && store !== null);
  const autoSaveEnabled = $derived(store?.autoSave === true);
  const savedSessionsForLesson = $derived(
    store?.entries.find((entry) => entry.lessonId === canonicalLessonId)?.sessionsCompleted ?? 0,
  );

  $effect(() => {
    const currentLessonId = lessonId;
    const currentTier = completionTier;
    const currentMode = practiceMode;
    const currentSession = sessionNumber;

    untrack(() => {
      if (lastHandledSession === currentSession) {
        return;
      }
      lastHandledSession = currentSession;

      const existing = readGuestProgress();
      store = existing;
      storageUnavailable = false;

      if (existing?.autoSave) {
        const updated = saveGuestLessonCompletion(
          {
            lessonId: currentLessonId,
            completionTier: currentTier,
            practiceMode: currentMode,
          },
          { enableAutoSave: true },
        );
        if (updated) {
          store = updated;
          savedSessionNumber = currentSession;
        } else {
          storageUnavailable = true;
        }
      }
    });
  });

  function handleSaveOnce() {
    if (isSavedThisSession) return;
    const updated = saveGuestLessonCompletion({
      lessonId,
      completionTier,
      practiceMode,
    });
    if (updated) {
      store = updated;
      savedSessionNumber = sessionNumber;
      storageUnavailable = false;
    } else {
      storageUnavailable = true;
    }
  }

  function handleAutoSaveChange(event: Event & { currentTarget: HTMLInputElement }) {
    const inputEl = event.currentTarget;
    const nextChecked = inputEl.checked;

    if (nextChecked) {
      const updated = isSavedThisSession
        ? setGuestAutoSave(true)
        : saveGuestLessonCompletion(
            {
              lessonId,
              completionTier,
              practiceMode,
            },
            { enableAutoSave: true },
          );
      if (updated) {
        store = updated;
        savedSessionNumber = sessionNumber;
        storageUnavailable = false;
      } else {
        storageUnavailable = true;
        inputEl.checked = autoSaveEnabled;
      }
      return;
    }

    const hadEntries = (store?.entries.length ?? 0) > 0;
    const updated = setGuestAutoSave(false);
    if (updated !== null) {
      store = updated;
      storageUnavailable = false;
    } else if (!hadEntries) {
      store = null;
      storageUnavailable = false;
    } else {
      storageUnavailable = true;
      inputEl.checked = autoSaveEnabled;
    }
  }

  function handleExportJson() {
    if (!store) return;
    downloadGuestProgressJson(store);
  }
</script>

<div class="guest-strip">
  {#if isSavedThisSession}
    <div class="guest-strip__status" role="status" aria-live="polite">
      <Check size={14} strokeWidth={2.4} aria-hidden="true" />
      <span>
        Saved on this device ({savedSessionsForLesson}
        {savedSessionsForLesson === 1 ? 'session' : 'sessions'})
      </span>
    </div>
  {/if}

  <div class="guest-strip__row">
    {#if isSavedThisSession}
      <Button variant="outline" size="sm" onclick={handleExportJson}>Export JSON</Button>
    {:else}
      <Button variant="outline" size="sm" onclick={handleSaveOnce}>Save on this device</Button>
    {/if}

    <label class="guest-strip__checkbox">
      <input type="checkbox" checked={autoSaveEnabled} onchange={handleAutoSaveChange} />
      <span>Always save on this device</span>
    </label>
  </div>

  {#if storageUnavailable}
    <p class="guest-strip__error" role="alert">Could not save to browser storage on this device.</p>
  {/if}

  <p class="guest-strip__note">
    Parents and learners 13+ can
    <!-- eslint-disable svelte/no-navigation-without-resolve -->
    <a href={`${resolve('/signup')}?redirectTo=/learn`} class="guest-strip__link">
      create a free account
    </a>
    or
    <a href={`${resolve('/login')}?redirectTo=/learn`} class="guest-strip__link">sign in</a>
    <!-- eslint-enable svelte/no-navigation-without-resolve -->
    to sync across devices.
  </p>
</div>

<style>
  .guest-strip {
    width: 100%;
    max-width: 390px;
    margin-top: 8px;
    padding-top: 14px;
    border-top: 1px solid var(--color-border);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    text-align: center;
  }

  .guest-strip__status {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    font-size: 13.5px;
    font-weight: 700;
    color: var(--color-brand-subtle-fg);
  }

  .guest-strip__row {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 8px 12px;
  }

  .guest-strip__checkbox {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--color-text-secondary);
    cursor: pointer;
    user-select: none;
  }

  .guest-strip__checkbox input {
    width: 16px;
    height: 16px;
    accent-color: var(--color-brand-active);
    cursor: pointer;
  }

  .guest-strip__checkbox input:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .guest-strip__error {
    font-size: 12.5px;
    font-weight: 500;
    color: var(--color-error-fg);
  }

  .guest-strip__note {
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--color-text-muted);
  }

  .guest-strip__link {
    color: var(--color-brand-subtle-fg);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  .guest-strip__link:hover {
    color: var(--color-text);
  }

  .guest-strip__link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
    border-radius: 3px;
  }
</style>
