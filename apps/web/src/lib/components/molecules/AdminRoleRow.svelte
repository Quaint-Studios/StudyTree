<script lang="ts">
  import { Clock } from '@lucide/svelte';
  import {
    ADMIN_ONLY_ROLES,
    type AdminOnlyRole,
    type RoleMutationAction,
  } from '#lib/domain/auth/index.ts';
  import type { AdminAccountItem } from '#lib/server/auth/admin-queries.ts';
  import Avatar from '#lib/components/atoms/Avatar.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import { ROLE_BADGE_TONES, ROLE_LABELS } from '#lib/components/atoms/badge.ts';
  import Button from '#lib/components/atoms/Button.svelte';

  type Props = {
    account: AdminAccountItem;
    onrequestmutation: (role: AdminOnlyRole, action: RoleMutationAction) => void;
  };

  let { account, onrequestmutation }: Props = $props();

  function formatUtcTimestamp(ms: number): string {
    const d = new Date(ms);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    const hh = String(d.getUTCHours()).padStart(2, '0');
    const min = String(d.getUTCMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${min} UTC`;
  }

  const formattedTs = $derived(
    account.lastAuditAt !== null ? formatUtcTimestamp(account.lastAuditAt) : null,
  );
</script>

<article class="role-row">
  <div class="role-row__desktop">
    <div class="u-cell">
      <Avatar name={account.name} email={account.email} size="sm" />
      <div class="u-meta">
        <span class="u-name">{account.name}</span>
        <span class="u-email">{account.email}</span>
      </div>
    </div>

    <div class="roles-wrap">
      {#each account.roles as role (role)}
        <Badge tone={ROLE_BADGE_TONES[role]} size="sm" label={ROLE_LABELS[role]} />
      {/each}
    </div>

    <div class="audit-cell">
      {#if account.lastAuditActor && formattedTs}
        <span class="audit-actor" title="Granted by {account.lastAuditActor}">
          Granted by {account.lastAuditActor}
        </span>
        <span class="mono ts-txt">{formattedTs}</span>
      {:else}
        <span class="audit-actor audit-actor--muted">No elevated grants</span>
        <span class="ts-txt">Standard account</span>
      {/if}
    </div>

    <div class="act-wrap">
      {#each ADMIN_ONLY_ROLES as role (role)}
        {@const has = account.roles.includes(role)}
        <Button
          variant={has ? 'danger-outline' : 'outline'}
          size="xs"
          onclick={() => onrequestmutation(role, has ? 'revoke' : 'grant')}
        >
          {has ? 'Revoke' : 'Grant'}
          {ROLE_LABELS[role]}
        </Button>
      {/each}
    </div>
  </div>

  <div class="role-row__mobile">
    <div class="m-rec__body">
      <div class="u-cell">
        <Avatar name={account.name} email={account.email} size="md" />
        <div class="u-meta">
          <span class="u-name">{account.name}</span>
          <span class="u-email">{account.email}</span>
        </div>
      </div>

      <div class="roles-wrap">
        {#each account.roles as role (role)}
          <Badge tone={ROLE_BADGE_TONES[role]} size="sm" label={ROLE_LABELS[role]} />
        {/each}
      </div>

      <div class="m-rec__meta">
        <span class="m-rec__meta-ic" aria-hidden="true">
          <Clock size={13} strokeWidth={1.8} />
        </span>
        <div class="m-rec__meta-lines">
          {#if account.lastAuditActor && formattedTs}
            <span class="m-rec__meta-actor" title="Updated by {account.lastAuditActor}">
              Updated by {account.lastAuditActor}
            </span>
            <span class="mono m-rec__meta-ts">{formattedTs}</span>
          {:else}
            <span class="m-rec__meta-actor m-rec__meta-actor--muted">No elevated grants</span>
            <span class="m-rec__meta-ts">Standard learner account</span>
          {/if}
        </div>
      </div>
    </div>

    <div class="m-rec__actions">
      {#each ADMIN_ONLY_ROLES as role (role)}
        {@const has = account.roles.includes(role)}
        <Button
          variant={has ? 'danger-outline' : 'outline'}
          size="sm"
          fullWidth
          class={role === 'admin' ? 'btn--span2' : ''}
          onclick={() => onrequestmutation(role, has ? 'revoke' : 'grant')}
        >
          {has ? 'Revoke' : 'Grant'}
          {ROLE_LABELS[role]}
        </Button>
      {/each}
    </div>
  </div>
</article>

<style>
  .role-row__desktop {
    display: grid;
    grid-template-columns: minmax(210px, 1.25fr) minmax(170px, 1fr) minmax(175px, 0.95fr) minmax(
        270px,
        1.55fr
      );
    align-items: center;
    gap: 16px;
    padding: 12px 20px;
    min-height: 76px;
  }

  .role-row__mobile {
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

  .audit-actor--muted {
    color: var(--color-text-muted);
  }

  .mono {
    font-family: var(--font-mono);
    font-variant-numeric: tabular-nums;
  }

  .ts-txt {
    font-size: 11.5px;
    color: var(--color-text-muted);
  }

  .act-wrap {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
  }

  @media (max-width: 899px) {
    .role-row__desktop {
      display: none;
    }

    .role-row__mobile {
      display: flex;
      flex-direction: column;
      background-color: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: 14px;
      overflow: hidden;
    }

    .m-rec__body {
      padding: 15px;
      display: flex;
      flex-direction: column;
      gap: 11px;
      min-height: 132px;
      justify-content: space-between;
    }

    .m-rec__meta {
      display: flex;
      align-items: flex-start;
      gap: 7px;
      font-size: 12px;
      color: var(--color-text-muted);
      min-height: 34px;
    }

    .m-rec__meta-ic {
      flex-shrink: 0;
      margin-top: 2px;
      display: inline-flex;
    }

    .m-rec__meta-lines {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1 1 auto;
    }

    .m-rec__meta-actor {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      color: var(--color-text-secondary);
    }

    .m-rec__meta-actor--muted {
      color: var(--color-text-muted);
    }

    .m-rec__meta-ts {
      font-size: 11px;
      color: var(--color-text-muted);
    }

    .m-rec__actions {
      padding: 11px 15px 13px;
      border-top: 1px solid var(--color-border-subtle);
      background-color: var(--color-bg);
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }

    .m-rec__actions :global(.btn) {
      height: 36px;
      font-size: 12.5px;
    }

    .m-rec__actions :global(.btn--span2) {
      grid-column: 1 / -1;
    }
  }
</style>
