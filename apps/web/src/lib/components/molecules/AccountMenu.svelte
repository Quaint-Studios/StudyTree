<script lang="ts">
  import { afterNavigate, goto, refreshAll } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import {
    BookOpen,
    ChevronDown,
    LogOut,
    MessageSquare,
    Settings,
    Shield,
    Users,
  } from '@lucide/svelte';
  import type { Role } from '#lib/domain/auth/index.ts';
  import type { ChildProfileSummary } from '#lib/domain/family/index.ts';
  import Avatar from '#lib/components/atoms/Avatar.svelte';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import { ROLE_BADGE_TONES, ROLE_LABELS } from '#lib/components/atoms/badge.ts';
  import ChildAvatar from '#lib/components/atoms/ChildAvatar.svelte';

  export interface AccountMenuUser {
    readonly name: string;
    readonly email: string;
  }

  type Props = {
    user: AccountMenuUser;
    roles: readonly Role[];
    isAdmin?: boolean;
    canAccessFamily?: boolean;
    canAccessFeedback?: boolean;
    childProfiles?: readonly ChildProfileSummary[];
    open?: boolean;
    onopenchange?: (open: boolean) => void;
    class?: string;
  };

  let {
    user,
    roles,
    isAdmin,
    canAccessFamily = false,
    canAccessFeedback = false,
    childProfiles = [],
    open = $bindable(false),
    onopenchange,
    class: className = '',
  }: Props = $props();

  let wrapEl: HTMLDivElement | undefined = $state();
  let triggerEl: HTMLButtonElement | undefined = $state();
  let switchingChildId = $state<string | null>(null);
  let switchError = $state<string | null>(null);

  function readPathname(): string {
    try {
      return page.url.pathname;
    } catch {
      return '/';
    }
  }

  const showAdmin = $derived(isAdmin ?? roles.includes('admin'));
  const currentPath = $derived(readPathname());

  function setOpen(next: boolean, returnFocus = false) {
    if (open === next) return;
    open = next;
    if (!next) {
      switchError = null;
    }
    onopenchange?.(next);
    if (!next && returnFocus) {
      triggerEl?.focus();
    }
  }

  async function handleSwitchChild(childId: string) {
    if (switchingChildId !== null) return;
    switchingChildId = childId;
    switchError = null;

    try {
      const response = await fetch(resolve('/family/switch'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target: 'child', childId }),
      });

      if (!response.ok) {
        let message = 'Could not switch profile right now.';
        try {
          const payload = (await response.json()) as { error?: unknown };
          if (typeof payload.error === 'string' && payload.error.trim().length > 0) {
            message = payload.error;
          }
        } catch {
          // Keep fallback message when response body cannot be parsed.
        }
        switchError = message;
        return;
      }

      setOpen(false);
      await goto(resolve('/learn'));
      await refreshAll();
    } catch {
      switchError = 'Could not switch profile right now.';
    } finally {
      switchingChildId = null;
    }
  }

  function handleToggle() {
    setOpen(!open);
  }

  function handleWindowClick(event: MouseEvent) {
    if (!open || !wrapEl) return;
    const target = event.target as Node | null;
    if (target && !wrapEl.contains(target)) {
      setOpen(false);
    }
  }

  function handleWindowKeydown(event: KeyboardEvent) {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      setOpen(false, true);
    }
  }

  afterNavigate(() => {
    setOpen(false);
  });
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<div class="am-wrap {className}" bind:this={wrapEl}>
  <button
    bind:this={triggerEl}
    type="button"
    class="am-trigger"
    aria-haspopup="menu"
    aria-expanded={open}
    aria-label="Open account menu"
    onclick={handleToggle}
  >
    <Avatar name={user.name} email={user.email} size="md" />
    <span class="am-trigger__chev" aria-hidden="true">
      <ChevronDown size={15} strokeWidth={1.75} />
    </span>
  </button>

  {#if open}
    <div class="am-popover" role="menu" aria-label="Account menu">
      <div class="am-head">
        <div class="am-user">
          <Avatar name={user.name} email={user.email} size="md" />
          <div class="am-user__meta">
            <div class="am-user__name">{user.name}</div>
            <div class="am-user__email">{user.email}</div>
          </div>
        </div>
        {#if roles.length > 0}
          <div class="am-roles">
            {#each roles as role (role)}
              <Badge tone={ROLE_BADGE_TONES[role]} size="sm" label={ROLE_LABELS[role]} />
            {/each}
          </div>
        {/if}
      </div>

      {#if canAccessFamily && childProfiles.length > 0}
        <div class="am-children">
          <div class="am-section-label">Switch learner profile</div>
          {#if switchError}
            <p class="am-switch-error" role="alert">{switchError}</p>
          {/if}
          {#each childProfiles as child (child.id)}
            <button
              type="button"
              role="menuitem"
              class="am-item am-item--child"
              disabled={switchingChildId !== null}
              onclick={() => void handleSwitchChild(child.id)}
            >
              <ChildAvatar icon={child.avatarIcon} color={child.avatarColor} size="sm" />
              <span class="am-item__name">
                {switchingChildId === child.id ? 'Switching...' : child.nickname}
              </span>
            </button>
          {/each}
        </div>
      {/if}

      <div class="am-list">
        <a
          href={resolve('/learn')}
          role="menuitem"
          class="am-item"
          class:am-item--current={currentPath === '/learn' || currentPath.startsWith('/learn/')}
          onclick={() => setOpen(false)}
        >
          <span class="am-item__icon" aria-hidden="true">
            <BookOpen size={16} strokeWidth={1.75} />
          </span>
          <span>Learner Home</span>
        </a>

        {#if canAccessFamily}
          <a
            href={resolve('/family')}
            role="menuitem"
            class="am-item"
            class:am-item--current={currentPath === '/family' || currentPath.startsWith('/family/')}
            onclick={() => setOpen(false)}
          >
            <span class="am-item__icon" aria-hidden="true">
              <Users size={16} strokeWidth={1.75} />
            </span>
            <span>Manage Family</span>
          </a>
        {/if}

        {#if canAccessFeedback}
          <a
            href={resolve('/feedback')}
            role="menuitem"
            class="am-item"
            class:am-item--current={currentPath === '/feedback' ||
              currentPath.startsWith('/feedback/')}
            onclick={() => setOpen(false)}
          >
            <span class="am-item__icon" aria-hidden="true">
              <MessageSquare size={16} strokeWidth={1.75} />
            </span>
            <span>Feedback &amp; Notes</span>
          </a>
        {/if}

        <a
          href={resolve('/account')}
          role="menuitem"
          class="am-item"
          class:am-item--current={currentPath === '/account'}
          onclick={() => setOpen(false)}
        >
          <span class="am-item__icon" aria-hidden="true">
            <Settings size={16} strokeWidth={1.75} />
          </span>
          <span>Account Settings</span>
        </a>

        {#if showAdmin}
          <a
            href={resolve('/admin')}
            role="menuitem"
            class="am-item"
            class:am-item--current={currentPath === '/admin' || currentPath.startsWith('/admin/')}
            onclick={() => setOpen(false)}
          >
            <span class="am-item__icon" aria-hidden="true">
              <Shield size={16} strokeWidth={1.75} />
            </span>
            <span>Admin Panel</span>
          </a>
        {/if}
      </div>

      <div class="am-footer">
        <form method="POST" action={resolve('/logout')}>
          <button type="submit" role="menuitem" class="am-item am-item--danger">
            <span class="am-item__icon" aria-hidden="true">
              <LogOut size={16} strokeWidth={1.75} />
            </span>
            <span>Log Out</span>
          </button>
        </form>
      </div>
    </div>
  {/if}
</div>

<style>
  .am-wrap {
    position: relative;
    display: inline-flex;
  }

  .am-trigger {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 44px;
    padding: 2px 6px 2px 2px;
    border-radius: var(--radius-md);
    color: var(--color-text-secondary);
    transition:
      background-color var(--transition-fast),
      color var(--transition-fast);
  }

  .am-trigger:hover,
  .am-trigger[aria-expanded='true'] {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .am-trigger:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .am-trigger__chev {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-muted);
    transition: transform var(--transition-fast);
  }

  .am-trigger[aria-expanded='true'] .am-trigger__chev {
    transform: rotate(180deg);
  }

  .am-popover {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    z-index: var(--z-nav-popover);
    width: 268px;
    max-width: calc(100vw - 24px);
    max-height: calc(100svh - 96px);
    overflow-y: auto;
    background-color: var(--color-surface-elevated);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
    display: flex;
    flex-direction: column;
    text-align: left;
  }

  .am-head {
    padding: 14px 16px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .am-user {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .am-user__meta {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .am-user__name {
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .am-user__email {
    font-size: 12px;
    color: var(--color-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .am-roles {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .am-children {
    padding: 8px 6px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .am-section-label {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--color-text-muted);
    padding: 2px 10px 4px;
  }

  .am-switch-error {
    padding: 4px 10px;
    font-size: 12px;
    font-weight: 600;
    color: var(--color-error-fg);
  }

  .am-item--child {
    height: 42px;
  }

  .am-item__name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .am-list {
    padding: 6px;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .am-item {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    height: 40px;
    padding: 0 10px;
    border-radius: var(--radius-sm);
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text);
    text-align: left;
    transition: background-color 120ms ease;
  }

  .am-item:hover {
    background-color: var(--color-surface-hover);
  }

  .am-item:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
  }

  .am-item--current {
    background-color: var(--color-surface-subtle);
    font-weight: 600;
  }

  .am-item__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-muted);
    flex-shrink: 0;
  }

  .am-footer {
    padding: 6px;
    border-top: 1px solid var(--color-border-subtle);
  }

  .am-item--danger {
    color: var(--color-error-fg);
  }

  .am-item--danger .am-item__icon {
    color: var(--color-error-fg);
  }

  .am-item--danger:hover {
    background-color: var(--color-error-subtle);
  }

  @media (prefers-reduced-motion: reduce) {
    .am-trigger,
    .am-trigger__chev,
    .am-item {
      transition: none;
    }
  }
</style>
