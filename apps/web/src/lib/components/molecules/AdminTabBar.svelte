<script lang="ts">
  import { resolve } from '$app/paths';
  import { Clock, MessageSquare, UsersRound } from '@lucide/svelte';

  export type AdminTabKey = 'accounts' | 'audit' | 'feedback';

  type Props = {
    activeTab: AdminTabKey;
    accountsCount?: number;
    auditCount?: number;
    feedbackCount?: number;
    onSelectAdminTab?: (tab: 'accounts' | 'audit') => void;
  };

  let { activeTab, accountsCount, auditCount, feedbackCount, onSelectAdminTab }: Props = $props();
</script>

<nav class="admin-tabs" aria-label="Admin sections">
  {#if onSelectAdminTab}
    <button
      type="button"
      class="admin-tab"
      aria-current={activeTab === 'accounts' ? 'page' : undefined}
      onclick={() => onSelectAdminTab('accounts')}
    >
      <UsersRound size={15} strokeWidth={1.8} aria-hidden="true" />
      <span>Accounts</span>
      {#if accountsCount !== undefined}
        <span class="tab-count">{accountsCount.toLocaleString()}</span>
      {/if}
    </button>

    <button
      type="button"
      class="admin-tab"
      aria-current={activeTab === 'audit' ? 'page' : undefined}
      onclick={() => onSelectAdminTab('audit')}
    >
      <Clock size={15} strokeWidth={1.8} aria-hidden="true" />
      <span>Audit History</span>
      {#if auditCount !== undefined}
        <span class="tab-count">{auditCount.toLocaleString()}</span>
      {/if}
    </button>
  {:else}
    <a
      href={resolve('/admin')}
      class="admin-tab"
      aria-current={activeTab === 'accounts' ? 'page' : undefined}
    >
      <UsersRound size={15} strokeWidth={1.8} aria-hidden="true" />
      <span>Accounts</span>
      {#if accountsCount !== undefined}
        <span class="tab-count">{accountsCount.toLocaleString()}</span>
      {/if}
    </a>

    <!-- eslint-disable svelte/no-navigation-without-resolve -->
    <a
      href={`${resolve('/admin')}?tab=audit`}
      class="admin-tab"
      aria-current={activeTab === 'audit' ? 'page' : undefined}
    >
      <!-- eslint-enable svelte/no-navigation-without-resolve -->
      <Clock size={15} strokeWidth={1.8} aria-hidden="true" />
      <span>Audit History</span>
      {#if auditCount !== undefined}
        <span class="tab-count">{auditCount.toLocaleString()}</span>
      {/if}
    </a>
  {/if}

  <a
    href={resolve('/admin/feedback')}
    class="admin-tab"
    aria-current={activeTab === 'feedback' ? 'page' : undefined}
  >
    <MessageSquare size={15} strokeWidth={1.8} aria-hidden="true" />
    <span>Feedback</span>
    {#if feedbackCount !== undefined}
      <span class="tab-count tab-count--accent">{feedbackCount.toLocaleString()}</span>
    {/if}
  </a>
</nav>

<style>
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

  .admin-tab:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .admin-tab[aria-current='page'] {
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
    background-color: var(--color-surface-subtle);
    color: var(--color-text-muted);
  }

  .tab-count--accent {
    background-color: var(--color-brand-subtle);
    color: var(--color-brand-subtle-fg);
  }

  @media (max-width: 900px) {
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
</style>
