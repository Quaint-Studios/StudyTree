<script lang="ts">
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { Clock, LoaderCircle, MessageSquare, Search, UsersRound, X } from '@lucide/svelte';
  import type { Role } from '#lib/domain/auth/index.ts';
  import AlertBanner from '#lib/components/atoms/AlertBanner.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import Select, { type SelectOption } from '#lib/components/atoms/Select.svelte';
  import SeoHead from '#lib/components/atoms/SeoHead.svelte';
  import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
  import AdminAuditRow from '#lib/components/molecules/AdminAuditRow.svelte';
  import AdminRoleRow from '#lib/components/molecules/AdminRoleRow.svelte';
  import ConfirmDialog, {
    type ConfirmRoleMutationRequest,
  } from '#lib/components/molecules/ConfirmDialog.svelte';
  import Pagination from '#lib/components/molecules/Pagination.svelte';
  import type { ActionData, PageData } from './$types';

  type Props = {
    data: PageData;
    form: ActionData;
  };

  let { data, form }: Props = $props();

  let searchInput = $state('');
  let loading = $state(false);
  let pendingConfirm = $state<ConfirmRoleMutationRequest | null>(null);
  let submittingConfirm = $state(false);
  let dismissedMessage = $state<string | null>(null);

  let debounceTimer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    searchInput = data.params.q;
    loading = false;
  });

  $effect(() => {
    if (form?.message) {
      dismissedMessage = null;
    }
  });

  const activeAlert = $derived(
    form?.message && form.message !== dismissedMessage
      ? { tone: form.tone, message: form.message }
      : null,
  );

  const accountRolePills: readonly { value: Role | 'all'; label: string }[] = [
    { value: 'all', label: 'All roles' },
    { value: 'admin', label: 'Admin' },
    { value: 'moderator', label: 'Moderator' },
    { value: 'reviewer', label: 'Reviewer' },
    { value: 'instructor', label: 'Instructor' },
    { value: 'parent', label: 'Parent' },
  ];

  const auditActionPills: readonly { value: 'all' | 'granted' | 'revoked'; label: string }[] = [
    { value: 'all', label: 'All actions' },
    { value: 'granted', label: 'Granted' },
    { value: 'revoked', label: 'Revoked' },
  ];

  const auditRoleSelectOptions: readonly SelectOption[] = [
    { value: 'all', label: 'All elevated roles' },
    { value: 'admin', label: 'Admin' },
    { value: 'moderator', label: 'Moderator' },
    { value: 'reviewer', label: 'Reviewer' },
  ];

  const hasAccountFilter = $derived(searchInput.trim().length > 0 || data.params.role !== 'all');
  const hasAuditFilter = $derived(
    searchInput.trim().length > 0 ||
      data.params.action !== 'all' ||
      data.params.auditRole !== 'all',
  );

  function buildAdminUrl(
    overrides: Partial<{
      tab: 'accounts' | 'audit';
      q: string;
      role: string;
      auditRole: string;
      action: string;
      page: number;
      pageSize: number;
    }>,
  ): string {
    const nextTab = overrides.tab ?? data.params.tab;
    const nextQ = overrides.q ?? data.params.q;
    const nextRole = overrides.role ?? data.params.role;
    const nextAuditRole = overrides.auditRole ?? data.params.auditRole;
    const nextAction = overrides.action ?? data.params.action;
    const nextPage = overrides.page ?? data.params.page;
    const nextPageSize = overrides.pageSize ?? data.params.pageSize;

    const pairs: [string, string][] = [];
    if (nextTab !== 'accounts') pairs.push(['tab', nextTab]);
    if (nextQ.trim().length > 0) pairs.push(['q', nextQ.trim()]);
    if (nextTab === 'accounts' && nextRole !== 'all') pairs.push(['role', nextRole]);
    if (nextTab === 'audit' && nextAuditRole !== 'all') pairs.push(['auditRole', nextAuditRole]);
    if (nextTab === 'audit' && nextAction !== 'all') pairs.push(['action', nextAction]);
    if (nextPage > 1) pairs.push(['page', String(nextPage)]);
    if (nextPageSize !== 10) pairs.push(['pageSize', String(nextPageSize)]);

    const qs = pairs.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const basePath = resolve('/admin');
    return qs.length > 0 ? `${basePath}?${qs}` : basePath;
  }

  async function navigateWithParams(
    overrides: Parameters<typeof buildAdminUrl>[0],
    options: { resetScroll?: boolean } = {},
  ) {
    clearTimeout(debounceTimer);
    loading = true;
    const url = buildAdminUrl(overrides);
    try {
      // eslint-disable-next-line svelte/no-navigation-without-resolve
      await goto(url, {
        replace: true,
        reset: options.resetScroll ?? false,
      });
    } finally {
      loading = false;
    }
  }

  function handleSearchInput(event: Event) {
    const nextValue = (event.currentTarget as HTMLInputElement).value;
    searchInput = nextValue;
    loading = true;
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      void navigateWithParams({ q: nextValue, page: 1 });
    }, 300);
  }

  function handleSearchKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter') {
      event.preventDefault();
      void navigateWithParams({ q: searchInput, page: 1 });
    }
  }
</script>

<SeoHead
  title="Admin Console | StudyTree"
  description="StudyTree administrative account management and role audit console."
  path="/admin"
  robots="noindex, nofollow"
  image={OG_IMAGES.general}
/>

<section class="admin-page">
  <header class="ws-head">
    <h1 class="ws-title">Role Management</h1>
    <p class="ws-sub">
      Grant or revoke Reviewer, Moderator, and Admin roles with confirmation and full audit history.
    </p>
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

  <div class="admin-tabs" role="tablist" aria-label="Admin sections">
    <button
      type="button"
      class="admin-tab"
      role="tab"
      aria-selected={data.params.tab === 'accounts'}
      onclick={() =>
        void navigateWithParams(
          { tab: 'accounts', q: '', role: 'all', page: 1 },
          { resetScroll: true },
        )}
    >
      <UsersRound size={15} strokeWidth={1.8} aria-hidden="true" />
      <span>Accounts</span>
      <span class="tab-count">{data.accounts.totalCount.toLocaleString()}</span>
    </button>

    <button
      type="button"
      class="admin-tab"
      role="tab"
      aria-selected={data.params.tab === 'audit'}
      onclick={() =>
        void navigateWithParams(
          { tab: 'audit', q: '', auditRole: 'all', action: 'all', page: 1 },
          { resetScroll: true },
        )}
    >
      <Clock size={15} strokeWidth={1.8} aria-hidden="true" />
      <span>Audit History</span>
      <span class="tab-count">{data.audit.totalCount.toLocaleString()}</span>
    </button>

    <a href={resolve('/admin/feedback')} class="admin-tab" role="tab" aria-selected="false">
      <MessageSquare size={15} strokeWidth={1.8} aria-hidden="true" />
      <span>Feedback</span>
    </a>
  </div>

  {#if data.params.tab === 'accounts'}
    <section class="data-card" aria-label="Accounts role management">
      <div class="data-card__top">
        <div class="data-card__title-row">
          <h2 class="data-card__title">
            <UsersRound size={16} strokeWidth={1.8} aria-hidden="true" />
            <span>Accounts</span>
          </h2>
          <span class="data-card__count">
            {data.accounts.matchingCount.toLocaleString()}
            {hasAccountFilter ? 'matching' : 'total accounts'}
          </span>
        </div>

        <div class="toolbar">
          <div class="search-box">
            <span
              class="search-box__ic {loading ? 'search-box__ic--loading' : ''}"
              aria-hidden="true"
            >
              {#if loading}
                <LoaderCircle size={16} strokeWidth={2} class="st-spin" />
              {:else}
                <Search size={16} strokeWidth={1.8} />
              {/if}
            </span>
            <input
              type="search"
              class="search-input"
              placeholder="Search by name or email..."
              aria-label="Search accounts"
              value={searchInput}
              oninput={handleSearchInput}
              onkeydown={handleSearchKeydown}
            />
            {#if searchInput}
              <button
                type="button"
                class="search-clear"
                aria-label="Clear search"
                onclick={() => {
                  searchInput = '';
                  void navigateWithParams({ q: '', page: 1 });
                }}
              >
                <X size={16} strokeWidth={1.9} aria-hidden="true" />
              </button>
            {/if}
          </div>

          {#if hasAccountFilter}
            <Button
              variant="outline"
              size="sm"
              onclick={() => {
                searchInput = '';
                void navigateWithParams({ q: '', role: 'all', page: 1 });
              }}
            >
              Reset
            </Button>
          {/if}
        </div>

        <div class="filter-pills" role="group" aria-label="Filter by role">
          {#each accountRolePills as pill (pill.value)}
            <button
              type="button"
              class="f-pill"
              aria-pressed={data.params.role === pill.value}
              onclick={() => void navigateWithParams({ role: pill.value, page: 1 })}
            >
              {pill.label}
            </button>
          {/each}
        </div>
      </div>

      <div class="list-region {loading ? 'list-region--loading' : ''}" aria-busy={loading}>
        {#if data.accounts.items.length === 0}
          <div class="empty-state">
            <div>No accounts match your current search or role filter.</div>
            <Button
              variant="outline"
              size="sm"
              onclick={() => {
                searchInput = '';
                void navigateWithParams({ q: '', role: 'all', page: 1 });
              }}
            >
              Clear filters
            </Button>
          </div>
        {:else}
          <div class="tbl-head" aria-hidden="true">
            <span>Account</span>
            <span>Active Roles</span>
            <span>Last Updated</span>
            <span>Elevated Roles</span>
          </div>

          <div class="rows-stack">
            {#each data.accounts.items as account (account.id)}
              <div class="row-divider">
                <AdminRoleRow
                  {account}
                  onrequestmutation={(role, action) => {
                    pendingConfirm = {
                      userId: account.id,
                      name: account.name,
                      email: account.email,
                      role,
                      action,
                    };
                  }}
                />
              </div>
            {/each}
          </div>
        {/if}
      </div>

      <Pagination
        page={data.accounts.page}
        pageSize={data.accounts.pageSize}
        totalItems={data.accounts.matchingCount}
        totalPages={data.accounts.totalPages}
        enableKeyboardShortcuts={true}
        pauseKeyboardShortcuts={Boolean(pendingConfirm)}
        onpagechange={(nextPage) => void navigateWithParams({ page: nextPage })}
        onpagesizechange={(nextSize) => void navigateWithParams({ pageSize: nextSize, page: 1 })}
      />
    </section>
  {:else}
    <section class="data-card" aria-label="Role audit history">
      <div class="data-card__top">
        <div class="data-card__title-row">
          <h2 class="data-card__title">
            <Clock size={16} strokeWidth={1.8} aria-hidden="true" />
            <span>Audit History</span>
          </h2>
          <span class="data-card__count">
            {data.audit.matchingCount.toLocaleString()} immutable events
          </span>
        </div>

        <div class="toolbar">
          <div class="search-box">
            <span
              class="search-box__ic {loading ? 'search-box__ic--loading' : ''}"
              aria-hidden="true"
            >
              {#if loading}
                <LoaderCircle size={16} strokeWidth={2} class="st-spin" />
              {:else}
                <Search size={16} strokeWidth={1.8} />
              {/if}
            </span>
            <input
              type="search"
              class="search-input"
              placeholder="Search target, actor, or reason..."
              aria-label="Search audit history"
              value={searchInput}
              oninput={handleSearchInput}
              onkeydown={handleSearchKeydown}
            />
            {#if searchInput}
              <button
                type="button"
                class="search-clear"
                aria-label="Clear audit search"
                onclick={() => {
                  searchInput = '';
                  void navigateWithParams({ q: '', page: 1 });
                }}
              >
                <X size={16} strokeWidth={1.9} aria-hidden="true" />
              </button>
            {/if}
          </div>

          {#if hasAuditFilter}
            <Button
              variant="outline"
              size="sm"
              onclick={() => {
                searchInput = '';
                void navigateWithParams({ q: '', action: 'all', auditRole: 'all', page: 1 });
              }}
            >
              Reset
            </Button>
          {/if}
        </div>

        <div class="filter-row">
          <div class="filter-pills" role="group" aria-label="Filter by action">
            {#each auditActionPills as pill (pill.value)}
              <button
                type="button"
                class="f-pill"
                aria-pressed={data.params.action === pill.value}
                onclick={() => void navigateWithParams({ action: pill.value, page: 1 })}
              >
                {pill.label}
              </button>
            {/each}
          </div>

          <Select
            value={data.params.auditRole}
            options={auditRoleSelectOptions}
            size="md"
            placement="bottom"
            ariaLabel="Filter by elevated role"
            onchange={(val) => void navigateWithParams({ auditRole: val, page: 1 })}
          />
        </div>
      </div>

      <div class="list-region {loading ? 'list-region--loading' : ''}" aria-busy={loading}>
        {#if data.audit.items.length === 0}
          <div class="empty-state">
            <div>No audit events match your current search or filters.</div>
            <Button
              variant="outline"
              size="sm"
              onclick={() => {
                searchInput = '';
                void navigateWithParams({ q: '', action: 'all', auditRole: 'all', page: 1 });
              }}
            >
              Clear filters
            </Button>
          </div>
        {:else}
          <div class="tbl-head tbl-head--audit" aria-hidden="true">
            <span>Timestamp</span>
            <span>Action &amp; Role</span>
            <span>Target Account</span>
            <span>Actor &amp; Note</span>
          </div>

          <div class="rows-stack">
            {#each data.audit.items as event (event.id)}
              <div class="row-divider">
                <AdminAuditRow {event} />
              </div>
            {/each}
          </div>
        {/if}
      </div>

      <Pagination
        page={data.audit.page}
        pageSize={data.audit.pageSize}
        totalItems={data.audit.matchingCount}
        totalPages={data.audit.totalPages}
        enableKeyboardShortcuts={true}
        pauseKeyboardShortcuts={Boolean(pendingConfirm)}
        onpagechange={(nextPage) => void navigateWithParams({ page: nextPage })}
        onpagesizechange={(nextSize) => void navigateWithParams({ pageSize: nextSize, page: 1 })}
      />
    </section>
  {/if}
</section>

<ConfirmDialog
  request={pendingConfirm}
  submitting={submittingConfirm}
  onclose={() => {
    pendingConfirm = null;
  }}
  onsubmitstart={() => {
    submittingConfirm = true;
  }}
  onsubmitend={() => {
    submittingConfirm = false;
    pendingConfirm = null;
  }}
/>

<style>
  .admin-page {
    width: 100%;
    max-width: 1120px;
    margin: 0 auto;
    padding: 8px 0 36px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    min-width: 0;
  }

  .ws-head {
    display: flex;
    flex-direction: column;
    gap: 6px;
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
    background-color: var(--color-surface-subtle);
    color: var(--color-text-muted);
  }

  .data-card {
    background-color: var(--color-surface);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    display: flex;
    flex-direction: column;
  }

  .data-card__top {
    padding: 16px 20px;
    border-bottom: 1px solid var(--color-border);
    display: flex;
    flex-direction: column;
    gap: 12px;
    background-color: var(--color-surface);
    border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  }

  .data-card__title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .data-card__title {
    font-family: var(--font-display);
    font-size: 18px;
    font-weight: 600;
    color: var(--color-text);
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  .data-card__count {
    font-size: 12.5px;
    color: var(--color-text-muted);
    font-variant-numeric: tabular-nums;
  }

  .toolbar {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }

  .search-box {
    position: relative;
    flex: 1 1 240px;
    min-width: 0;
  }

  .search-box__ic {
    position: absolute;
    left: 12px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--color-text-muted);
    pointer-events: none;
    display: inline-flex;
  }

  .search-box__ic--loading {
    color: var(--color-brand-subtle-fg);
  }

  .search-input {
    width: 100%;
    height: 40px;
    padding: 0 34px 0 36px;
    border-radius: var(--radius-sm);
    font-size: 14px;
    color: var(--color-text);
    background-color: var(--color-input-bg);
    border: 1px solid var(--color-border);
    box-shadow: var(--color-input-recess);
  }

  .search-input::placeholder {
    color: var(--color-text-muted);
  }

  .search-input:focus {
    outline: none;
    border-color: var(--color-brand-border);
    box-shadow:
      var(--color-input-recess),
      0 0 0 3px var(--color-focus-ring);
  }

  .search-clear {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    width: 28px;
    height: 28px;
    border-radius: 7px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-muted);
  }

  .search-clear:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .filter-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
  }

  .filter-pills {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
  }

  .f-pill {
    height: 28px;
    padding: 0 10px;
    border-radius: var(--radius-full);
    font-size: 12px;
    font-weight: 600;
    background-color: var(--color-surface-subtle);
    border: 1px solid var(--color-border-subtle);
    color: var(--color-text-secondary);
    transition:
      background-color 120ms ease,
      border-color 120ms ease,
      color 120ms ease;
  }

  .f-pill:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .f-pill[aria-pressed='true'] {
    background-color: var(--color-brand-subtle);
    border-color: var(--color-brand-border);
    color: var(--color-brand-subtle-fg);
  }

  .list-region {
    transition: opacity 150ms ease;
  }

  .list-region--loading {
    opacity: 0.56;
    pointer-events: none;
  }

  .tbl-head {
    display: grid;
    grid-template-columns: minmax(210px, 1.25fr) minmax(170px, 1fr) minmax(175px, 0.95fr) minmax(
        270px,
        1.55fr
      );
    align-items: center;
    gap: 16px;
    padding: 10px 20px;
    background-color: var(--color-surface-subtle);
    border-bottom: 1px solid var(--color-border);
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: var(--color-text-muted);
  }

  .tbl-head--audit {
    grid-template-columns: minmax(165px, 0.9fr) minmax(180px, 1fr) minmax(210px, 1.2fr) minmax(
        220px,
        1.3fr
      );
  }

  .row-divider + .row-divider {
    border-top: 1px solid var(--color-border-subtle);
  }

  .empty-state {
    padding: 40px 20px;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    color: var(--color-text-secondary);
    font-size: 14px;
    background-color: var(--color-surface);
    border-radius: 14px;
  }

  @keyframes st-spin {
    from {
      transform: rotate(0deg);
    }
    to {
      transform: rotate(360deg);
    }
  }

  @keyframes st-pulse {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.38;
    }
  }

  :global(.st-spin) {
    animation: st-spin 0.8s linear infinite;
  }

  @media (max-width: 899px) {
    .admin-page {
      padding: 4px 0 0;
      gap: 16px;
    }

    .ws-title {
      font-size: 26px;
    }

    .ws-sub {
      font-size: 14px;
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

    .data-card {
      background-color: transparent;
      border: none;
      border-radius: 0;
      gap: 12px;
    }

    .data-card__top {
      padding: 14px 15px;
      border: 1px solid var(--color-border);
      border-radius: 14px;
    }

    .search-input {
      font-size: 16px;
    }

    .tbl-head {
      display: none;
    }

    .rows-stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
      padding-bottom: 10px;
    }

    .row-divider + .row-divider {
      border-top: none;
    }

    .empty-state {
      border: 1px solid var(--color-border);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .list-region {
      transition: none;
    }

    :global(.st-spin) {
      animation: st-pulse 1.2s ease-in-out infinite;
    }
  }
</style>
