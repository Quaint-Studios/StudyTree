<script lang="ts">
  import { Check, Copy, Mail } from '@lucide/svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ModalDialog from '#lib/components/molecules/ModalDialog.svelte';
  import {
    TRY_CONTACT_EMAIL,
    TRY_THANK_YOU_OPTIONS,
    buildPlaytestMailtoHref,
    buildPlaytestNoteMessage,
  } from '#lib/domain/playtest/index.ts';

  type Props = {
    open: boolean;
    onclose: () => void;
  };

  const COPY_FEEDBACK_MS = 1800;

  let { open, onclose }: Props = $props();

  const rawId = $props.id();
  const safeId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const titleId = `${safeId}-try-notes-title`;
  const ageInputId = `${safeId}-try-notes-age`;
  const invitedByInputId = `${safeId}-try-notes-ref`;
  const thankYouSelectId = `${safeId}-try-notes-thanks`;
  const notesTextareaId = `${safeId}-try-notes-body`;
  const previewLabelId = `${safeId}-try-notes-preview`;

  let childAgeOrGrade = $state('');
  let invitedBy = $state('');
  let thankYouPreference = $state<string>(TRY_THANK_YOU_OPTIONS[0]);
  let notes = $state('');

  let copiedTarget = $state<'message' | 'email' | null>(null);
  let liveAnnouncement = $state('');
  let copyTimerId: ReturnType<typeof setTimeout> | null = null;

  const noteInput = $derived({
    childAgeOrGrade,
    invitedBy,
    thankYouPreference,
    notes,
  });

  const formattedMessage = $derived(buildPlaytestNoteMessage(noteInput));
  const mailtoHref = $derived(buildPlaytestMailtoHref(noteInput));

  function clearCopyTimer() {
    if (copyTimerId !== null) {
      clearTimeout(copyTimerId);
      copyTimerId = null;
    }
  }

  function fallbackCopyText(text: string): boolean {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let succeeded: boolean;
    try {
      succeeded = document.execCommand('copy');
    } catch {
      succeeded = false;
    }
    document.body.removeChild(textarea);
    return succeeded;
  }

  async function handleCopy(target: 'message' | 'email', text: string, announcement: string) {
    let succeeded: boolean;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        succeeded = true;
      } else {
        succeeded = fallbackCopyText(text);
      }
    } catch {
      succeeded = fallbackCopyText(text);
    }

    if (!succeeded) {
      liveAnnouncement = 'Could not copy automatically. Please select and copy the text.';
      return;
    }

    clearCopyTimer();
    copiedTarget = target;
    liveAnnouncement = announcement;
    copyTimerId = setTimeout(() => {
      copiedTarget = null;
      copyTimerId = null;
    }, COPY_FEEDBACK_MS);
  }

  $effect(() => {
    return () => {
      clearCopyTimer();
    };
  });
</script>

<div class="try-feedback-modal no-print">
  <ModalDialog {open} {titleId} maxWidth="540px" closeLabel="Close send notes dialog" {onclose}>
    {#snippet header()}
      <div class="modal-head-copy">
        <h2 class="modal-head-copy__title" id={titleId}>Send notes to Kris</h2>
        <p class="modal-head-copy__sub">
          Nothing is sent until you tap Open in Email App or copy and send it yourself.
        </p>
      </div>
    {/snippet}

    <span class="sr-only" role="status" aria-live="polite">{liveAnnouncement}</span>

    <div class="note-form">
      <div class="field">
        <label class="field__label" for={ageInputId}>Your child&rsquo;s age or grade</label>
        <input
          id={ageInputId}
          class="field__control"
          type="text"
          maxlength="80"
          placeholder="e.g., 5 years old, or 7th grade"
          bind:value={childAgeOrGrade}
        />
      </div>

      <div class="field">
        <label class="field__label" for={invitedByInputId}>Who invited you? (optional)</label>
        <input
          id={invitedByInputId}
          class="field__control"
          type="text"
          maxlength="80"
          placeholder="Friend's name, or leave blank"
          bind:value={invitedBy}
        />
      </div>

      <div class="field">
        <label class="field__label" for={thankYouSelectId}>
          Would you like the ~$35 thank-you?
        </label>
        <select id={thankYouSelectId} class="field__control" bind:value={thankYouPreference}>
          {#each TRY_THANK_YOU_OPTIONS as option (option)}
            <option value={option}>{option}</option>
          {/each}
        </select>
      </div>

      <div class="field">
        <label class="field__label" for={notesTextareaId}>
          What did you notice, or what topic would help next?
        </label>
        <textarea
          id={notesTextareaId}
          class="field__control field__control--textarea"
          rows={3}
          maxlength="1000"
          placeholder="e.g., Round 4 dots flashed a little fast, and my 6th grader needs fractions."
          bind:value={notes}></textarea>
      </div>

      <div class="field">
        <div class="field__label" id={previewLabelId}>
          Ready-to-send message preview (to {TRY_CONTACT_EMAIL})
        </div>
        <pre class="note-preview" aria-labelledby={previewLabelId}>{formattedMessage}</pre>
      </div>
    </div>

    {#snippet actions()}
      <div class="modal-actions">
        <Button variant="primary" size="md" href={mailtoHref}>
          <Mail size={15} strokeWidth={2} aria-hidden="true" />
          <span>Open in Email App</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="md"
          onclick={() =>
            void handleCopy(
              'message',
              formattedMessage,
              'Copied formatted playtest message to clipboard.',
            )}
        >
          {#if copiedTarget === 'message'}
            <Check size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>Copied!</span>
          {:else}
            <Copy size={15} strokeWidth={2} aria-hidden="true" />
            <span>Copy Message</span>
          {/if}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="md"
          onclick={() =>
            void handleCopy(
              'email',
              TRY_CONTACT_EMAIL,
              `Copied ${TRY_CONTACT_EMAIL} to clipboard.`,
            )}
        >
          {#if copiedTarget === 'email'}
            <Check size={15} strokeWidth={2.2} aria-hidden="true" />
            <span>Copied!</span>
          {:else}
            <Copy size={15} strokeWidth={2} aria-hidden="true" />
            <span>Copy Email</span>
          {/if}
        </Button>
      </div>
    {/snippet}
  </ModalDialog>
</div>

<style>
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .try-feedback-modal :global(.modal-dialog__head) {
    align-items: flex-start;
    border-bottom: 1px solid var(--color-border-subtle);
    padding-bottom: 12px;
  }

  .try-feedback-modal :global(.modal-dialog__actions) {
    justify-content: flex-start;
    padding-top: 2px;
  }

  .modal-head-copy {
    min-width: 0;
  }

  .modal-head-copy__title {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    line-height: 1.2;
    color: var(--color-text);
  }

  .modal-head-copy__sub {
    font-size: 13px;
    line-height: 1.45;
    color: var(--color-text-secondary);
    margin-top: 3px;
  }

  .note-form {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
  }

  .field__label {
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text);
  }

  .field__control {
    width: 100%;
    min-width: 0;
    font: inherit;
    font-size: 14px;
    line-height: 1.45;
    color: var(--color-text);
    background-color: var(--color-input-bg);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-sm);
    padding: 9px 11px;
    box-shadow: var(--color-input-recess);
    transition:
      border-color var(--transition-fast),
      box-shadow var(--transition-fast);
  }

  .field__control::placeholder {
    color: var(--color-text-muted);
  }

  .field__control:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 1px;
    border-color: var(--color-brand-focus-border);
    box-shadow: 0 0 0 3px var(--color-focus-ring);
  }

  .field__control--textarea {
    resize: vertical;
    min-height: 76px;
  }

  .note-preview {
    margin: 0;
    padding: 10px 12px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--color-border);
    background-color: var(--color-surface-subtle);
    color: var(--color-text);
    font-family: var(--font-mono);
    font-size: 12.5px;
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: all;
  }

  .modal-actions {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  @media (max-width: 640px) {
    .try-feedback-modal :global(.modal-backdrop) {
      padding: 0;
      align-items: stretch;
    }

    .try-feedback-modal :global(.modal-dialog) {
      width: 100%;
      max-width: 100% !important;
      height: 100%;
      max-height: 100%;
      border-radius: 0;
      border: 0;
      padding: 18px 16px 24px;
    }

    .modal-actions {
      flex-direction: column;
      align-items: stretch;
    }

    .modal-actions :global(.btn) {
      width: 100%;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .field__control {
      transition: none;
    }
  }

  @media print {
    .try-feedback-modal {
      display: none !important;
    }
  }
</style>
