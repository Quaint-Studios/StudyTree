<script lang="ts">
  import { enhance } from '$app/forms';
  import { resolve } from '$app/paths';
  import { Clock, MessageSquare, UsersRound, X } from '@lucide/svelte';
  import {
    FEEDBACK_TEAM_DISPLAY_NAME,
    FEEDBACK_TOPIC_LABELS,
    MAX_FEEDBACK_MESSAGE_LENGTH,
  } from '#lib/domain/feedback/index.ts';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import { ROLE_BADGE_TONES, ROLE_LABELS } from '#lib/components/atoms/badge.ts';
  import Button from '#lib/components/atoms/Button.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import type { ActionData, PageData } from './$types';
  import type { AdminFeedbackQueueFilter } from './+page.server.ts';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let replyBody = $state('');
  let submittingAction = $state<string | null>(null);
  let pendingPurgeMessageId = $state<string | null>(null);
  let dismissedMessage = $state<string | null>(null);
  let msgStackEl: HTMLDivElement | undefined = $state();

  const selected = $derived(data.selectedThread);

  const activeAlert = $derived(
    form?.message && form.message !== dismissedMessage
      ? { tone: form.tone, message: form.message }
      : null,
  );

  $effect(() => {
    if (form?.message) {
      dismissedMessage = null;
    }
  });

  $effect(() => {
    const threadId = selected?.id;
    const msgCount = selected?.messages.length ?? 0;
    if (threadId && msgCount > 0 && msgStackEl) {
      msgStackEl.scrollTop = msgStackEl.scrollHeight;
    }
  });

  const filterOptions: readonly {
    readonly key: AdminFeedbackQueueFilter;
    readonly label: string;
    readonly count: number;
  }[] = $derived([
    { key: 'needs_reply', label: 'Needs reply', count: data.counts.needsReply },
    { key: 'all', label: 'All', count: data.counts.total },
    { key: 'preserved', label: 'Preserved', count: data.counts.preserved },
    { key: 'closed', label: 'Closed', count: data.counts.closed },
  ]);

  function buildQueueUrl(filter: AdminFeedbackQueueFilter, threadId?: string): string {
    const pairs: [string, string][] = [];
    if (filter !== 'needs_reply') {
      pairs.push(['filter', filter]);
    }
    if (threadId) {
      pairs.push(['thread', threadId]);
    }
    const qs = pairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const base = resolve('/admin/feedback');
    return qs.length > 0 ? `${base}?${qs}` : base;
  }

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

  function handleWindowKeydown(event: KeyboardEvent) {
    if (pendingPurgeMessageId && event.key === 'Escape' && submittingAction === null) {
      event.preventDefault();
      pendingPurgeMessageId = null;
    }
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<SeoHead
  title="Admin Feedback Inbox | StudyTree"
  description="StudyTree administrative feedback triage and retention console."
  path="/admin/feedback"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<section class="admin-fb-page">
  <header class="ws-head">
    <div>
      <h1 class="ws-title">Admin console</h1>
      <p class="ws-sub">Manage user notes, reply directly, and control 365-day retention holds.</p>
    </div>

    <div class="admin-tabs" role="tablist" aria-label="Admin sections">
      <a href={resolve('/admin')} class="admin-tab" role="tab" aria-selected="false">
        <UsersRound size={15} strokeWidth={1.8} aria-hidden="true" />
        <span>Accounts</span>
      </a>
      <!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
      <a href={`${resolve('/admin')}?tab=audit`} class="admin-tab" role="tab" aria-selected="false">
        <Clock size={15} strokeWidth={1.8} aria-hidden="true" />
        <span>Audit History</span>
      </a>
      <a href={resolve('/admin/feedback')} class="admin-tab" role="tab" aria-selected="true">
        <MessageSquare size={15} strokeWidth={1.8} aria-hidden="true" />
        <span>Feedback</span>
        <span class="tab-count">{data.counts.needsReply}</span>
      </a>
    </div>
  </header>

  {#if activeAlert}
    <AlertBanner
      tone={activeAlert.tone}
      compact
      message={activeAlert.message}
      dismissible
      ondismiss={() => {
        dismissedMessage = activeAlert.message;
      }}
    />
  {/if}

  <section class="retention-bar" aria-label="Global retention controls">
    <div class="retention-bar__copy">
      <div class="retention-bar__head">
        <strong class="retention-bar__title">
          Global retention: 365-day inactivity auto-purge
        </strong>
        {#if data.autoPurgeEnabled}
          <Badge tone="success" size="sm" label="Active (365d)" />
        {:else}
          <Badge tone="warning" size="sm" label="Paused globally (Save All)" />
        {/if}
      </div>
      <p class="retention-bar__desc">
        {#if data.autoPurgeEnabled}
          Inactive unpreserved threads purge automatically after 365 days. Pin critical individual
          threads below to keep them past 365 days. User account deletion always removes personal
          threads immediately.
        {:else}
          Global auto-purge is paused so all threads are kept past 365 days. Compliance reminder
          (GDPR Art. 5(1)(e)): review periodically and keep /privacy accurate. Account deletion
          always erases a user&#39;s personal threads immediately.
        {/if}
      </p>
    </div>

    <div class="retention-bar__actions">
      <form
        method="POST"
        action="?/setAutoPurge"
        use:enhance={() => {
          submittingAction = 'setAutoPurge';
          return async ({ update }) => {
            await update({ reset: false });
            submittingAction = null;
          };
        }}
      >
        <input type="hidden" name="enabled" value={data.autoPurgeEnabled ? 'false' : 'true'} />
        <Button
          type="submit"
          variant={data.autoPurgeEnabled ? 'outline' : 'selected'}
          size="sm"
          disabled={submittingAction !== null}
        >
          {data.autoPurgeEnabled ? 'Pause purge (Save all)' : 'Resume 365d auto-purge'}
        </Button>
      </form>

      <Button
        variant="outline"
        size="sm"
        href={resolve('/admin/feedback/export')}
        download="studytree-feedback-log.json"
        data-sveltekit-reload
      >
        Export log (.json)
      </Button>
    </div>
  </section>

  <div class="admin-split">
    <section class="card" aria-label="Feedback queue">
      <div class="card__head">
        <div class="filter-pills" role="navigation" aria-label="Filter threads">
          {#each filterOptions as option (option.key)}
            <!-- eslint-disable svelte/no-navigation-without-resolve -->
            <a
              href={buildQueueUrl(option.key)}
              class="filter-btn"
              class:filter-btn--selected={data.filter === option.key}
              aria-current={data.filter === option.key ? 'page' : undefined}
            >
              <!-- eslint-enable svelte/no-navigation-without-resolve -->
              {option.label} ({option.count})
            </a>
          {/each}
        </div>
      </div>

      <div class="queue-scroll">
        {#if data.queue.length === 0}
          <div class="queue-empty">No threads in this filter.</div>
        {:else}
          {#each data.queue as item (item.id)}
            <!-- eslint-disable svelte/no-navigation-without-resolve -->
            <a
              href={buildQueueUrl(data.filter, item.id)}
              class="queue-item"
              class:is-selected={selected?.id === item.id}
              aria-current={selected?.id === item.id ? 'true' : undefined}
            >
              <!-- eslint-enable svelte/no-navigation-without-resolve -->
              <div class="queue-item__top">
                <span class="queue-item__name">
                  {#if item.needsReply}
                    <span class="queue-dot" aria-label="Needs reply"></span>
                  {/if}
                  <span>{item.userName}</span>
                </span>
                <time class="queue-item__time" datetime={item.lastMessageAt}>
                  {formatTimestamp(item.lastMessageAt)}
                </time>
              </div>
              <div class="queue-item__badges">
                <Badge tone="neutral" size="sm" label={FEEDBACK_TOPIC_LABELS[item.topic]} />
                {#if item.preserved}
                  <Badge tone="info" size="sm" label="Preserved" />
                {/if}
                {#if item.notifyByEmail}
                  <Badge tone="brand-soft" size="sm" label="Email On" />
                {/if}
                {#if item.status === 'closed'}
                  <Badge tone="neutral" size="sm" label="Closed" />
                {/if}
              </div>
              <span class="queue-item__sub">
                {item.userEmail} &middot; {item.messageCount}
                {item.messageCount === 1 ? 'message' : 'messages'}
              </span>
            </a>
          {/each}
        {/if}
      </div>
    </section>

    <section class="card" aria-label="Selected conversation">
      {#if !selected}
        <div class="detail-empty">
          <p>Select a conversation from the queue to inspect details and reply.</p>
        </div>
      {:else}
        <div class="card__head">
          <div class="detail-head__meta">
            <div class="detail-head__row">
              <h2 class="card__title">{selected.userName}</h2>
              {#each selected.userRoles as role (role)}
                <Badge tone={ROLE_BADGE_TONES[role]} size="sm" label={ROLE_LABELS[role]} />
              {/each}
              <Badge tone="neutral" size="sm" label={FEEDBACK_TOPIC_LABELS[selected.topic]} />
            </div>
            <div class="detail-head__sub">
              <span>{selected.userEmail}</span>
              <span>&middot;</span>
              <span>
                Email alerts:
                <strong>{selected.notifyByEmail ? 'On' : 'Off'}</strong>
              </span>
              <span>&middot;</span>
              <span>
                Retention:
                <strong>
                  {selected.preserved
                    ? 'Preserved past 365d'
                    : data.autoPurgeEnabled
                      ? '365d inactivity'
                      : 'Global save all'}
                </strong>
              </span>
            </div>
          </div>

          <div class="detail-head__actions">
            <form
              method="POST"
              action="?/togglePreserve"
              use:enhance={() => {
                submittingAction = 'togglePreserve';
                return async ({ update }) => {
                  await update({ reset: false });
                  submittingAction = null;
                };
              }}
            >
              <input type="hidden" name="threadId" value={selected.id} />
              <input type="hidden" name="preserved" value={selected.preserved ? 'false' : 'true'} />
              <Button
                type="submit"
                variant={selected.preserved ? 'selected' : 'outline'}
                size="xs"
                disabled={submittingAction !== null}
              >
                {selected.preserved ? 'Preserved (Keep past 365d)' : 'Save / Preserve thread'}
              </Button>
            </form>

            <form
              method="POST"
              action="?/setStatus"
              use:enhance={() => {
                submittingAction = 'setStatus';
                return async ({ update }) => {
                  await update({ reset: false });
                  submittingAction = null;
                };
              }}
            >
              <input type="hidden" name="threadId" value={selected.id} />
              <input
                type="hidden"
                name="status"
                value={selected.status === 'open' ? 'closed' : 'open'}
              />
              <Button
                type="submit"
                variant="outline"
                size="xs"
                disabled={submittingAction !== null}
              >
                {selected.status === 'open' ? 'Mark closed' : 'Reopen'}
              </Button>
            </form>
          </div>
        </div>

        <div class="card__body">
          <div class="msg-stack" bind:this={msgStackEl} aria-label="Thread messages">
            {#each selected.messages as message (message.id)}
              <article
                class="msg-card"
                class:msg-card--team={message.senderRole === 'admin'}
                class:msg-card--purged={message.redactedAt !== null}
              >
                <div class="msg-card__head">
                  <span class="msg-card__sender">
                    {message.senderRole === 'admin'
                      ? FEEDBACK_TEAM_DISPLAY_NAME
                      : selected.userName}
                  </span>
                  <div class="msg-card__tools">
                    <time class="msg-card__time" datetime={message.createdAt}>
                      {formatTimestamp(message.createdAt)}
                    </time>
                    {#if message.redactedAt === null && message.senderRole === 'user'}
                      <Button
                        variant="danger-outline"
                        size="xs"
                        disabled={submittingAction !== null}
                        onclick={() => {
                          pendingPurgeMessageId = message.id;
                        }}
                      >
                        Purge PII
                      </Button>
                    {/if}
                  </div>
                </div>
                <p class="msg-card__body">{message.body}</p>
              </article>
            {/each}
          </div>

          <form
            method="POST"
            action="?/reply"
            class="reply-dock"
            use:enhance={() => {
              submittingAction = 'reply';
              return async ({ result, update }) => {
                await update({ reset: false });
                submittingAction = null;
                if (result.type === 'success') {
                  replyBody = '';
                }
              };
            }}
          >
            <input type="hidden" name="threadId" value={selected.id} />
            <label class="field-label" for="admin-reply-body">
              <span>Reply as {FEEDBACK_TEAM_DISPLAY_NAME}</span>
              <span class="field-count">
                {selected.notifyByEmail && selected.userEmailVerified
                  ? 'Will send zero-echo email alert (15-min cooldown)'
                  : 'In-app reply only (user has email alerts off)'}
              </span>
            </label>
            <textarea
              id="admin-reply-body"
              name="body"
              class="textarea"
              maxlength={MAX_FEEDBACK_MESSAGE_LENGTH}
              bind:value={replyBody}
              disabled={submittingAction !== null}
              placeholder="Write a calm, helpful reply..."></textarea>
            <div class="reply-dock__actions">
              <Button
                type="submit"
                name="closeAfterReply"
                value="true"
                variant="outline"
                size="sm"
                disabled={submittingAction !== null || replyBody.trim().length === 0}
              >
                Send &amp; close
              </Button>
              <Button
                type="submit"
                name="closeAfterReply"
                value="false"
                variant="primary"
                size="sm"
                disabled={submittingAction !== null || replyBody.trim().length === 0}
              >
                {submittingAction === 'reply' ? 'Sending...' : 'Send reply'}
              </Button>
            </div>
          </form>
        </div>
      {/if}
    </section>
  </div>
</section>

{#if pendingPurgeMessageId}
  <div
    class="modal-backdrop"
    role="presentation"
    onclick={(event) => {
      if (event.target === event.currentTarget && submittingAction === null) {
        pendingPurgeMessageId = null;
      }
    }}
  >
    <div class="modal-dialog" role="dialog" aria-modal="true" aria-labelledby="purge-pii-title">
      <div class="modal-dialog__head">
        <h2 class="modal-dialog__title" id="purge-pii-title">Purge message text?</h2>
        <button
          type="button"
          class="modal-dialog__close"
          aria-label="Close dialog"
          disabled={submittingAction !== null}
          onclick={() => {
            pendingPurgeMessageId = null;
          }}
        >
          <X size={16} strokeWidth={1.9} aria-hidden="true" />
        </button>
      </div>

      <p class="modal-dialog__body">
        This permanently replaces the message body with a redacted tombstone so any accidentally
        shared child PII or sensitive personal details are removed immediately.
      </p>

      <div class="modal-dialog__actions">
        <Button
          variant="outline"
          size="sm"
          disabled={submittingAction !== null}
          onclick={() => {
            pendingPurgeMessageId = null;
          }}
        >
          Cancel
        </Button>

        <form
          method="POST"
          action="?/purgeMessage"
          use:enhance={() => {
            submittingAction = 'purgeMessage';
            return async ({ update }) => {
              await update({ reset: false });
              submittingAction = null;
              pendingPurgeMessageId = null;
            };
          }}
        >
          <input type="hidden" name="messageId" value={pendingPurgeMessageId} />
          <Button
            type="submit"
            variant="danger-outline"
            size="sm"
            disabled={submittingAction !== null}
          >
            {submittingAction === 'purgeMessage' ? 'Purging...' : 'Permanently purge text'}
          </Button>
        </form>
      </div>
    </div>
  </div>
{/if}

<style>
  .admin-fb-page {
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
    padding: 8px 0 40px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
  }

  .ws-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    flex-wrap: wrap;
  }

  .ws-title {
    font-family: var(--font-display);
    font-size: 32px;
    font-weight: 700;
    line-height: 1.18;
    letter-spacing: -0.025em;
    color: var(--color-text);
  }

  .ws-sub {
    font-size: 15px;
    line-height: 1.55;
    color: var(--color-text-secondary);
    max-width: 64ch;
    margin-top: 6px;
  }

  .admin-tabs {
    display: inline-grid;
    grid-template-columns: repeat(3, auto);
    gap: 3px;
    padding: 3px;
    height: 44px;
    border-radius: 11px;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-track-shadow);
    align-self: flex-start;
  }

  .admin-tab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 36px;
    padding: 0 16px;
    border-radius: 8px;
    font-size: 13.5px;
    font-weight: 500;
    color: var(--color-text-secondary);
    border: 1px solid transparent;
    white-space: nowrap;
    text-decoration: none;
  }

  .admin-tab:hover {
    color: var(--color-text);
  }

  .admin-tab[aria-selected='true'] {
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    font-weight: 600;
    border-color: var(--color-btn-outline-border);
    box-shadow:
      0 1.5px 0 0 var(--color-btn-outline-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  .tab-count {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
    font-size: 11px;
    font-weight: 600;
    padding: 2px 6px;
    border-radius: var(--radius-full);
    background-color: var(--color-brand-subtle);
    color: var(--color-brand-subtle-fg);
  }

  .retention-bar {
    padding: 14px 18px;
    border-radius: var(--radius-lg);
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .retention-bar__copy {
    flex: 1 1 360px;
  }

  .retention-bar__head {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .retention-bar__title {
    font-size: 14px;
    color: var(--color-text);
  }

  .retention-bar__desc {
    font-size: 12.5px;
    color: var(--color-text-secondary);
    margin-top: 4px;
    line-height: 1.48;
  }

  .retention-bar__actions {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .admin-split {
    display: grid;
    grid-template-columns: 340px minmax(0, 1fr);
    gap: 18px;
    align-items: start;
  }

  .card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-sm);
    overflow: hidden;
  }

  .card__head {
    padding: 16px 20px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: flex-start;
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

  .card__body {
    padding: 18px 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .filter-pills {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .filter-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 30px;
    padding: 0 10px;
    border-radius: 8px;
    font-size: 12px;
    font-weight: 600;
    text-decoration: none;
    border: 1px solid var(--color-btn-outline-border);
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    transition: background-color 120ms ease;
  }

  .filter-btn:hover {
    background-color: var(--color-btn-outline-hover);
  }

  .filter-btn--selected {
    background-color: var(--color-btn-selected-bg);
    border-color: var(--color-btn-selected-border);
    color: var(--color-btn-selected-fg);
  }

  .queue-scroll {
    max-height: 540px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }

  .queue-empty,
  .detail-empty {
    padding: 32px 20px;
    font-size: 13.5px;
    color: var(--color-text-muted);
    text-align: center;
  }

  .queue-item {
    width: 100%;
    text-align: left;
    padding: 14px 16px;
    border-top: 1px solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    gap: 6px;
    text-decoration: none;
    color: inherit;
    transition: background-color 120ms ease;
  }

  .queue-item:first-child {
    border-top: none;
  }

  .queue-item:hover {
    background-color: var(--color-surface-hover);
  }

  .queue-item.is-selected {
    background-color: var(--color-brand-subtle);
  }

  .queue-item__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .queue-item__name {
    font-weight: 700;
    font-size: 14px;
    color: var(--color-text);
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  .queue-item__time {
    font-size: 11.5px;
    color: var(--color-text-muted);
    white-space: nowrap;
  }

  .queue-item__badges {
    display: flex;
    gap: 5px;
    flex-wrap: wrap;
  }

  .queue-item__sub {
    font-size: 12px;
    color: var(--color-text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .queue-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background-color: var(--color-brand-dot);
    display: inline-block;
    flex-shrink: 0;
  }

  .detail-head__meta {
    display: flex;
    flex-direction: column;
    gap: 5px;
  }

  .detail-head__row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .detail-head__sub {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
    font-size: 12.5px;
    color: var(--color-text-muted);
  }

  .detail-head__sub strong {
    color: var(--color-text);
  }

  .detail-head__actions {
    display: flex;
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
    padding: 15px 17px;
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
    border-style: dashed;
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
  }

  .msg-card__tools {
    display: flex;
    align-items: center;
    gap: 8px;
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

  .field-label {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    font-size: 13.5px;
    font-weight: 600;
    color: var(--color-text);
  }

  .field-count {
    font-size: 12px;
    font-weight: 500;
    color: var(--color-text-muted);
  }

  .textarea {
    width: 100%;
    min-height: 96px;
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

  .textarea:focus {
    outline: none;
    border-color: var(--color-brand-border);
    box-shadow: 0 0 0 3px var(--color-focus-ring);
  }

  .reply-dock__actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    flex-wrap: wrap;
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
    max-width: 452px;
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
  }

  .modal-dialog__actions {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding-top: 6px;
    flex-wrap: wrap;
  }

  @media (max-width: 900px) {
    .admin-split {
      grid-template-columns: minmax(0, 1fr);
    }

    .admin-tabs {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      width: 100%;
    }

    .admin-tab {
      padding: 0 8px;
      font-size: 13px;
    }
  }

  @media (max-width: 640px) {
    .ws-title {
      font-size: 26px;
    }

    .msg-stack {
      height: 290px;
    }

    .textarea {
      font-size: 16px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .queue-item,
    .filter-btn {
      transition: none;
    }
  }
</style>
