<script lang="ts">
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import type { Role } from '#lib/domain/auth/index.ts';
  import BrandMark from '#lib/components/atoms/BrandMark.svelte';
  import Button from '#lib/components/atoms/Button.svelte';
  import AccountMenu, { type AccountMenuUser } from '#lib/components/molecules/AccountMenu.svelte';
  import NavMenuTrigger from '#lib/components/molecules/NavMenuTrigger.svelte';

  type Props = {
    user?: AccountMenuUser | null;
    roles?: readonly Role[];
    isAdmin?: boolean;
    isScrolled?: boolean;
    isDrawerOpen?: boolean;
    accountMenuOpen?: boolean;
    menuButtonEl?: HTMLButtonElement;
    onMenuClick?: (event: MouseEvent) => void;
    onAccountMenuChange?: (open: boolean) => void;
    class?: string;
  };

  let {
    user = null,
    roles = [],
    isAdmin = false,
    isScrolled,
    isDrawerOpen = false,
    accountMenuOpen = $bindable(false),
    menuButtonEl = $bindable(),
    onMenuClick,
    onAccountMenuChange,
    class: className = '',
  }: Props = $props();

  let scrollY = $state(0);

  function readPathname(): string {
    try {
      return page.url.pathname;
    } catch {
      return '/';
    }
  }

  const currentPath = $derived(readPathname());
  const isLanding = $derived(currentPath === '/');
  const barScrolled = $derived(isScrolled ?? scrollY > 8);
  const showGetStarted = $derived(isScrolled ?? (!isLanding || scrollY > 180));

  const homeHref = resolve('/');
  const subjectsHref = `${homeHref}#subjects`;
  const howItWorksHref = `${homeHref}#how-it-works`;
  const faqHref = `${homeHref}#faq`;
</script>

<svelte:window bind:scrollY />

<header class="st-nav {className}" class:st-nav--scrolled={barScrolled}>
  <div class="st-nav__inner">
    <div class="st-nav__left">
      <div class="st-nav__desktop-only">
        <BrandMark size="md" />
      </div>
      <div class="st-nav__mobile-only">
        <NavMenuTrigger isOpen={isDrawerOpen} onclick={onMenuClick} bind:buttonEl={menuButtonEl} />
      </div>
    </div>

    <div class="st-nav__center">
      <nav class="st-nav__links st-nav__desktop-only" aria-label="Main Navigation">
        <a
          href={resolve('/learn')}
          class="nav-link"
          class:nav-link--active={currentPath === '/learn' || currentPath.startsWith('/learn/')}
        >
          Learn
        </a>
        <!-- eslint-disable svelte/no-navigation-without-resolve -->
        <a href={subjectsHref} class="nav-link">Subjects</a>
        <a href={howItWorksHref} class="nav-link">How It Works</a>
        <a href={faqHref} class="nav-link">FAQ</a>
        <!-- eslint-enable svelte/no-navigation-without-resolve -->
      </nav>

      <div class="st-nav__mobile-only">
        <BrandMark size="sm" />
      </div>
    </div>

    <div class="st-nav__right">
      {#if user}
        <AccountMenu
          {user}
          {roles}
          {isAdmin}
          bind:open={accountMenuOpen}
          onopenchange={onAccountMenuChange}
        />
      {:else}
        <div class="guest-right st-nav__desktop-only">
          <a href={resolve('/login')} class="btn-ghost">Sign In</a>
          <span class="cta-reveal" class:cta-reveal--visible={showGetStarted}>
            <Button
              variant="primary"
              size="sm"
              href={resolve('/signup')}
              tabindex={showGetStarted ? undefined : -1}
              aria-hidden={showGetStarted ? undefined : true}
            >
              Get Started
            </Button>
          </span>
        </div>

        <div class="st-nav__mobile-only">
          <a href={resolve('/login')} class="btn-ghost btn-ghost--mobile">Sign In</a>
        </div>
      {/if}
    </div>
  </div>
</header>

<style>
  .st-nav {
    position: sticky;
    top: 0;
    z-index: var(--z-navbar);
    width: 100%;
    background-color: var(--color-navbar);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border-bottom: 1px solid var(--color-border-subtle);
    transition:
      border-color var(--transition-fast),
      background-color var(--transition-normal);
  }

  .st-nav--scrolled {
    border-bottom-color: var(--color-border);
  }

  .st-nav__inner {
    width: 100%;
    max-width: 1360px;
    margin: 0 auto;
    padding: 0 24px;
    height: 68px;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 16px;
  }

  .st-nav__left {
    display: flex;
    align-items: center;
    justify-content: flex-start;
    gap: 8px;
    min-width: 0;
  }

  .st-nav__center {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 0;
  }

  .st-nav__right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    min-width: 0;
  }

  .st-nav__links {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
  }

  .nav-link {
    display: inline-flex;
    align-items: center;
    height: 36px;
    padding: 0 13px;
    border-radius: 9px;
    font-size: 14px;
    font-weight: 500;
    color: var(--color-text-secondary);
    white-space: nowrap;
    transition:
      background-color 140ms ease,
      color 140ms ease;
  }

  .nav-link:hover {
    background-color: var(--color-surface-hover);
    color: var(--color-text);
  }

  .nav-link:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .nav-link--active {
    background-color: var(--color-surface-subtle);
    color: var(--color-text);
    font-weight: 600;
  }

  .guest-right {
    display: inline-flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }

  .btn-ghost {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 36px;
    padding: 0 14px;
    border-radius: var(--radius-sm);
    font-size: 14px;
    font-weight: 600;
    color: var(--color-text);
    white-space: nowrap;
    transition: background-color 140ms ease;
  }

  .btn-ghost:hover {
    background-color: var(--color-surface-hover);
  }

  .btn-ghost:focus-visible {
    outline: 2px solid var(--color-brand);
    outline-offset: 2px;
  }

  .btn-ghost--mobile {
    padding: 0 10px;
    font-size: 13px;
  }

  .cta-reveal {
    display: inline-flex;
    opacity: 0;
    transform: translateY(-2px);
    pointer-events: none;
    visibility: hidden;
    transition:
      opacity 180ms ease,
      transform 180ms ease,
      visibility 180ms ease;
  }

  .cta-reveal--visible {
    opacity: 1;
    transform: translateY(0);
    pointer-events: auto;
    visibility: visible;
  }

  .st-nav__mobile-only {
    display: none;
  }

  @media (max-width: 899px) {
    .st-nav__inner {
      padding: 0 12px;
      height: 60px;
      gap: 8px;
    }

    .st-nav__desktop-only {
      display: none;
    }

    .st-nav__mobile-only {
      display: inline-flex;
      align-items: center;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .st-nav,
    .nav-link,
    .btn-ghost,
    .cta-reveal {
      transition: none;
    }

    .cta-reveal {
      transform: none;
    }
  }
</style>
