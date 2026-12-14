<script lang="ts">
  import { untrack } from 'svelte';
  import { refreshAll } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { RefreshCw } from '@lucide/svelte';
  import type { ChildExitLockMode, ChildProfileSummary } from '#lib/domain/family/index.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ChildAvatar from '#lib/components/atoms/ChildAvatar.svelte';
  import TextField from '#lib/components/atoms/TextField.svelte';

  type SwitchResult = {
    mode: 'self' | 'child';
    childId?: string;
  };

  type Props = {
    open: boolean;
    lockMode: ChildExitLockMode;
    allowSiblingSwitch?: boolean;
    siblings?: readonly ChildProfileSummary[];
    activeChildId?: string | null;
    preview?: boolean;
    onClose: () => void;
    onSwitched?: (result: SwitchResult) => void;
  };

  let {
    open,
    lockMode,
    allowSiblingSwitch = false,
    siblings = [],
    activeChildId = null,
    preview = false,
    onClose,
    onSwitched,
  }: Props = $props();

  let step = $state<'switcher' | 'unlock'>('unlock');
  let password = $state('');
  let mathAnswer = $state('');
  let mathChallenge = $state<{ challengeToken: string; a: number; b: number } | null>(null);
  let loadingChallenge = $state(false);
  let submitting = $state(false);
  let switchingChildId = $state<string | null>(null);
  let errorMessage = $state<string | null>(null);
  let previewSuccess = $state<string | null>(null);

  let challengeRequestSeq = 0;

  const canShowSiblingStep = $derived(
    !preview && lockMode !== 'none' && allowSiblingSwitch && siblings.length > 1,
  );

  const modalTitle = $derived(
    step === 'switcher' ? 'Switch learner profile' : 'Switch back to Parent',
  );

  const modalBadge = $derived.by(() => {
    if (preview) {
      if (lockMode === 'password') return 'Preview: password';
      if (lockMode === 'math_check') return 'Preview: quick check';
      return 'Preview: one-click';
    }
    return step === 'switcher' ? 'Child switcher' : 'Parent check';
  });

  async function safeRefreshAll(): Promise<void> {
    try {
      await refreshAll();
    } catch {
      // Allow isolated component rendering outside the SvelteKit router context.
    }
  }

  async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
    try {
      const payload = (await response.json()) as { error?: unknown };
      if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
        return payload.error;
      }
    } catch {
      // Fall back to the default message when response JSON is absent.
    }
    return fallback;
  }

  async function loadMathChallenge(): Promise<void> {
    const seq = ++challengeRequestSeq;
    loadingChallenge = true;
    errorMessage = null;
    mathAnswer = '';

    try {
      const response = await fetch(resolve('/family/switch'), {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });

      if (seq !== challengeRequestSeq) return;

      if (!response.ok) {
        mathChallenge = null;
        errorMessage = await parseErrorMessage(
          response,
          'Could not load verification question. Please try again.',
        );
        return;
      }

      const data = (await response.json()) as {
        challengeToken?: unknown;
        a?: unknown;
        b?: unknown;
      };
      if (
        typeof data.challengeToken === 'string' &&
        typeof data.a === 'number' &&
        typeof data.b === 'number'
      ) {
        mathChallenge = {
          challengeToken: data.challengeToken,
          a: data.a,
          b: data.b,
        };
      } else {
        mathChallenge = null;
        errorMessage = 'Could not load verification question. Please try again.';
      }
    } catch {
      if (seq !== challengeRequestSeq) return;
      mathChallenge = null;
      errorMessage = 'Could not load verification question right now. Please try again.';
    } finally {
      if (seq === challengeRequestSeq) {
        loadingChallenge = false;
      }
    }
  }

  function enterUnlockStep() {
    step = 'unlock';
    errorMessage = null;
    previewSuccess = null;
    password = '';
    mathAnswer = '';
    if (lockMode === 'math_check') {
      void loadMathChallenge();
    }
  }

  function handleClose() {
    if (submitting || switchingChildId !== null) return;
    onClose();
  }

  function handleKeydown(event: KeyboardEvent) {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      handleClose();
    }
  }

  async function handleSiblingSelect(childId: string) {
    if (switchingChildId !== null || submitting) return;
    if (childId === activeChildId) {
      onClose();
      return;
    }

    switchingChildId = childId;
    errorMessage = null;

    try {
      const response = await fetch(resolve('/family/switch'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: 'child', childId }),
      });

      if (!response.ok) {
        errorMessage = await parseErrorMessage(
          response,
          'Could not switch learner profile right now.',
        );
        return;
      }

      await safeRefreshAll();
      onSwitched?.({ mode: 'child', childId });
      onClose();
    } catch {
      errorMessage = 'Could not switch learner profile right now. Please try again.';
    } finally {
      switchingChildId = null;
    }
  }

  async function handleUnlockSubmit(event: SubmitEvent) {
    event.preventDefault();
    if (submitting) return;

    errorMessage = null;
    previewSuccess = null;

    const payload: Record<string, unknown> = { target: 'self' };
    if (preview) {
      payload.preview = true;
      payload.previewLockMode = lockMode;
    }

    if (lockMode === 'password') {
      if (password.length === 0) {
        errorMessage = 'Please enter your parent password.';
        return;
      }
      payload.password = password;
    } else if (lockMode === 'math_check') {
      if (!mathChallenge) {
        errorMessage = 'Load a verification question first.';
        return;
      }
      const trimmedAnswer = mathAnswer.trim();
      if (trimmedAnswer.length === 0) {
        errorMessage = 'Please enter an answer to continue.';
        return;
      }
      payload.challengeToken = mathChallenge.challengeToken;
      payload.answer = trimmedAnswer;
    }

    submitting = true;
    try {
      const response = await fetch(resolve('/family/switch'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        errorMessage = await parseErrorMessage(
          response,
          lockMode === 'password'
            ? 'Incorrect password. Please try again.'
            : 'Incorrect answer or expired challenge. Please try again.',
        );
        if (lockMode === 'password') {
          password = '';
        } else if (lockMode === 'math_check') {
          mathAnswer = '';
        }
        return;
      }

      if (preview) {
        password = '';
        mathAnswer = '';
        previewSuccess =
          lockMode === 'password'
            ? 'Password check passed. Exit lock is working as expected.'
            : 'Quick parent check passed. Exit lock is working as expected.';
        return;
      }

      await safeRefreshAll();
      onSwitched?.({ mode: 'self' });
      onClose();
    } catch {
      errorMessage = 'Could not verify right now. Please try again.';
    } finally {
      submitting = false;
    }
  }

  $effect(() => {
    if (!open) {
      challengeRequestSeq += 1;
      return;
    }

    untrack(() => {
      password = '';
      mathAnswer = '';
      mathChallenge = null;
      errorMessage = null;
      previewSuccess = null;
      submitting = false;
      switchingChildId = null;

      if (canShowSiblingStep) {
        step = 'switcher';
      } else {
        step = 'unlock';
        if (lockMode === 'math_check') {
          void loadMathChallenge();
        }
      }
    });
  });
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
  <div class="exit-layer">
    <div class="exit-backdrop" onclick={handleClose} aria-hidden="true"></div>
    <div class="exit-modal" role="dialog" aria-modal="true" aria-labelledby="exit-lock-title">
      <div class="exit-modal__head">
        <h2 id="exit-lock-title" class="exit-modal__title">{modalTitle}</h2>
        <Badge tone="info" size="sm" label={modalBadge} />
      </div>

      {#if errorMessage}
        <AlertBanner tone="error" compact message={errorMessage} />
      {/if}

      {#if previewSuccess}
        <AlertBanner tone="success" compact message={previewSuccess} />
      {/if}

      {#if step === 'switcher'}
        <p class="exit-modal__desc">
          Tap a child profile to switch learners, or unlock to return to Parent mode.
        </p>

        <div class="sibling-list">
          {#each siblings as child (child.id)}
            {@const isCurrent = child.id === activeChildId}
            {@const isSwitching = switchingChildId === child.id}
            <button
              type="button"
              class="sibling-btn"
              class:sibling-btn--current={isCurrent}
              disabled={switchingChildId !== null}
              onclick={() => handleSiblingSelect(child.id)}
            >
              <span class="sibling-btn__left">
                <ChildAvatar icon={child.avatarIcon} color={child.avatarColor} size="sm" />
                <span class="sibling-btn__name">{child.nickname}</span>
              </span>
              {#if isCurrent}
                <Badge tone="brand-soft" size="sm" label="Current" />
              {:else if isSwitching}
                <span class="sibling-btn__hint">Switching...</span>
              {:else}
                <span class="sibling-btn__hint">Switch</span>
              {/if}
            </button>
          {/each}
        </div>

        <div class="exit-modal__divider" aria-hidden="true"></div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          fullWidth
          disabled={switchingChildId !== null}
          onclick={enterUnlockStep}
        >
          Switch to Parent / Settings ({lockMode === 'password'
            ? 'Requires password'
            : 'Requires parent check'})
        </Button>

        <div class="exit-modal__foot">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={switchingChildId !== null}
            onclick={handleClose}
          >
            Cancel
          </Button>
        </div>
      {:else if lockMode === 'none'}
        {#if preview}
          <AlertBanner
            tone="success"
            title="One-click switch active"
            message="Selecting the profile switcher in the top bar switches directly back to your parent profile or another child profile with no exit prompt."
          />
          <div class="exit-modal__foot">
            <Button type="button" variant="primary" size="sm" onclick={handleClose}>Got it</Button>
          </div>
        {:else}
          <form class="exit-modal__form" onsubmit={handleUnlockSubmit}>
            <p class="exit-modal__desc">
              Switch directly back to your parent profile to manage family settings.
            </p>
            <div class="exit-modal__foot">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={submitting}
                onclick={handleClose}
              >
                Stay in child mode
              </Button>
              <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                {submitting ? 'Switching...' : 'Switch to Parent'}
              </Button>
            </div>
          </form>
        {/if}
      {:else if previewSuccess}
        <div class="exit-modal__foot">
          <Button type="button" variant="primary" size="sm" onclick={handleClose}>Done</Button>
        </div>
      {:else if lockMode === 'password'}
        <form class="exit-modal__form" onsubmit={handleUnlockSubmit}>
          <p class="exit-modal__desc">
            Enter your parent account password to leave child mode and return to your parent
            profile.
          </p>

          <TextField
            id="exit-lock-password"
            name="password"
            type="password"
            label="Account password"
            bind:value={password}
            placeholder="Enter your parent password"
            autocomplete="current-password"
            maxlength={128}
            invalid={Boolean(errorMessage)}
            disabled={submitting}
            required
          />

          <div class="exit-modal__foot">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting}
              onclick={handleClose}
            >
              {preview ? 'Cancel' : 'Stay in child mode'}
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={submitting}>
              {submitting ? 'Checking...' : preview ? 'Test unlock' : 'Unlock & Switch'}
            </Button>
          </div>
        </form>
      {:else}
        <form class="exit-modal__form" onsubmit={handleUnlockSubmit}>
          <p class="exit-modal__desc">Quick parent check before leaving child mode:</p>

          <div class="math-prompt" aria-live="polite">
            {#if loadingChallenge}
              <span class="math-prompt__loading">Loading question...</span>
            {:else if mathChallenge}
              <span class="math-prompt__expr">{mathChallenge.a} x {mathChallenge.b} = ?</span>
            {:else}
              <span class="math-prompt__loading">Question unavailable</span>
            {/if}
          </div>

          <div class="math-input-row">
            <div class="math-input-field">
              <label class="math-label" for="exit-lock-math-answer">Answer</label>
              <input
                id="exit-lock-math-answer"
                name="answer"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                placeholder="Type the answer"
                class="math-input"
                class:math-input--error={Boolean(errorMessage)}
                bind:value={mathAnswer}
                disabled={submitting || loadingChallenge || !mathChallenge}
                required
              />
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingChallenge || submitting}
              onclick={() => void loadMathChallenge()}
            >
              <RefreshCw size={14} strokeWidth={1.9} aria-hidden="true" />
              <span>New question</span>
            </Button>
          </div>

          <div class="exit-modal__foot">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={submitting}
              onclick={handleClose}
            >
              {preview ? 'Cancel' : 'Stay in child mode'}
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={submitting || loadingChallenge || !mathChallenge}
            >
              {submitting ? 'Checking...' : 'Continue'}
            </Button>
          </div>
        </form>
      {/if}
    </div>
  </div>
{/if}

<style>
  .exit-layer {
    position: fixed;
    inset: 0;
    z-index: var(--z-drawer);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }

  .exit-backdrop {
    position: fixed;
    inset: 0;
    background-color: rgba(15, 14, 12, 0.56);
  }

  .exit-modal {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 440px;
    max-height: calc(100svh - 40px);
    overflow-y: auto;
    background-color: var(--color-surface-elevated);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    padding: 22px;
    box-shadow: var(--shadow-lg);
    display: flex;
    flex-direction: column;
    gap: 14px;
    text-align: left;
  }

  .exit-modal__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .exit-modal__title {
    font-family: var(--font-display);
    font-size: 19px;
    font-weight: 700;
    line-height: 1.25;
    color: var(--color-text);
  }

  .exit-modal__desc {
    font-size: 13.5px;
    line-height: 1.5;
    color: var(--color-text-secondary);
  }

  .exit-modal__form {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .exit-modal__divider {
    height: 1px;
    background-color: var(--color-border-subtle);
  }

  .exit-modal__foot {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    flex-wrap: wrap;
    padding-top: 2px;
  }

  .sibling-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .sibling-btn {
    width: 100%;
    min-height: 48px;
    padding: 8px 12px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--color-btn-outline-border);
    background-color: var(--color-btn-outline-bg);
    box-shadow:
      inset 0 1px 0 var(--color-btn-sheen),
      inset 0 -2.5px 0 var(--color-btn-outline-lip),
      var(--color-btn-outline-shadow);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    text-align: left;
    transition: background-color 120ms ease;
  }

  .sibling-btn:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
  }

  .sibling-btn:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .sibling-btn--current {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-focus-border);
  }

  .sibling-btn__left {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .sibling-btn__name {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .sibling-btn__hint {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-muted);
    flex-shrink: 0;
  }

  .math-prompt {
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    background-color: var(--color-bg);
    border: 1px solid var(--color-border);
    text-align: center;
  }

  .math-prompt__expr {
    font-family: var(--font-display);
    font-size: 24px;
    font-weight: 700;
    color: var(--color-text);
    font-variant-numeric: tabular-nums;
  }

  .math-prompt__loading {
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text-muted);
  }

  .math-input-row {
    display: flex;
    align-items: flex-end;
    gap: 10px;
    flex-wrap: wrap;
  }

  .math-input-field {
    flex: 1 1 160px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .math-label {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
  }

  .math-input {
    width: 100%;
    height: 44px;
    padding: 0 14px;
    border-radius: var(--radius-sm);
    font-size: 16px;
    color: var(--color-text);
    background-color: var(--color-input-bg);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-input-recess);
  }

  .math-input:focus {
    outline: none;
    border-color: var(--color-brand-border);
    box-shadow:
      var(--color-input-recess),
      0 0 0 3px var(--color-focus-ring);
  }

  .math-input--error {
    border-color: var(--color-error-border);
    background-color: var(--color-error-subtle);
  }

  @media (prefers-reduced-motion: reduce) {
    .sibling-btn {
      transition: none;
    }
  }
</style>
