<script lang="ts">
  import { enhance } from '$app/forms';
  import { afterNavigate } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { ChevronRight, Settings, X } from '@lucide/svelte';
  import type { LearnLayout } from '#lib/domain/auth/index.ts';
  import { LEARN_LAYOUT_OPTIONS } from '#lib/domain/curriculum/catalog.ts';
  import { analytics } from '#lib/client/analytics.ts';
  import {
    setThemePreference,
    themeState,
    type ThemePreference,
  } from '#lib/client/theme.svelte.ts';
  import SegmentedControl from '#lib/components/atoms/SegmentedControl.svelte';
  import ThemeSelector from '#lib/components/atoms/ThemeSelector.svelte';

  type Props = {
    layout: LearnLayout;
    theme?: ThemePreference;
    isSignedIn?: boolean;
    open?: boolean;
    layoutAction?: string;
    onLayoutChange?: (next: LearnLayout) => void;
    onLayoutSynced?: () => void;
    onThemeChange?: (next: ThemePreference) => void;
    onOpenChange?: (open: boolean) => void;
    class?: string;
  };

  let {
    layout,
    theme,
    isSignedIn = false,
    open = $bindable(false),
    layoutAction,
    onLayoutChange,
    onLayoutSynced,
    onThemeChange,
    onOpenChange,
    class: className = '',
  }: Props = $props();

  let wrapEl: HTMLDivElement | undefined = $state();
  let triggerEl: HTMLButtonElement | undefined = $state();
  let closeButtonEl: HTMLButtonElement | undefined = $state();
  let isMobile = $state(false);
  let flipUp = $state(false);
  let horizontalOffset = $state(0);

  const POPOVER_WIDTH = 296;
  const VIEWPORT_GUTTER = 12;
  const FLIP_THRESHOLD = 320;

  const activeLayoutOption = $derived(
    LEARN_LAYOUT_OPTIONS.find((opt) => opt.value === layout) ?? LEARN_LAYOUT_OPTIONS[0],
  );
  const currentTheme = $derived<ThemePreference>(theme ?? themeState.preference);

  function setOpen(next: boolean, returnFocus = false) {
    if (open === next) return;
    open = next;
    onOpenChange?.(next);
    if (!next && returnFocus) {
      triggerEl?.focus();
    }
  }

  function updateDesktopPlacement() {
    if (typeof window === 'undefined' || !triggerEl || isMobile) {
      flipUp = false;
      horizontalOffset = 0;
      return;
    }

    const rect = triggerEl.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    flipUp = spaceBelow < FLIP_THRESHOLD && spaceAbove > spaceBelow;

    const effectiveWidth = Math.min(POPOVER_WIDTH, window.innerWidth - VIEWPORT_GUTTER * 2);
    const naturalLeft = rect.right - effectiveWidth;
    if (naturalLeft < VIEWPORT_GUTTER) {
      horizontalOffset = VIEWPORT_GUTTER - naturalLeft;
    } else if (rect.right > window.innerWidth - VIEWPORT_GUTTER) {
      horizontalOffset = window.innerWidth - VIEWPORT_GUTTER - rect.right;
    } else {
      horizontalOffset = 0;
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

  function handleWindowResize() {
    if (open && !isMobile) {
      updateDesktopPlacement();
    }
  }

  function handleLayoutSelect(next: LearnLayout) {
    if (next !== layout) {
      analytics.track('Learn Layout Changed', { layout: next });
    }
    onLayoutChange?.(next);
  }

  function handleThemeSelect(next: ThemePreference) {
    if (onThemeChange) {
      onThemeChange(next);
      return;
    }
    setThemePreference(next);
  }

  try {
    afterNavigate(() => {
      setOpen(false);
    });
  } catch {
    // Allow isolated component rendering outside the SvelteKit router context.
  }

  // Track narrow-phone breakpoint to enable modal bottom-sheet scroll lock only below 640px.
  $effect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia('(max-width: 639px)');
    const syncViewport = () => {
      isMobile = mediaQuery.matches;
      if (open) {
        updateDesktopPlacement();
      }
    };

    syncViewport();
    mediaQuery.addEventListener('change', syncViewport);
    return () => {
      mediaQuery.removeEventListener('change', syncViewport);
    };
  });

  // Position desktop popover within viewport gutters; lock scroll only for mobile bottom sheet.
  $effect(() => {
    if (!open) return;

    if (!isMobile) {
      updateDesktopPlacement();
      return;
    }

    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;

    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }
    document.body.style.overflow = 'hidden';

    queueMicrotask(() => {
      closeButtonEl?.focus();
    });

    return () => {
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
    };
  });
</script>

<svelte:window
  onclick={handleWindowClick}
  onkeydown={handleWindowKeydown}
  onresize={handleWindowResize}
/>

<div class="qp-wrap {className}" bind:this={wrapEl}>
  <button
    bind:this={triggerEl}
    type="button"
    class="qp-trigger"
    class:qp-trigger--active={open}
    aria-haspopup="dialog"
    aria-expanded={open}
    aria-controls={open ? 'quick-preferences-dialog' : undefined}
    aria-label="Quick preferences"
    onclick={handleToggle}
  >
    <Settings size={18} strokeWidth={1.75} aria-hidden="true" />
  </button>

  {#if open}
    <div class="qp-backdrop" onclick={() => setOpen(false, true)} aria-hidden="true"></div>

    <div
      id="quick-preferences-dialog"
      class="qp-popover"
      class:qp-popover--up={flipUp}
      style:--qp-shift-x="{horizontalOffset}px"
      role="dialog"
      aria-modal={isMobile ? 'true' : undefined}
      aria-label="Quick preferences"
    >
      <div class="qp-sheet__grab" aria-hidden="true"></div>

      <div class="qp-head">
        <span class="qp-title">Quick preferences</span>
        <button
          bind:this={closeButtonEl}
          type="button"
          class="qp-close-btn"
          aria-label="Close quick preferences"
          onclick={() => setOpen(false, true)}
        >
          <X size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>

      <div class="qp-body">
        <div class="qp-group">
          <div class="qp-label">
            <span>Layout</span>
          </div>
          {#if layoutAction}
            <form
              method="POST"
              action={layoutAction}
              use:enhance={() => {
                return async ({ update }) => {
                  await update({ reset: false });
                  onLayoutSynced?.();
                };
              }}
            >
              <SegmentedControl
                options={LEARN_LAYOUT_OPTIONS}
                value={layout}
                ariaLabel="Learning layout preference"
                size="compact"
                name="learnLayout"
                submitOnSelect
                onchange={handleLayoutSelect}
              />
            </form>
          {:else}
            <SegmentedControl
              options={LEARN_LAYOUT_OPTIONS}
              value={layout}
              ariaLabel="Learning layout preference"
              size="compact"
              onchange={handleLayoutSelect}
            />
          {/if}
          <div class="qp-hint">{activeLayoutOption.description}</div>
        </div>

        <div class="qp-group">
          <div class="qp-label">
            <span>Theme</span>
          </div>
          <ThemeSelector value={currentTheme} size="compact" onchange={handleThemeSelect} />
        </div>
      </div>

      {#if isSignedIn}
        <div class="qp-foot">
          <a href={resolve('/account')} class="qp-foot-link" onclick={() => setOpen(false)}>
            <span>All Account Settings</span>
            <ChevronRight size={15} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  .qp-wrap {
    position: relative;
    flex-shrink: 0;
    margin-top: 2px;
  }

  .qp-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 40px;
    height: 40px;
    padding: 0;
    border-radius: var(--radius-sm);
    background-color: var(--color-btn-outline-bg);
    color: var(--color-text);
    border: 1px solid var(--color-btn-outline-border);
    box-shadow:
      0 2px 0 0 var(--color-btn-outline-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
    transition:
      transform 90ms ease,
      box-shadow 90ms ease,
      background-color var(--transition-fast),
      border-color var(--transition-fast),
      color var(--transition-fast);
  }

  .qp-trigger:hover {
    background-color: var(--color-btn-outline-hover);
  }

  .qp-trigger:active {
    transform: translateY(2px);
    box-shadow:
      0 0 0 0 var(--color-btn-outline-lip),
      inset 0 1px 0 0 var(--color-btn-sheen);
  }

  .qp-trigger:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .qp-trigger--active,
  .qp-trigger--active:hover {
    border-color: var(--color-brand-border);
    background-color: var(--color-brand-subtle);
    color: var(--color-brand-subtle-fg);
  }

  .qp-backdrop,
  .qp-sheet__grab,
  .qp-close-btn {
    display: none;
  }

  /* Page-anchored below the sticky Navbar so scrolling glides naturally underneath it. */
  .qp-popover {
    position: absolute;
    top: calc(100% + 8px);
    right: 0;
    transform: translateX(var(--qp-shift-x, 0px));
    width: 296px;
    max-width: calc(100vw - 24px);
    max-height: calc(100svh - 96px);
    background-color: var(--color-surface-elevated);
    border: 1px solid var(--color-border);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-md);
    z-index: var(--z-page-popover);
    overflow-y: auto;
    display: flex;
    flex-direction: column;
  }

  .qp-popover--up {
    top: auto;
    bottom: calc(100% + 8px);
  }

  .qp-head {
    padding: 13px 16px 11px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .qp-title {
    font-family: var(--font-display);
    font-size: 15px;
    font-weight: 700;
    color: var(--color-text);
  }

  .qp-body {
    padding: 14px 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .qp-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .qp-label {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-secondary);
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .qp-hint {
    font-size: 11.5px;
    line-height: 1.4;
    color: var(--color-text-muted);
  }

  .qp-foot {
    padding: 8px 10px;
    border-top: 1px solid var(--color-border-subtle);
    background-color: var(--color-bg);
  }

  .qp-foot-link {
    width: 100%;
    height: 36px;
    padding: 0 10px;
    border-radius: 9px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    font-size: 13px;
    font-weight: 600;
    color: var(--color-text-secondary);
    transition:
      background-color 120ms ease,
      color 120ms ease;
  }

  .qp-foot-link:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .qp-foot-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
  }

  @media (max-width: 639px) {
    .qp-backdrop {
      display: block;
      position: fixed;
      inset: 0;
      z-index: var(--z-drawer);
      background-color: rgba(0, 0, 0, 0.45);
    }

    .qp-popover,
    .qp-popover--up {
      position: fixed;
      top: auto;
      left: 0;
      right: 0;
      bottom: 0;
      transform: none;
      width: 100%;
      max-width: 100%;
      max-height: 82svh;
      border-radius: var(--radius-xl) var(--radius-xl) 0 0;
      border-left: none;
      border-right: none;
      border-bottom: none;
      box-shadow: 0 -14px 36px rgba(0, 0, 0, 0.25);
      z-index: var(--z-drawer);
      padding-bottom: env(safe-area-inset-bottom, 0px);
    }

    .qp-sheet__grab {
      display: block;
      width: 36px;
      height: 4px;
      border-radius: var(--radius-full);
      background-color: var(--color-border);
      margin: 10px auto 2px;
      flex-shrink: 0;
    }

    .qp-close-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      border-radius: var(--radius-sm);
      color: var(--color-text);
      transition: background-color var(--transition-fast);
    }

    .qp-close-btn:hover {
      background-color: var(--color-surface-hover);
    }

    .qp-close-btn:focus-visible {
      outline: 2px solid var(--color-brand);
      outline-offset: 2px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .qp-trigger,
    .qp-foot-link,
    .qp-close-btn {
      transition: none;
    }

    .qp-trigger:active {
      transform: none;
    }
  }
</style>
