<script lang="ts">
  import { enhance } from '$app/forms';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { X } from '@lucide/svelte';
  import {
    FEEDBACK_TOPICS,
    FEEDBACK_TOPIC_LABELS,
    MAX_FEEDBACK_MESSAGE_LENGTH,
    type FeedbackTopic,
  } from '#lib/domain/feedback/index.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  type EmailOptInModalTarget =
    { readonly kind: 'composer' } | { readonly kind: 'thread'; readonly threadId: string };

  let { data, form }: Props = $props();

  let composerOpen = $state(false);
  let composerTopic = $state<FeedbackTopic>('feedback');
  let composerBody = $state('');
  let composerNotify = $state(false);
  let replyBody = $state('');
  let submittingAction = $state<string | null>(null);
  let emailModalTarget = $state<EmailOptInModalTarget | null>(null);
  let dismissedAlert = $state<string | null>(null);
  let msgStackEl: HTMLDivElement | undefined = $state();

  const showComposer = $derived(composerOpen || data.threads.length === 0);
  const atOpenLimit = $derived(data.openThreadCount >= data.maxOpenThreads);
  const activeThread = $derived(data.activeThread);
  const effectiveComposerNotify = $derived(composerNotify && data.emailVerified);

  const alertMessage = $derived.by(() => {
    if (!form) {
      return null;
    }
    if ('error' in form && typeof form.error === 'string' && form.error.length > 0) {
      return { tone: 'error' as const, text: form.error };
    }
    if ('notice' in form && typeof form.notice === 'string' && form.notice.length > 0) {
      const tone =
        'tone' in form && form.tone === 'warning' ? ('warning' as const) : ('success' as const);
      return { tone, text: form.notice };
    }
    return null;
  });

  const visibleAlert = $derived(
    alertMessage && alertMessage.text !== dismissedAlert ? alertMessage : null,
  );

  $effect(() => {
    if (alertMessage) {
      dismissedAlert = null;
    }
  });

  $effect(() => {
    if (
      form &&
      'action' in form &&
      form.action === 'createThread' &&
      'values' in form &&
      form.values
    ) {
      composerOpen = true;
      const val = form.values as { topic?: string; body?: string; notifyByEmail?: boolean };
      if (val.topic && FEEDBACK_TOPICS.includes(val.topic as FeedbackTopic)) {
        composerTopic = val.topic as FeedbackTopic;
      }
      if (typeof val.body === 'string') {
        composerBody = val.body;
      }
      if (typeof val.notifyByEmail === 'boolean') {
        composerNotify = val.notifyByEmail;
      }
    }
  });

  $effect(() => {
    const threadId = activeThread?.id;
    const msgCount = activeThread?.messages.length ?? 0;
    if (threadId && msgCount > 0 && msgStackEl) {
      msgStackEl.scrollTop = msgStackEl.scrollHeight;
    }
  });

  function formatTimestamp(iso: string): string {
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
      return iso;
    }
    try {
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      }).format(parsed);
    } catch {
      return iso;
    }
  }

  function handleComposerNotifyClick() {
    if (!data.emailVerified) {
      return;
    }
    if (composerNotify) {
      composerNotify = false;
      return;
    }
    emailModalTarget = { kind: 'composer' };
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (emailModalTarget && event.key === 'Escape' && submittingAction === null) {
      event.preventDefault();
      emailModalTarget = null;
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<SeoHead
  title="Feedback & Notes | StudyTree"
  description="Private direct feedback inbox for verified adult StudyTree accounts."
  path="/feedback"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

{#if data.accessStatus === 'under_18'}
  <section class="guard-page" aria-labelledby="feedback-guard-heading">
    <article class="card">
      <div class="card__body">
        <h1 id="feedback-guard-heading" class="card__title">Available for adult accounts (18+)</h1>
        <p class="guard-copy">
          Direct feedback notes are available to parents, instructors, and learners 18 and older.
        </p>
        <div class="guard-actions">
          <Button variant="outline" size="md" href={resolve('/learn')}>Back to Learn</Button>
        </div>
      </div>
    </article>
  </section>
{:else}
  <section class="feedback-page">
    <header class="page-head">
      <div class="page-head__copy">
        <h1 class="page-title">Feedback &amp; direct notes</h1>
        <p class="page-sub">
          Our founder Kris and the StudyTree team read every note and reply when we can. Share
          feedback, flag a snag, or just say hi.
        </p>
      </div>
      {#if data.threads.length > 0}
        <div class="page-head__actions">
          <Button
            variant={showComposer ? 'outline' : 'primary'}
            size="sm"
            onclick={() => {
              composerOpen = !composerOpen;
            }}
          >
            {showComposer ? 'Close new note' : '+ New note'}
          </Button>
        </div>
      {/if}
    </header>

    {#if visibleAlert}
      <AlertBanner
        tone={visibleAlert.tone}
        compact
        message={visibleAlert.text}
        dismissible
        ondismiss={() => {
          dismissedAlert = visibleAlert.text;
        }}
      />
    {/if}

    {#if showComposer}
      <section class="card" aria-labelledby="new-note-title">
        <div class="card__head">
          <h2 class="card__title" id="new-note-title">Send a new note</h2>
          <span class="card__meta">
            {data.openThreadCount} / {data.maxOpenThreads} open threads
          </span>
        </div>

        <form
          method="POST"
          action="?/createThread"
          use:enhance={() => {
            submittingAction = 'createThread';
            return async ({ result, update }) => {
              await update({ reset: false });
              submittingAction = null;
              if (result.type === 'success' && result.data && 'threadId' in result.data) {
                const createdId = String(result.data.threadId);
                composerBody = '';
                composerNotify = false;
                composerOpen = false;
                // eslint-disable-next-line svelte/no-navigation-without-resolve
                await goto(`${resolve('/feedback')}?thread=${encodeURIComponent(createdId)}`, {
                  replace: true,
                  reset: false,
                });
              }
            };
          }}
        >
          <input type="hidden" name="topic" value={composerTopic} />
          <input
            type="hidden"
            name="notifyByEmail"
            value={effectiveComposerNotify ? 'true' : 'false'}
          />

          <div class="card__body">
            <div>
              <div class="field-label"><span>Topic</span></div>
              <div class="topic-group" role="group" aria-label="Choose a topic">
                {#each FEEDBACK_TOPICS as topicKey (topicKey)}
                  <button
                    type="button"
                    class="topic-chip"
                    class:is-active={composerTopic === topicKey}
                    aria-pressed={composerTopic === topicKey}
                    disabled={submittingAction !== null}
                    onclick={() => {
                      composerTopic = topicKey;
                    }}
                  >
                    {FEEDBACK_TOPIC_LABELS[topicKey]}
                  </button>
                {/each}
              </div>
            </div>

            <div>
              <label class="field-label" for="new-note-body">
                <span>Your message</span>
                <span class="field-count">
                  {composerBody.length} / {MAX_FEEDBACK_MESSAGE_LENGTH}
                </span>
              </label>
              <textarea
                id="new-note-body"
                name="body"
                class="textarea"
                maxlength={MAX_FEEDBACK_MESSAGE_LENGTH}
                bind:value={composerBody}
                disabled={submittingAction !== null || atOpenLimit}
                placeholder="Write in plain text. Share what worked, what felt off, or say hello..."
              ></textarea>
              <p class="privacy-hint">
                Privacy reminder: Please avoid including a child&#39;s full name, birth date,
                school, passwords, or sensitive medical or financial details. This inbox is private
                between you and the StudyTree team, and is not monitored for emergencies.
              </p>
            </div>

            {#if atOpenLimit}
              <AlertBanner
                tone="info"
                compact
                message="You currently have 3 open conversations. Add a follow-up to an existing thread below or wait for one to close before starting another."
              />
            {/if}

            {#if !data.emailVerified}
              <AlertBanner
                tone="warning"
                title="Verify your email to enable reply alerts"
                message="You can still send notes right now and check replies here anytime. Verify your email in Account Settings to turn on email notifications."
              >
                {#snippet action()}
                  <Button variant="outline" size="sm" href={resolve('/account')}>
                    Account Settings
                  </Button>
                {/snippet}
              </AlertBanner>
            {/if}

            <div class="toggle-box">
              <div class="toggle-box__copy">
                <div class="toggle-box__title">Notify me by email</div>
                <p class="toggle-box__sub">
                  Off by default. When on, we email a confirmation when you send this note and alert
                  you when the StudyTree team replies (zero message text echoed in email). Turn off
                  anytime in one click.
                </p>
              </div>
              <button
                type="button"
                class="switch"
                class:is-on={effectiveComposerNotify}
                role="switch"
                aria-checked={effectiveComposerNotify}
                aria-label="Notify me by email"
                disabled={!data.emailVerified || submittingAction !== null || atOpenLimit}
                onclick={handleComposerNotifyClick}
              ></button>
            </div>
          </div>

          <div class="card__foot">
            <span class="foot-note">
              Plain text only &middot; Included in your data export &middot; Removed if you delete
              your account
            </span>
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={submittingAction !== null ||
                atOpenLimit ||
                composerBody.trim().length === 0}
            >
              {submittingAction === 'createThread' ? 'Sending...' : 'Send note'}
            </Button>
          </div>
        </form>
      </section>
    {/if}

    {#if activeThread}
      <section class="card" aria-labelledby="thread-view-title">
        <div class="card__head">
          <div class="thread-head__left">
            <h2 class="card__title" id="thread-view-title">
              Your thread: {FEEDBACK_TOPIC_LABELS[activeThread.topic]}
            </h2>
            {#if activeThread.status === 'closed'}
              <Badge tone="neutral" size="sm" label="Closed" />
            {:else}
              <Badge tone="brand-soft" size="sm" label="Open" />
            {/if}
          </div>

          <div class="thread-head__right">
            {#if activeThread.notifyByEmail}
              <Badge tone="success" size="sm" label="Email alerts: On" />
              <form
                method="POST"
                action="?/setEmailAlerts"
                use:enhance={() => {
                  submittingAction = 'setEmailAlerts';
                  return async ({ update }) => {
                    await update({ reset: false });
                    submittingAction = null;
                  };
                }}
              >
                <input type="hidden" name="threadId" value={activeThread.id} />
                <input type="hidden" name="enabled" value="false" />
                <Button
                  type="submit"
                  variant="outline"
                  size="xs"
                  disabled={submittingAction !== null}
                >
                  Turn off
                </Button>
              </form>
            {:else}
              <Badge tone="neutral" size="sm" label="Email alerts: Off" />
              {#if data.emailVerified}
                <Button
                  variant="outline"
                  size="xs"
                  disabled={submittingAction !== null}
                  onclick={() => {
                    emailModalTarget = { kind: 'thread', threadId: activeThread.id };
                  }}
                >
                  Turn on
                </Button>
              {/if}
            {/if}
          </div>
        </div>

        <div class="card__body">
          {#if data.threads.length > 1}
            <nav class="topic-group" aria-label="Your feedback threads">
              {#each data.threads as threadItem (threadItem.id)}
                <!-- eslint-disable svelte/no-navigation-without-resolve -->
                <a
                  href={`${resolve('/feedback')}?thread=${encodeURIComponent(threadItem.id)}`}
                  class="topic-chip"
                  class:is-active={threadItem.id === activeThread.id}
                  aria-current={threadItem.id === activeThread.id ? 'true' : undefined}
                >
                  <!-- eslint-enable svelte/no-navigation-without-resolve -->
                  <span>
                    {FEEDBACK_TOPIC_LABELS[threadItem.topic]} ({threadItem.messageCount})
                  </span>
                  {#if threadItem.hasUnreadReply}
                    <span class="unread-dot" aria-label="New reply"></span>
                  {/if}
                </a>
              {/each}
            </nav>
          {/if}

          <div class="msg-stack" bind:this={msgStackEl} aria-label="Conversation messages">
            {#each activeThread.messages as message (message.id)}
              <article
                class="msg-card"
                class:msg-card--team={message.senderRole === 'admin'}
                class:msg-card--purged={message.redacted}
              >
                <div class="msg-card__head">
                  <span class="msg-card__sender">
                    <span>{message.senderLabel}</span>
                    {#if message.senderRole === 'admin'}
                      <Badge tone="brand-soft" size="sm" label="Team" />
                    {/if}
                  </span>
                  <time class="msg-card__time" datetime={message.createdAt}>
                    {formatTimestamp(message.createdAt)}
                  </time>
                </div>
                <p class="msg-card__body">{message.body}</p>
              </article>
            {/each}
          </div>

          {#if activeThread.status === 'open' && activeThread.messageCount < data.maxMessagesPerThread}
            <form
              method="POST"
              action="?/replyThread"
              class="reply-dock"
              use:enhance={() => {
                submittingAction = 'replyThread';
                return async ({ result, update }) => {
                  await update({ reset: false });
                  submittingAction = null;
                  if (result.type === 'success') {
                    replyBody = '';
                  }
                };
              }}
            >
              <input type="hidden" name="threadId" value={activeThread.id} />
              <label class="sr-only" for="user-reply-body">Follow-up message</label>
              <textarea
                id="user-reply-body"
                name="body"
                class="textarea textarea--reply"
                maxlength={MAX_FEEDBACK_MESSAGE_LENGTH}
                bind:value={replyBody}
                disabled={submittingAction !== null}
                placeholder="Add a follow-up note to this thread..."></textarea>
              <div class="reply-dock__foot">
                <span class="card__meta">
                  {activeThread.messageCount} / {data.maxMessagesPerThread} messages in thread &middot;
                  Inactive threads auto-purge after 365 days
                </span>
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  disabled={submittingAction !== null || replyBody.trim().length === 0}
                >
                  {submittingAction === 'replyThread' ? 'Sending...' : 'Send follow-up'}
                </Button>
              </div>
            </form>
          {:else if activeThread.status === 'closed'}
            <div class="reply-dock">
              <p class="closed-note">
                This conversation is closed. Click + New note above anytime if something new comes
                up.
              </p>
            </div>
          {:else}
            <div class="reply-dock">
              <p class="closed-note">
                This conversation has reached the {data.maxMessagesPerThread}-message limit. Start a
                new note to continue.
              </p>
            </div>
          {/if}
        </div>
      </section>
    {/if}
  </section>
{/if}

{#if emailModalTarget}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={(event) => {
      if (event.target === event.currentTarget && submittingAction === null) {
        emailModalTarget = null;
      }
    }}
  >
    <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="email-opt-in-title">
      <div class="modal-dialog__head">
        <h2 class="modal-dialog__title" id="email-opt-in-title">Turn on email notifications?</h2>
        <button
          type="button"
          class="modal-dialog__close"
          aria-label="Close dialog"
          disabled={submittingAction !== null}
          onclick={() => {
            emailModalTarget = null;
          }}
        >
          <X size={16} strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>

      <div class="modal-dialog__body">
        <p>
          We will use your verified account email (<strong>{data.accountEmail}</strong>) for this
          conversation:
        </p>
        <ul class="modal-dialog__list">
          <li>Send a confirmation email when your note is received.</li>
          <li>
            Email you when the StudyTree team posts a reply (with zero message text echoed in the
            email).
          </li>
          <li>
            You can turn this off anytime in one click inside StudyTree or from any notification
            email.
          </li>
        </ul>
      </div>

      <div class="modal-dialog__actions">
        <Button
          variant="outline"
          size="sm"
          disabled={submittingAction !== null}
          onclick={() => {
            emailModalTarget = null;
          }}
        >
          Cancel
        </Button>

        {#if emailModalTarget.kind === 'composer'}
          <Button
            variant="primary"
            size="sm"
            onclick={() => {
              composerNotify = true;
              emailModalTarget = null;
            }}
          >
            Turn on email alerts
          </Button>
        {:else}
          <form
            method="POST"
            action="?/setEmailAlerts"
            use:enhance={() => {
              submittingAction = 'setEmailAlerts';
              return async ({ update }) => {
                await update({ reset: false });
                submittingAction = null;
                emailModalTarget = null;
              };
            }}
          >
            <input type="hidden" name="threadId" value={emailModalTarget.threadId} />
            <input type="hidden" name="enabled" value="true" />
            <Button type="submit" variant="primary" size="sm" disabled={submittingAction !== null}>
              {submittingAction === 'setEmailAlerts' ? 'Turning on...' : 'Turn on email alerts'}
            </Button>
          </form>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .guard-page {
    width: 100%;
    max-width: 560px;
    margin: 16px auto 40px;
  }

  .guard-copy {
    font-size: 15px;
    line-height: 1.58;
    color: var(--color-text-secondary);
  }

  .guard-actions {
    display: flex;
    gap: 10px;
    flex-wrap: wrap;
    padding-top: 4px;
  }

  .feedback-page {
    width: 100%;
    max-width: 740px;
    margin: 0 auto;
    padding: 8px 0 40px;
    display: flex;
    flex-direction: column;
    gap: 22px;
  }

  .page-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }

  .page-head__copy {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .page-head__actions {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .page-title {
    font-family: var(--font-display);
    font-size: 30px;
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .page-sub {
    font-size: 15px;
    line-height: 1.58;
    color: var(--color-text-secondary);
    max-width: 62ch;
  }

  .card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-sm);
    overflow: hidden;
  }

  .card__head {
    padding: 16px 22px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .card__title {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 700;
    letter-spacing: -0.015em;
    color: var(--color-text);
  }

  .card__meta {
    font-size: 12px;
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }

  .card__body {
    padding: 20px 22px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .card__foot {
    padding: 14px 22px;
    border-top: 1px solid var(--color-border-subtle);
    background-color: var(--color-surface-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .foot-note {
    font-size: 12.5px;
    color: var(--color-text-muted);
  }

  .topic-group {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }

  .topic-chip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 34px;
    padding: 0 13px;
    border-radius: var(--radius-sm);
    font-size: 13px;
    font-weight: 600;
    border: 1px solid var(--color-btn-outline-border);
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text-secondary);
    text-decoration: none;
    transition:
      background-color 120ms ease,
      border-color 120ms ease,
      color 120ms ease;
  }

  .topic-chip:hover:not(:disabled) {
    background-color: var(--color-btn-outline-hover);
    color: var(--color-text);
  }

  .topic-chip:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .topic-chip.is-active {
    background-color: var(--color-btn-selected-bg);
    border-color: var(--color-btn-selected-border);
    color: var(--color-btn-selected-fg);
  }

  .unread-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background-color: var(--color-brand-dot);
    flex-shrink: 0;
  }

  .field-label {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--color-text);
    margin-bottom: 6px;
  }

  .field-count {
    font-size: 12px;
    font-weight: 500;
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }

  .textarea {
    width: 100%;
    min-height: 124px;
    padding: 12px 14px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--color-border);
    background-color: var(--color-input-bg);
    box-shadow: var(--color-input-recess);
    font-size: 14.5px;
    line-height: 1.55;
    color: var(--color-text);
    resize: vertical;
  }

  .textarea--reply {
    min-height: 84px;
  }

  .textarea:focus {
    outline: none;
    border-color: var(--color-brand-border);
    box-shadow: 0 0 0 3px var(--color-focus-ring);
  }

  .textarea:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }

  .privacy-hint {
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--color-text-muted);
    margin-top: 6px;
  }

  .toggle-box {
    padding: 14px 16px;
    border-radius: var(--radius-md);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }

  .toggle-box__copy {
    flex: 1 1 280px;
  }

  .toggle-box__title {
    font-size: 14px;
    font-weight: 700;
    color: var(--color-text);
  }

  .toggle-box__sub {
    font-size: 12.5px;
    color: var(--color-text-secondary);
    margin-top: 2px;
    line-height: 1.45;
  }

  .switch {
    position: relative;
    width: 46px;
    height: 26px;
    border-radius: var(--radius-full);
    background-color: var(--color-border);
    border: 1px solid var(--color-btn-outline-border);
    transition:
      background-color 150ms ease,
      border-color 150ms ease;
    flex-shrink: 0;
  }

  .switch::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background-color: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.22);
    transition: transform 150ms ease;
  }

  .switch.is-on {
    background-color: var(--color-brand);
    border-color: var(--color-brand-border);
  }

  .switch.is-on::after {
    transform: translateX(20px);
  }

  .switch:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .switch:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .thread-head__left,
  .thread-head__right {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .msg-stack {
    display: flex;
    flex-direction: column;
    gap: 10px;
    height: 360px;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 4px 6px 6px 2px;
    scrollbar-width: thin;
  }

  .msg-card {
    padding: 16px 18px;
    border-radius: var(--radius-md);
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .msg-card--team {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-subtle-border);
  }

  .msg-card--purged {
    background-color: var(--color-surface-subtle);
    border-style: dashed;
    color: var(--color-text-muted);
    font-style: italic;
  }

  .msg-card__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    font-size: 12.5px;
  }

  .msg-card__sender {
    font-weight: 700;
    color: var(--color-text);
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  .msg-card__time {
    color: var(--color-text-muted);
  }

  .msg-card__body {
    font-size: 14.5px;
    line-height: 1.62;
    color: var(--color-text);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .msg-card--purged .msg-card__body {
    color: var(--color-text-muted);
  }

  .reply-dock {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding-top: 14px;
    border-top: 1px solid var(--color-border-subtle);
  }

  .reply-dock__foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .closed-note {
    font-size: 13px;
    color: var(--color-text-muted);
  }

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

  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-drawer);
    background-color: rgba(18, 18, 16, 0.54);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
  }

  .modal-dialog {
    width: 100%;
    max-width: 460px;
    background-color: var(--color-surface-elevated);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
    padding: 22px 24px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .modal-dialog__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  .modal-dialog__title {
    font-family: var(--font-display);
    font-size: 20px;
    font-weight: 700;
    color: var(--color-text);
  }

  .modal-dialog__close {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-secondary);
  }

  .modal-dialog__close:hover:not(:disabled) {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .modal-dialog__body {
    font-size: 14px;
    line-height: 1.58;
    color: var(--color-text-secondary);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .modal-dialog__body strong {
    color: var(--color-text);
  }

  .modal-dialog__list {
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13.5px;
  }

  .modal-dialog__actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding-top: 6px;
    flex-wrap: wrap;
  }

  @media (max-width: 640px) {
    .page-title {
      font-size: 25px;
    }

    .card__head,
    .card__body,
    .card__foot {
      padding-left: 16px;
      padding-right: 16px;
    }

    .msg-stack {
      height: 290px;
    }

    .textarea {
      font-size: 16px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .topic-chip,
    .switch,
    .switch::after {
      transition: none;
    }
  }
</style>
