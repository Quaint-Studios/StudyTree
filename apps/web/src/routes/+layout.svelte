<script lang="ts">
  import type { Path } from '$app/types';
  import { afterNavigate } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { page } from '$app/state';
  import { locales, localizeHref } from '#lib/paraglide/runtime.js';
  import favicon from '#lib/assets/favicon.svg';
  import { analytics } from '#lib/client/analytics.ts';
  import { initTheme } from '#lib/client/theme.svelte.ts';
  import { isAnalyticsAllowed, PLAUSIBLE_SCRIPT_SRC } from '#lib/domain/analytics/index.ts';
  import '@fontsource/outfit/500.css';
  import '@fontsource/outfit/600.css';
  import '@fontsource/outfit/700.css';
  import '@fontsource/plus-jakarta-sans/400.css';
  import '@fontsource/plus-jakarta-sans/500.css';
  import '@fontsource/plus-jakarta-sans/600.css';
  import '@fontsource/plus-jakarta-sans/700.css';
  import '../app.css';
  import Footer from '#lib/components/organisms/Footer.svelte';
  import Navbar from '#lib/components/organisms/Navbar.svelte';
  import NavDrawer from '#lib/components/organisms/NavDrawer.svelte';
  import type { LayoutProps } from './$types';

  const PLAUSIBLE_INIT_STUB =
    '<script>window.plausible=window.plausible||function(){(window.plausible.q=window.plausible.q||[]).push(arguments)};window.plausible.init=window.plausible.init||function(i){window.plausible.o=i||{}};window.plausible.init({autoCapturePageviews:false});<' +
    '/script>';

  let { data, children }: LayoutProps = $props();

  let isDrawerOpen = $state(false);
  let isAccountMenuOpen = $state(false);
  let menuButtonEl: HTMLButtonElement | undefined = $state();

  const isActiveLesson = $derived(page.url.pathname.startsWith('/learn/'));
  const isStudySurface = $derived(page.url.pathname === '/learn' || isActiveLesson);
  const analyticsActive = $derived(
    isAnalyticsAllowed({
      pathname: page.url.pathname,
      accountAllowed: data.analyticsAllowedByAccount,
    }),
  );

  $effect(() => initTheme(data.initialTheme));

  $effect(() => {
    analytics.configure({
      pathname: page.url.pathname,
      accountAllowed: data.analyticsAllowedByAccount,
    });
    if (analyticsActive) {
      analytics.initQueue();
    }
  });

  try {
    afterNavigate(({ to }) => {
      const targetPath = to?.url.pathname ?? page.url.pathname;
      const accountAllowed = data.analyticsAllowedByAccount;
      analytics.configure({ pathname: targetPath, accountAllowed });
      if (isAnalyticsAllowed({ pathname: targetPath, accountAllowed })) {
        analytics.initQueue(targetPath);
        analytics.trackPageview(targetPath);
      }
    });
  } catch {
    // Allow isolated layout rendering outside the SvelteKit router context.
  }

  function toggleDrawer() {
    const next = !isDrawerOpen;
    if (next) {
      isAccountMenuOpen = false;
    }
    isDrawerOpen = next;
  }

  function handleAccountMenuChange(open: boolean) {
    if (open) {
      isDrawerOpen = false;
    }
  }
</script>

<svelte:head>
  <link rel="icon" href={favicon} />
  {#if analyticsActive}
    <!-- eslint-disable-next-line svelte/no-at-html-tags -->
    {@html PLAUSIBLE_INIT_STUB}
    <script async src={PLAUSIBLE_SCRIPT_SRC}></script>
  {/if}
</svelte:head>

<div
  class="app-shell"
  class:app-shell--lesson={isActiveLesson}
  data-surface={isStudySurface ? 'study' : undefined}
>
  {#if isActiveLesson}
    <div class="lesson-viewport">
      {@render children()}
    </div>
  {:else}
    <Navbar
      user={data.user}
      roles={data.roles}
      isAdmin={data.isAdmin}
      activeLearner={data.activeLearner}
      canAccessFamily={data.canAccessFamily}
      familySettings={data.familySettings}
      childProfiles={data.childProfiles}
      {isDrawerOpen}
      bind:accountMenuOpen={isAccountMenuOpen}
      bind:menuButtonEl
      onMenuClick={toggleDrawer}
      onAccountMenuChange={handleAccountMenuChange}
    />
    <NavDrawer
      isOpen={isDrawerOpen}
      onClose={() => (isDrawerOpen = false)}
      returnFocusTo={menuButtonEl ?? null}
      activeLearner={data.activeLearner}
      canAccessFamily={data.canAccessFamily}
      familySettings={data.familySettings}
    />

    <main class="main-content">
      {@render children()}
    </main>

    <Footer />
  {/if}
</div>

<div style="display:none">
  {#each locales as locale (locale)}
    <a href={resolve(localizeHref(page.url.pathname, { locale }).replace(/^\/+/, '') as Path)}>
      {locale}
    </a>
  {/each}
</div>

<style>
  .app-shell {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background-color: var(--color-bg);
    color: var(--color-text);
  }

  .app-shell--lesson {
    min-height: 100svh;
  }

  .lesson-viewport {
    flex: 1 0 auto;
    width: 100%;
    min-height: 100svh;
    display: flex;
    flex-direction: column;
  }

  .main-content {
    flex: 1 0 auto;
    width: 100%;
    max-width: 1360px;
    margin: 0 auto;
    padding: var(--space-xl) var(--space-lg);
  }

  @media (max-width: 640px) {
    .main-content {
      padding: var(--space-lg) var(--space-md);
    }
  }
</style>
