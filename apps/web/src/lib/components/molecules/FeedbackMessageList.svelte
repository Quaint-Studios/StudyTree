<script module lang="ts">
  export interface FeedbackMessageItem {
    readonly id: string;
    readonly senderRole: 'user' | 'admin';
    readonly senderLabel: string;
    readonly body: string;
    readonly redacted: boolean;
    readonly createdAt: string;
  }

  export function formatFeedbackTimestamp(iso: string): string {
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
</script>

<script lang="ts">
  import type { Snippet } from 'svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';

  type Props = {
    messages: readonly FeedbackMessageItem[];
    scrollKey?: string;
    variant?: 'user' | 'admin';
    fixedHeight?: boolean;
    ariaLabel?: string;
    showTeamBadge?: boolean;
    messageAction?: Snippet<[FeedbackMessageItem]>;
  };

  let {
    messages,
    scrollKey,
    variant = 'user',
    fixedHeight = true,
    ariaLabel,
    showTeamBadge,
    messageAction,
  }: Props = $props();

  let msgStackEl: HTMLDivElement | undefined = $state();

  const resolvedAriaLabel = $derived(
    ariaLabel ?? (variant === 'admin' ? 'Thread messages' : 'Conversation messages'),
  );
  const resolvedShowTeamBadge = $derived(showTeamBadge ?? variant === 'user');

  $effect(() => {
    const key = scrollKey;
    const count = messages.length;
    if ((key !== undefined || count > 0) && count > 0 && msgStackEl) {
      msgStackEl.scrollTop = msgStackEl.scrollHeight;
    }
  });
</script>

<div
  class="msg-stack"
  class:msg-stack--fixed={fixedHeight}
  bind:this={msgStackEl}
  aria-label={resolvedAriaLabel}
>
  {#each messages as message (message.id)}
    <article
      class="msg-card"
      class:msg-card--admin={variant === 'admin'}
      class:msg-card--team={message.senderRole === 'admin'}
      class:msg-card--purged={message.redacted}
    >
      <div class="msg-card__head">
        <span class="msg-card__sender">
          <span>{message.senderLabel}</span>
          {#if resolvedShowTeamBadge && message.senderRole === 'admin'}
            <Badge tone="brand-soft" size="sm" label="Team" />
          {/if}
        </span>

        {#if messageAction}
          <div class="msg-card__tools">
            <time class="msg-card__time" datetime={message.createdAt}>
              {formatFeedbackTimestamp(message.createdAt)}
            </time>
            {@render messageAction(message)}
          </div>
        {:else}
          <time class="msg-card__time" datetime={message.createdAt}>
            {formatFeedbackTimestamp(message.createdAt)}
          </time>
        {/if}
      </div>
      <p class="msg-card__body">{message.body}</p>
    </article>
  {/each}
</div>

<style>
  .msg-stack {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 4px 6px 6px 2px;
  }

  .msg-stack--fixed {
    height: 360px;
    overflow-y: auto;
    overscroll-behavior: contain;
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

  .msg-card--admin {
    padding: 15px 17px;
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

  @media (max-width: 640px) {
    .msg-stack--fixed {
      height: 290px;
    }
  }
</style>
