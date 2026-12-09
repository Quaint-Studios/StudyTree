<script lang="ts">
  import type { AdminAuditItem } from '#lib/server/auth/admin-queries.ts';
  import Avatar from '#lib/components/atoms/Avatar.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import { ROLE_BADGE_TONES, ROLE_LABELS } from '#lib/components/atoms/badge.ts';

  type Props = {
    event: AdminAuditItem;
  };

  let { event }: Props = $props();

  function formatUtcTimestamp(ms: number): string {
    const d = new Date(ms);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const min = String(d.getUTCMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${min} UTC`;
  }

  const formattedTs = $derived(formatUtcTimestamp(event.createdAt));
  const actionLabel = $derived(event.action === 'granted' ? 'Granted' : 'Revoked');
  const actionTone = $derived(event.action === 'granted' ? 'success' : 'error');
  const reasonText = $derived(event.reason || 'No note recorded');
</script>

<article class="audit-row">
  <div class="audit-row__desktop">
    <span class="mono ts-txt ts-txt--secondary">{formattedTs}</span>

    <div class="roles-wrap">
      <Badge tone={actionTone} size="sm" label={actionLabel} />
      <Badge tone={ROLE_BADGE_TONES[event.role]} size="sm" label={ROLE_LABELS[event.role]} />
    </div>

    <div class="u-cell">
      <Avatar name={event.targetName} email={event.targetEmail} size="sm" />
      <div class="u-meta">
        <span class="u-name">{event.targetName}</span>
        <span class="u-email">{event.targetEmail}</span>
      </div>
    </div>

    <div class="audit-cell">
      <span class="audit-actor" title="By {event.actorLabel}">
        By <strong>{event.actorLabel}</strong>
      </span>
      <span class="audit-reason" title={reasonText}>{reasonText}</span>
    </div>
  </div>

  <div class="audit-row__mobile">
    <div class="m-aud__body">
      <div class="m-aud__top">
        <div class="roles-wrap">
          <Badge tone={actionTone} size="sm" label={actionLabel} />
          <Badge tone={ROLE_BADGE_TONES[event.role]} size="sm" label={ROLE_LABELS[event.role]} />
        </div>
        <span class="mono ts-txt">{formattedTs}</span>
      </div>

      <div class="u-cell">
        <Avatar name={event.targetName} email={event.targetEmail} size="sm" />
        <div class="u-meta">
          <span class="u-name">{event.targetName}</span>
          <span class="u-email">{event.targetEmail}</span>
        </div>
      </div>

      <div class="m-aud__note">
        <span class="audit-actor" title="By {event.actorLabel}">
          By <strong>{event.actorLabel}</strong>
        </span>
        <span class="audit-reason" title={reasonText}>{reasonText}</span>
      </div>
    </div>
  </div>
</article>

<style>
  .audit-row__desktop {
    display: grid;
    grid-template-columns: minmax(165px, 0.9fr) minmax(180px, 1fr) minmax(210px, 1.2fr) minmax(
        220px,
        1.3fr
      );
    align-items: center;
    gap: 16px;
    padding: 12px 20px;
    min-height: 76px;
  }

  .audit-row__mobile {
    display: none;
  }

  .u-cell {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .u-meta {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .u-name {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .u-email {
    font-size: 12px;
    color: var(--color-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .roles-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .audit-cell {
    display: flex;
    flex-direction: column;
    gap: 3px;
    font-size: 12.5px;
    color: var(--color-text-secondary);
    min-width: 0;
  }

  .audit-actor {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .audit-reason {
    font-size: 12px;
    color: var(--color-text-muted);
    line-height: 1.4;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .mono {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .ts-txt {
    font-size: 11.5px;
    color: var(--color-text-muted);
  }

  .ts-txt--secondary {
    color: var(--color-text-secondary);
  }

  @media (max-width: 899px) {
    .audit-row__desktop {
      display: none;
    }

    .audit-row__mobile {
      display: flex;
      flex-direction: column;
      background-color: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 14px;
      overflow: hidden;
    }

    .m-aud__body {
      padding: 15px;
      display: flex;
      flex-direction: column;
      gap: 11px;
      min-height: 168px;
      justify-content: space-between;
    }

    .m-aud__top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--color-border-subtle);
    }

    .m-aud__note {
      padding: 10px 12px;
      border-radius: var(--radius-sm);
      background-color: var(--color-bg);
      border: 1px solid var(--color-border-subtle);
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: 12.5px;
      color: var(--color-text-secondary);
    }
  }
</style>
