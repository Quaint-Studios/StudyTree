<script lang="ts">
  import { afterNavigate } from '$app/navigation';
  import { resolve } from '$app/paths';
  import {
    ArrowRight,
    BookOpen,
    Brush,
    CircleQuestionMark,
    Code,
    Compass,
    FlaskConical,
    Lightbulb,
    NotebookPen,
    Pi,
    Users,
    X,
  } from '@lucide/svelte';
  import type { ActiveLearnerContext, FamilySettings } from '#lib/domain/family/index.ts';
  import { DRAWER_CURRICULUM_ITEMS, OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';
  import Badge from '#lib/components/atoms/Badge.svelte';
  import BrandMark from '#lib/components/atoms/BrandMark.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import ThemeSelector from '#lib/components/atoms/ThemeSelector.svelte';

  type Props = {
    isOpen?: boolean;
    onClose?: () => void;
    returnFocusTo?: HTMLElement | null;
    isAuthenticated?: boolean;
    activeLearner?: ActiveLearnerContext;
    canAccessFamily?: boolean;
    familySettings?: FamilySettings;
    class?: string;
  };

  let {
    isOpen = false,
    onClose,
    returnFocusTo = null,
    isAuthenticated = false,
    activeLearner,
    canAccessFamily = false,
    familySettings,
    class: className = '',
  }: Props = $props();

  let closeButtonEl: HTMLButtonElement | undefined = $state();

  const isChildMode = $derived(activeLearner?.mode === 'child' && activeLearner.child !== null);
  const isChildLocked = $derived(
    isChildMode && (familySettings?.childExitLock ?? 'password') !== 'none',
  );
  const showFamilySection = $derived(canAccessFamily && !isChildMode && !isChildLocked);
  const showGuestAccountFooter = $derived(!isAuthenticated && !isChildMode && !isChildLocked);

  const homeHref = resolve('/');
  const mathHref = resolve('/learn/math');
  const subjectsHref = `${homeHref}#subjects`;
  const howItWorksHref = `${homeHref}#how-it-works`;
  const faqHref = `${homeHref}#faq`;

  function dismiss(restoreFocus: boolean) {
    if (!isOpen) return;
    onClose?.();
    if (restoreFocus) {
      returnFocusTo?.focus();
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      dismiss(true);
    }
  }

  function handleNavClick() {
    dismiss(false);
  }

  afterNavigate(() => {
    dismiss(false);
  });

  // Shift-free body scroll lock and initial keyboard focus when drawer opens.
  $effect(() => {
    if (!isOpen) return;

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

<svelte:window onkeydown={handleKeydown} />

<div
  class="drawer-backdrop"
  class:drawer-backdrop--open={isOpen}
  onclick={() => dismiss(true)}
  aria-hidden="true"
></div>

<div
  id="main-navigation-menu"
  class="drawer {className}"
  class:drawer--open={isOpen}
  role="dialog"
  aria-modal="true"
  aria-label="Navigation Menu"
  inert={!isOpen}
>
  <div class="drawer__head">
    <BrandMark size="sm" onclick={handleNavClick} />
    <button
      bind:this={closeButtonEl}
      type="button"
      class="drawer__close"
      aria-label="Close navigation menu"
      onclick={() => dismiss(true)}
    >
      <X size={20} strokeWidth={1.9} aria-hidden="true" />
    </button>
  </div>

  <nav class="drawer__body" aria-label="Drawer navigation">
    <div class="drawer__section">
      <div class="drawer__sec-title">Start Learning</div>
      <div class="drawer__list">
        <a
          href={resolve('/learn')}
          class="drawer__link drawer__link--highlight"
          onclick={handleNavClick}
        >
          <span class="drawer__link-left">
            <span>Learn Hub</span>
          </span>
          <span class="drawer__link-arrow" aria-hidden="true">
            <ArrowRight size={15} strokeWidth={2} />
          </span>
        </a>
      </div>
    </div>

    <div class="drawer__section">
      <div class="drawer__sec-title">Subjects</div>
      <div class="drawer__list">
        {#each DRAWER_CURRICULUM_ITEMS as item (item.id)}
          {@const itemHref = item.status === 'active' ? mathHref : subjectsHref}
          <!-- eslint-disable svelte/no-navigation-without-resolve -->
          <a
            href={itemHref}
            class="drawer__link"
            class:drawer__link--muted={item.status !== 'active'}
            onclick={handleNavClick}
          >
            <!-- eslint-enable svelte/no-navigation-without-resolve -->
            <span class="drawer__link-left">
              <span
                class="drawer__link-icon"
                class:drawer__link-icon--active={item.status === 'active'}
                aria-hidden="true"
              >
                {#if item.icon === 'pi'}
                  <Pi size={17} strokeWidth={1.75} />
                {:else if item.icon === 'flask'}
                  <FlaskConical size={17} strokeWidth={1.75} />
                {:else if item.icon === 'book-open'}
                  <BookOpen size={17} strokeWidth={1.75} />
                {:else if item.icon === 'notebook-pen'}
                  <NotebookPen size={17} strokeWidth={1.75} />
                {:else if item.icon === 'compass'}
                  <Compass size={17} strokeWidth={1.75} />
                {:else}
                  <Brush size={17} strokeWidth={1.75} />
                {/if}
              </span>
              <span>{item.label}</span>
            </span>
            <Badge
              tone={item.status === 'active' ? 'brand-solid' : 'neutral'}
              size="sm"
              label={item.statusLabel}
            />
          </a>
        {/each}
      </div>
    </div>

    {#if showFamilySection}
      <div class="drawer__section">
        <div class="drawer__sec-title">Family</div>
        <div class="drawer__list">
          <a href={resolve('/family')} class="drawer__link" onclick={handleNavClick}>
            <span class="drawer__link-left">
              <span class="drawer__link-icon drawer__link-icon--active" aria-hidden="true">
                <Users size={17} strokeWidth={1.75} />
              </span>
              <span>Family &amp; Child Profiles</span>
            </span>
          </a>
        </div>
      </div>
    {/if}

    <div class="drawer__section">
      <div class="drawer__sec-title">About &amp; Community</div>
      <div class="drawer__list">
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a href={howItWorksHref} class="drawer__link" onclick={handleNavClick}>
          <span class="drawer__link-left">
            <span class="drawer__link-icon" aria-hidden="true">
              <Lightbulb size={17} strokeWidth={1.75} />
            </span>
            <span>How It Works</span>
          </span>
        </a>
        <a href={faqHref} class="drawer__link" onclick={handleNavClick}>
          <span class="drawer__link-left">
            <span class="drawer__link-icon" aria-hidden="true">
              <CircleQuestionMark size={17} strokeWidth={1.75} />
            </span>
            <span>FAQ</span>
          </span>
        </a>
        <a
          href={OPEN_SOURCE_REPO_URL}
          target="_blank"
          rel="noopener"
          class="drawer__link"
          onclick={handleNavClick}
        >
          <!-- eslint-enable svelte/no-navigation-without-resolve -->
          <span class="drawer__link-left">
            <span class="drawer__link-icon" aria-hidden="true">
              <Code size={17} strokeWidth={1.75} />
            </span>
            <span>Open Source</span>
          </span>
        </a>
      </div>
    </div>
  </nav>

  <div class="drawer__foot">
    {#if showGuestAccountFooter}
      <div class="drawer__foot-group">
        <div class="drawer__foot-lbl">
          <span>Account</span>
        </div>
        <div class="drawer__auth-actions">
          <Button
            variant="primary"
            size="sm"
            fullWidth
            href={resolve('/signup')}
            onclick={handleNavClick}
          >
            Get Started
          </Button>
          <Button
            variant="outline"
            size="sm"
            fullWidth
            href={resolve('/login')}
            onclick={handleNavClick}
          >
            Sign In
          </Button>
        </div>
      </div>
    {/if}

    <div class="drawer__foot-group">
      <div class="drawer__foot-lbl">
        <span>Theme</span>
      </div>
      <ThemeSelector size="compact" />
    </div>
  </div>
</div>

<style>
  .drawer-backdrop {
    position: fixed;
    inset: 0;
    z-index: var(--z-drawer);
    background-color: rgba(0, 0, 0, 0.45);
    opacity: 0;
    visibility: hidden;
    pointer-events: none;
    transition:
      opacity 150ms ease,
      visibility 150ms ease;
  }

  .drawer-backdrop--open {
    opacity: 1;
    visibility: visible;
    pointer-events: auto;
  }

  .drawer {
    position: fixed;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: var(--z-drawer);
    width: min(312px, 86vw);
    background-color: var(--color-surface);
    border-right: 1px solid var(--color-border);
    box-shadow: var(--shadow-md);
    display: flex;
    flex-direction: column;
    overflow: hidden;
    transform: translateX(-100%);
    visibility: hidden;
    pointer-events: none;
    transition:
      transform 160ms cubic-bezier(0.16, 1, 0.3, 1),
      visibility 160ms cubic-bezier(0.16, 1, 0.3, 1),
      background-color var(--transition-normal);
  }

  .drawer--open {
    transform: translateX(0);
    visibility: visible;
    pointer-events: auto;
  }

  .drawer__head {
    min-height: 60px;
    padding: 0 12px 0 16px;
    border-bottom: 1px solid var(--color-border-subtle);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    flex-shrink: 0;
  }

  .drawer__close {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 42px;
    height: 42px;
    border-radius: var(--radius-sm);
    color: var(--color-text);
    transition: background-color var(--transition-fast);
  }

  .drawer__close:hover {
    background-color: var(--color-surface-hover);
  }

  .drawer__close:active {
    background-color: var(--color-border-subtle);
  }

  .drawer__close:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .drawer__body {
    flex: 1 1 auto;
    overflow-y: auto;
    padding: 14px 12px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .drawer__section {
    display: flex;
    flex-direction: column;
  }

  .drawer__sec-title {
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--color-text-muted);
    padding: 0 10px 6px;
  }

  .drawer__list {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .drawer__link {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    height: 40px;
    padding: 0 10px;
    border-radius: var(--radius-sm);
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text);
    transition: background-color 120ms ease;
  }

  .drawer__link:hover {
    background-color: var(--color-surface-hover);
  }

  .drawer__link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: -2px;
  }

  .drawer__link--muted {
    color: var(--color-text-secondary);
  }

  .drawer__link--highlight {
    background-color: var(--color-brand-subtle);
    border: 1px solid var(--color-brand-subtle-border);
    color: var(--color-brand-subtle-fg);
    font-weight: 600;
  }

  .drawer__link--highlight:hover {
    background-color: var(--color-btn-selected-hover);
  }

  .drawer__link-arrow {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .drawer__link-left {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .drawer__link-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text-muted);
    flex-shrink: 0;
  }

  .drawer__link-icon--active {
    color: var(--color-brand-subtle-fg);
  }

  .drawer__foot {
    padding: 12px 14px 14px;
    border-top: 1px solid var(--color-border-subtle);
    background-color: var(--color-bg);
    display: flex;
    flex-direction: column;
    gap: 12px;
    flex-shrink: 0;
  }

  .drawer__foot-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .drawer__foot-group + .drawer__foot-group {
    padding-top: 12px;
    border-top: 1px solid var(--color-border-subtle);
  }

  .drawer__auth-actions {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .drawer__foot-lbl {
    font-size: 12px;
    font-weight: 600;
    color: var(--color-text-secondary);
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  @media (prefers-reduced-motion: reduce) {
    .drawer-backdrop,
    .drawer,
    .drawer__close,
    .drawer__link {
      transition: none;
    }
  }
</style>
